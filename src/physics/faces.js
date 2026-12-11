// Face pool and state machine (physics.md §A.3.2, §A.5, §B.3).
// A face joins two face-adjacent voxels. Static faces (BONDED, STICK) define clusters; dynamic
// faces (SLIP, OPEN) do not. Lattice faces are persistent and indexed per voxel by direction.
// (Contact faces and the `lam` warm-start buffer arrive with contacts.js.)
import { pairProps } from './materials.js';
import { packKey } from './voxels.js';

export const FS = Object.freeze({ BONDED: 0, STICK: 1, SLIP: 2, OPEN: 3 });
// axis code → direction from voxel `a` to voxel `b`; opposite = axis ^ 1
export const AXIS_DIR = Object.freeze([
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
]);
const BIG = 1e30; // stands in for an infinite ratio (keeps sorting well defined)
const _pp = {};

export function createFacePool(cap, vcap) {
  return {
    cap,
    hi: 0,
    count: 0,
    free: [],
    alive: new Uint8Array(cap),
    a: new Int32Array(cap),
    b: new Int32Array(cap),
    kind: new Uint8Array(cap),
    axis: new Uint8Array(cap),
    state: new Uint8Array(cap),
    area: new Float64Array(cap),
    coh: new Float64Array(cap),
    ten: new Float64Array(cap),
    mus: new Float64Array(cap),
    mud: new Float64Array(cap),
    kfat: new Float64Array(cap),
    k: new Float64Array(cap),
    dmg: new Float32Array(cap),
    ratio: new Float32Array(cap),
    tStick: new Float32Array(cap),
    F: new Float64Array(3 * cap), // last force on a from b (frame)
    vface: new Int32Array(6 * vcap).fill(-1), // per-voxel lattice face slots (index = 6v + axis)
  };
}

function axisOf(dx, dy, dz) {
  if (dy === 0 && dz === 0) return dx === 1 ? 0 : dx === -1 ? 1 : -1;
  if (dx === 0 && dz === 0) return dy === 1 ? 2 : dy === -1 ? 3 : -1;
  if (dx === 0 && dy === 0) return dz === 1 ? 4 : dz === -1 ? 5 : -1;
  return -1;
}

// Idempotent. Existing *static* faces are left untouched; non-static ones are revived into `state`.
export function addLatticeFace(world, a, b, state = FS.BONDED) {
  const V = world.voxels,
    F = world.faces,
    p = world.params;
  if (a > b) {
    const t = a;
    a = b;
    b = t;
  }
  const axis = axisOf(V.kx[b] - V.kx[a], V.ky[b] - V.ky[a], V.kz[b] - V.kz[a]);
  if (axis < 0) return -1;
  let f = F.vface[6 * a + axis];
  if (f < 0) {
    if (F.free.length) f = F.free.pop();
    else {
      if (F.hi >= F.cap) throw new Error('face pool full');
      f = F.hi++;
    }
    F.alive[f] = 1;
    F.count++;
    F.a[f] = a;
    F.b[f] = b;
    F.kind[f] = 0;
    F.axis[f] = axis;
    F.dmg[f] = 0;
    F.ratio[f] = 0;
    F.tStick[f] = 0;
    F.F[3 * f] = 0;
    F.F[3 * f + 1] = 0;
    F.F[3 * f + 2] = 0;
    F.vface[6 * a + axis] = f;
    F.vface[6 * b + (axis ^ 1)] = f;
  } else if (F.state[f] <= FS.STICK) return f;
  pairProps(world.mats, V.mat[a], V.mat[b], _pp);
  const bonded = state === FS.BONDED;
  const area = p.h * p.h * (V.fill[a] < V.fill[b] ? V.fill[a] : V.fill[b]);
  F.area[f] = area;
  F.state[f] = state;
  F.coh[f] = bonded ? _pp.coh : 0;
  F.ten[f] = bonded ? _pp.ten : 0;
  F.mus[f] = _pp.mus;
  F.mud[f] = p.kappaMu * _pp.mus;
  F.kfat[f] = _pp.kfat;
  F.k[f] = (area * _pp.E) / p.h;
  return f;
}

export function addVoxelFaces(world, c, v, state = FS.BONDED) {
  const V = world.voxels;
  for (let s = 0; s < 6; s++) {
    const d = AXIS_DIR[s];
    const n = c.occ.get(packKey(V.kx[v] + d[0], V.ky[v] + d[1], V.kz[v] + d[2]));
    if (n === undefined || n === v || V.cluster[n] !== c.id) continue;
    addLatticeFace(world, v, n, state);
  }
}

export function addClusterFaces(world, c, state = FS.BONDED) {
  for (let i = 0; i < c.voxels.length; i++) addVoxelFaces(world, c, c.voxels[i], state);
}

export function killFace(world, f) {
  const F = world.faces;
  if (!F.alive[f]) return;
  const a = F.a[f],
    b = F.b[f],
    ax = F.axis[f];
  if (F.vface[6 * a + ax] === f) F.vface[6 * a + ax] = -1;
  if (F.vface[6 * b + (ax ^ 1)] === f) F.vface[6 * b + (ax ^ 1)] = -1;
  F.alive[f] = 0;
  F.count--;
  F.free.push(f);
}

export function killVoxelFaces(world, v) {
  const F = world.faces;
  for (let s = 0; s < 6; s++) {
    const f = F.vface[6 * v + s];
    if (f >= 0) killFace(world, f);
  }
}

// Apply a static→dynamic (or other) transition with its side effects (§A.5.2).
export function setState(world, f, to) {
  const F = world.faces,
    from = F.state[f];
  if (from === to) return;
  if (from === FS.BONDED && to !== FS.BONDED) {
    F.coh[f] = 0;
    F.ten[f] = 0;
  } // cohesion destroyed
  F.state[f] = to;
  F.tStick[f] = 0;
}

// Failure rule for a static face given normal stress sn (compression +) and shear tau (Pa).
// Returns { to, reason } or null.
export function staticFailure(state, coh, ten, mus, dmg, sn, tau, epsSigma = 0) {
  const s = 1 - dmg;
  if (state === FS.BONDED) {
    if (-sn > ten * s) return { to: FS.OPEN, reason: 'FRACTURE_TENSION' };
    const cap = coh * s + mus * (sn > 0 ? sn : 0);
    if (tau > cap) return { to: sn >= 0 ? FS.SLIP : FS.OPEN, reason: 'FRACTURE_SHEAR' };
    return null;
  }
  if (state === FS.STICK) {
    if (sn < -epsSigma) return { to: FS.OPEN, reason: 'STICK_TENSION' };
    if (tau > mus * (sn > 0 ? sn : 0)) return { to: FS.SLIP, reason: 'STICK_SLIP' };
  }
  return null;
}

// Utilisation r_f = max(τ / (c + μσ⁺), −σ / T), damage-scaled; BIG when the capacity is zero.
export function faceRatio(state, coh, ten, mus, dmg, sn, tau) {
  const s = 1 - dmg,
    bonded = state === FS.BONDED;
  const c0 = bonded ? coh * s : 0,
    t0 = bonded ? ten * s : 0;
  const cap = c0 + mus * (sn > 0 ? sn : 0);
  const rs = cap > 0 ? tau / cap : tau > 0 ? BIG : 0;
  const tn = sn < 0 ? -sn : 0;
  const rt = t0 > 0 ? tn / t0 : tn > 0 ? BIG : 0;
  return rs > rt ? rs : rt;
}

// Fatigue (§A.5.2): damage grows once utilisation exceeds the onset (default 0.6).
export function applyFatigue(world, f, r, dtEval) {
  const F = world.faces,
    p = world.params;
  if (F.state[f] !== FS.BONDED || !(r > p.fatigueOnset)) return;
  const d = F.dmg[f] + (r - p.fatigueOnset) * F.kfat[f] * p.kFatigue * dtEval;
  F.dmg[f] = d > 0.99 ? 0.99 : d;
}

// Most over-stressed first, ties by face id; at most n survive (rate limit N_break).
export function rankCandidates(cands, n) {
  cands.sort((x, y) => (x.r > y.r ? -1 : x.r < y.r ? 1 : x.face - y.face));
  return cands.length > n ? cands.slice(0, n) : cands;
}
