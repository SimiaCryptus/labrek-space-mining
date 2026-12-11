// Split and merge (physics.md §A.6.4–§A.6.5). Both conserve linear and angular momentum.
import { v3, m3 } from './math.js';
import { FS, addVoxelFaces } from './faces.js';
import {
  createCluster,
  attachVoxel,
  detachVoxel,
  updateMassProps,
  removeVoxel,
  relSpin,
  voxelPos,
  pointVelocity,
} from './clusters.js';
import { spawnParticle } from './particles.js';

const _R = new Float64Array(9),
  _a = new Float64Array(3),
  _b = new Float64Array(3);
const _t = new Float64Array(3),
  _d = new Float64Array(3);

// Union-find over the static (BONDED ∪ STICK) lattice faces of c. The largest component keeps the
// cluster (id and pose); every other component becomes a new cluster inheriting the parent's rigid
// velocity field. Components of ≤ 4 voxels moving faster than the parent's escape speed are demoted
// to particles. Returns [c, ...newClusters].
// Note: a demoted voxel becomes a point mass, so its own (cube) inertia is dropped; P and M are
// conserved exactly, L only up to that term.
export function splitCluster(world, c) {
  const V = world.voxels,
    F = world.faces,
    P = world.params,
    n = c.voxels.length;
  if (n < 2) return [c];
  const uf = new Int32Array(n);
  for (let i = 0; i < n; i++) uf[i] = i;
  const find = (x) => {
    while (uf[x] !== x) {
      uf[x] = uf[uf[x]];
      x = uf[x];
    }
    return x;
  };
  for (let i = 0; i < n; i++) {
    const v = c.voxels[i];
    for (let s = 0; s < 6; s++) {
      const f = F.vface[6 * v + s];
      if (f < 0 || F.a[f] !== v || F.state[f] > FS.STICK) continue;
      const b = F.b[f];
      if (V.cluster[b] !== c.id) continue;
      const ra = find(i),
        rb = find(V.slot[b]);
      if (ra !== rb) {
        if (ra < rb) uf[rb] = ra;
        else uf[ra] = rb;
      }
    }
  }
  const compIdx = new Int32Array(n).fill(-1),
    comps = [];
  for (let i = 0; i < n; i++) {
    const r = find(i);
    if (compIdx[r] < 0) {
      compIdx[r] = comps.length;
      comps.push({ first: i, vs: [] });
    }
    comps[compIdx[r]].vs.push(c.voxels[i]);
  }
  if (comps.length === 1) return [c];
  comps.sort((p, q) => q.vs.length - p.vs.length || p.first - q.first);

  m3.fromQuat(_R, c.q);
  const wr = relSpin(new Float64Array(3), world, c);
  const vesc2 = (2 * P.Geff * c.M) / (c.rad > 0 ? c.rad : 1);
  const out = [c],
    dX = new Float64Array(3),
    tmp = new Float64Array(3);
  const pp = world.particles;

  for (let k = 1; k < comps.length; k++) {
    const vs = comps[k].vs;
    if (vs.length <= 4 && pp.count + vs.length <= pp.cap) {
      let m = 0,
        sx = 0,
        sy = 0,
        sz = 0;
      for (const v of vs) {
        const w = V.mass[v];
        m += w;
        sx += w * V.px[v];
        sy += w * V.py[v];
        sz += w * V.pz[v];
      }
      _t[0] = sx / m - c.s[0];
      _t[1] = sy / m - c.s[1];
      _t[2] = sz / m - c.s[2];
      m3.mulV(dX, _R, _t);
      v3.cross(tmp, wr, dX);
      if (v3.len2(tmp) > vesc2) {
        for (const v of vs) {
          voxelPos(dX, c, V, v);
          pointVelocity(tmp, world, c, dX);
          spawnParticle(pp, dX, tmp, V.mass[v], V.mat[v]);
          removeVoxel(world, v);
        }
        continue;
      }
    }
    const nc = createCluster(world);
    for (const v of vs) {
      detachVoxel(c, V, v);
      attachVoxel(nc, V, v);
    }
    updateMassProps(world, nc); // nc.init is false: sets s, no shift
    _t[0] = nc.s[0] - c.s[0];
    _t[1] = nc.s[1] - c.s[1];
    _t[2] = nc.s[2] - c.s[2]; // c.s is still the old COM offset
    m3.mulV(dX, _R, _t);
    v3.copy(nc.q, c.q);
    v3.copy(nc.wb, c.wb);
    v3.add(nc.X, c.X, dX);
    v3.cross(tmp, wr, dX);
    v3.add(nc.U, c.U, tmp);
    nc.stressActive = true;
    out.push(nc);
  }
  updateMassProps(world, c); // COM shift preserves world positions and velocities
  c.stressActive = true;
  world.events.push({ tick: world.tick, type: 'split', cluster: c.id, parts: out.length });
  return out;
}

function kinetic(world, c) {
  const Om = world.frame.Om,
    X = c.X,
    U = c.U;
  const Wx = U[0] + Om[1] * X[2] - Om[2] * X[1];
  const Wy = U[1] + Om[2] * X[0] - Om[0] * X[2];
  const Wz = U[2] + Om[0] * X[1] - Om[1] * X[0];
  m3.mulV(_a, c.Ib, c.wb);
  return (
    0.5 * c.M * (Wx * Wx + Wy * Wy + Wz * Wz) +
    0.5 * (c.wb[0] * _a[0] + c.wb[1] * _a[1] + c.wb[2] * _a[2])
  );
}

// Merge B into the larger of the two. Voxels are re-expressed in the survivor's body frame (exact
// Float64 positions, rounded lattice keys). New velocity/spin conserve P and L exactly; lost kinetic
// energy is booked in world.Eheat. New faces between touching voxels start in `state`.
export function mergeClusters(world, A, B, state = FS.STICK) {
  if (A === B || !A.alive || !B.alive) return A;
  if (B.voxels.length > A.voxels.length) {
    const t = A;
    A = B;
    B = t;
  }
  if (A.massDirty) updateMassProps(world, A);
  if (B.massDirty) updateMassProps(world, B);
  const V = world.voxels,
    h = world.params.h,
    Om = world.frame.Om;

  const M = A.M + B.M;
  const X = new Float64Array(3),
    U = new Float64Array(3),
    Lm = new Float64Array(3);
  for (let k = 0; k < 3; k++) {
    X[k] = (A.M * A.X[k] + B.M * B.X[k]) / M;
    U[k] = (A.M * A.U[k] + B.M * B.U[k]) / M;
  }
  const Kb = kinetic(world, A) + kinetic(world, B);
  for (const c of [A, B]) {
    m3.fromQuat(_R, c.q);
    m3.mulV(_a, c.Ib, c.wb);
    m3.mulV(_b, _R, _a); // R I_b ω_b
    v3.sub(_d, c.X, X);
    _t[0] = c.U[0] - U[0] + (Om[1] * _d[2] - Om[2] * _d[1]);
    _t[1] = c.U[1] - U[1] + (Om[2] * _d[0] - Om[0] * _d[2]);
    _t[2] = c.U[2] - U[2] + (Om[0] * _d[1] - Om[1] * _d[0]);
    v3.cross(_a, _d, _t);
    for (let k = 0; k < 3; k++) Lm[k] += _b[k] + c.M * _a[k];
  }

  const RA = new Float64Array(9),
    RB = new Float64Array(9);
  m3.fromQuat(RA, A.q);
  m3.fromQuat(RB, B.q);
  const sA = A.s,
    sB = B.s,
    moved = B.voxels.slice();
  for (const v of moved) {
    _t[0] = V.px[v] - sB[0];
    _t[1] = V.py[v] - sB[1];
    _t[2] = V.pz[v] - sB[2];
    m3.mulV(_a, RB, _t);
    _t[0] = B.X[0] - A.X[0] + _a[0];
    _t[1] = B.X[1] - A.X[1] + _a[1];
    _t[2] = B.X[2] - A.X[2] + _a[2];
    m3.mulTV(_b, RA, _t);
    detachVoxel(B, V, v);
    V.px[v] = sA[0] + _b[0];
    V.py[v] = sA[1] + _b[1];
    V.pz[v] = sA[2] + _b[2];
    V.kx[v] = Math.round(V.px[v] / h);
    V.ky[v] = Math.round(V.py[v] / h);
    V.kz[v] = Math.round(V.pz[v] / h);
    attachVoxel(A, V, v);
  }
  B.alive = false;
  B.occ.clear();
  updateMassProps(world, B);

  A.init = false;
  updateMassProps(world, A);
  v3.copy(A.X, X);
  v3.copy(A.U, U);
  m3.fromQuat(_R, A.q);
  m3.mulTV(_a, _R, Lm);
  m3.mulV(A.wb, A.IbInv, _a);
  A.stressActive = true;

  for (const v of moved) addVoxelFaces(world, A, v, state);

  const dK = Kb - kinetic(world, A);
  world.Eheat = (world.Eheat || 0) + dK;
  world.events.push({ tick: world.tick, type: 'merge', into: A.id, from: B.id, dK });
  return A;
}
