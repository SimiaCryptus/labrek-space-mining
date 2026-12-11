// Rigid clusters (physics.md §A.6.2, §B.3): pose, voxel membership, mass properties.
// Mass properties are kept as moments about the cluster lattice origin (O(1) add/remove);
// COM and I_b are recovered by the parallel-axis theorem. A COM shift re-bases X and U so
// that world positions and material velocities are unchanged.
import { v3, m3 } from './math.js';
import { packKey, allocVoxel, freeVoxel } from './voxels.js';
import { killVoxelFaces } from './faces.js';

const _R = new Float64Array(9),
  _d = new Float64Array(3),
  _w = new Float64Array(3);
const HALF_DIAG = Math.sqrt(3) / 2;

export function createCluster(world) {
  const c = {
    id: world.clusters.length,
    alive: true,
    X: new Float64Array(3),
    U: new Float64Array(3),
    q: new Float64Array([1, 0, 0, 0]),
    wb: new Float64Array(3),
    M: 0,
    s: new Float64Array(3),
    Ib: new Float64Array(9),
    IbInv: new Float64Array(9),
    m0: 0,
    m1: new Float64Array(3),
    m2: new Float64Array(6), // m2: xx yy zz xy xz yz
    voxels: [],
    occ: new Map(),
    F: new Float64Array(3),
    T: new Float64Array(3),
    A: new Float64Array(3),
    alpha: new Float64Array(3),
    rad: 0,
    aabb: new Int32Array(6),
    init: false,
    massDirty: true,
    stressActive: false,
    lastStress: -1,
  };
  world.clusters.push(c);
  return c;
}

export const voxelKey = (V, v) => packKey(V.kx[v], V.ky[v], V.kz[v]);

function accumulate(c, V, v, sgn) {
  const m = sgn * V.mass[v],
    x = V.px[v],
    y = V.py[v],
    z = V.pz[v];
  c.m0 += m;
  c.m1[0] += m * x;
  c.m1[1] += m * y;
  c.m1[2] += m * z;
  c.m2[0] += m * x * x;
  c.m2[1] += m * y * y;
  c.m2[2] += m * z * z;
  c.m2[3] += m * x * y;
  c.m2[4] += m * x * z;
  c.m2[5] += m * y * z;
}

export function attachVoxel(c, V, v) {
  V.cluster[v] = c.id;
  V.slot[v] = c.voxels.length;
  c.voxels.push(v);
  const k = voxelKey(V, v);
  if (!c.occ.has(k)) c.occ.set(k, v);
  accumulate(c, V, v, 1);
  c.massDirty = true;
}

// Swap-remove from the voxel list (O(1)); order stays deterministic for identical op sequences.
export function detachVoxel(c, V, v) {
  const i = V.slot[v],
    last = c.voxels.pop();
  if (last !== v) {
    c.voxels[i] = last;
    V.slot[last] = i;
  }
  const k = voxelKey(V, v);
  if (c.occ.get(k) === v) c.occ.delete(k);
  accumulate(c, V, v, -1);
  V.cluster[v] = -1;
  c.massDirty = true;
}

export function addVoxel(world, c, kx, ky, kz, mat, fill = 1) {
  const k = packKey(kx, ky, kz);
  if (c.occ.has(k)) return -1;
  const V = world.voxels,
    h = world.params.h,
    m = world.mats[mat],
    h3 = h * h * h;
  const v = allocVoxel(V);
  V.kx[v] = kx;
  V.ky[v] = ky;
  V.kz[v] = kz;
  V.px[v] = h * kx;
  V.py[v] = h * ky;
  V.pz[v] = h * kz;
  V.mat[v] = mat;
  V.fill[v] = fill;
  V.mass[v] = m.rho * fill * h3;
  V.vol[v] = m.vol * fill * h3;
  V.temp[v] = world.params.T0;
  attachVoxel(c, V, v);
  return v;
}

export function removeVoxel(world, v) {
  const V = world.voxels,
    c = world.clusters[V.cluster[v]];
  if (c) detachVoxel(c, V, v);
  if (world.faces && world.faces.vface) killVoxelFaces(world, v);
  freeVoxel(V, v);
}

export function setVoxelMass(c, V, v, mass) {
  accumulate(c, V, v, -1);
  V.mass[v] = mass;
  accumulate(c, V, v, 1);
  c.massDirty = true;
}

export function updateMassProps(world, c) {
  c.massDirty = false;
  const V = world.voxels,
    h = world.params.h,
    n = c.voxels.length,
    M = c.m0;
  if (n === 0 || !(M > 0)) {
    c.M = 0;
    c.m0 = 0;
    c.m1.fill(0);
    c.m2.fill(0);
    c.rad = 0;
    return c;
  }
  const sx = c.m1[0] / M,
    sy = c.m1[1] / M,
    sz = c.m1[2] / M;
  const Sxx = c.m2[0] - M * sx * sx,
    Syy = c.m2[1] - M * sy * sy,
    Szz = c.m2[2] - M * sz * sz;
  const Sxy = c.m2[3] - M * sx * sy,
    Sxz = c.m2[4] - M * sx * sz,
    Syz = c.m2[5] - M * sy * sz;
  const cube = (M * h * h) / 6,
    I = c.Ib;
  I[0] = Syy + Szz + cube;
  I[1] = -Sxy;
  I[2] = -Sxz;
  I[3] = -Sxy;
  I[4] = Sxx + Szz + cube;
  I[5] = -Syz;
  I[6] = -Sxz;
  I[7] = -Syz;
  I[8] = Sxx + Syy + cube;
  m3.invert(c.IbInv, I);
  if (c.init) {
    _d[0] = sx - c.s[0];
    _d[1] = sy - c.s[1];
    _d[2] = sz - c.s[2];
    if (_d[0] !== 0 || _d[1] !== 0 || _d[2] !== 0) {
      m3.fromQuat(_R, c.q);
      m3.mulV(_d, _R, _d);
      m3.mulV(_w, _R, c.wb);
      v3.sub(_w, _w, world.frame.Om); // ω_r (frame)
      v3.add(c.X, c.X, _d);
      v3.cross(_w, _w, _d);
      v3.add(c.U, c.U, _w);
    }
  }
  c.s[0] = sx;
  c.s[1] = sy;
  c.s[2] = sz;
  c.M = M;
  c.init = true;
  let r2 = 0;
  const a = c.aabb;
  a[0] = a[1] = a[2] = 32767;
  a[3] = a[4] = a[5] = -32768;
  for (let i = 0; i < n; i++) {
    const v = c.voxels[i];
    const dx = V.px[v] - sx,
      dy = V.py[v] - sy,
      dz = V.pz[v] - sz;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > r2) r2 = d2;
    const kx = V.kx[v],
      ky = V.ky[v],
      kz = V.kz[v];
    if (kx < a[0]) a[0] = kx;
    if (ky < a[1]) a[1] = ky;
    if (kz < a[2]) a[2] = kz;
    if (kx > a[3]) a[3] = kx;
    if (ky > a[4]) a[4] = ky;
    if (kz > a[5]) a[5] = kz;
  }
  c.rad = Math.sqrt(r2) + h * HALF_DIAG;
  return c;
}

// Exact O(N) rebuild of the moments (removes incremental roundoff), then mass props.
export function recomputeMassProps(world, c) {
  const V = world.voxels;
  c.m0 = 0;
  c.m1.fill(0);
  c.m2.fill(0);
  for (let i = 0; i < c.voxels.length; i++) accumulate(c, V, c.voxels[i], 1);
  return updateMassProps(world, c);
}

export function worldInertia(out, c) {
  m3.fromQuat(_R, c.q);
  return m3.rotSym(out, _R, c.Ib);
}
export function worldInvInertia(out, c) {
  m3.fromQuat(_R, c.q);
  return m3.rotSym(out, _R, c.IbInv);
}

// ω_r = R ω_b − Ω (frame coordinates).
export function relSpin(out, world, c) {
  m3.fromQuat(_R, c.q);
  m3.mulV(out, _R, c.wb);
  return v3.sub(out, out, world.frame.Om);
}

// Frame position of voxel v: X + R (p_v − s).
export function voxelPos(out, c, V, v) {
  m3.fromQuat(_R, c.q);
  _d[0] = V.px[v] - c.s[0];
  _d[1] = V.py[v] - c.s[1];
  _d[2] = V.pz[v] - c.s[2];
  m3.mulV(out, _R, _d);
  return v3.add(out, out, c.X);
}

// Frame velocity of the rigid field of c at frame point p: U + ω_r × (p − X).
export function pointVelocity(out, world, c, p) {
  relSpin(_w, world, c);
  v3.sub(_d, p, c.X);
  v3.cross(out, _w, _d);
  return v3.add(out, out, c.U);
}
