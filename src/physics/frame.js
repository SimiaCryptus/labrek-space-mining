// Rotating simulation frame 𝓕 (physics.md §A.2).
// Ω is piecewise constant; it changes only by re-basing between steps. q_f (frame → 𝓘) advances
// by a Cayley step quaternion, and the sun direction / positions are rotated by the exact
// inverse Cayley map, so the frame is self-consistent to roundoff (no trigonometry).
import { v3, m3, quat, cayleyRotate } from './math.js';

const _R = new Float64Array(9),
  _w = new Float64Array(3),
  _L = new Float64Array(3);
const _t = new Float64Array(3),
  _d = new Float64Array(3),
  _tgt = new Float64Array(3);

export function createFrame(params, Om = null) {
  const f = {
    Om: v3.create(),
    b: v3.create(), // b = ½·dt·Ω
    qstep: quat.create(),
    qstepInv: quat.create(),
    qf: quat.create(),
    sun: v3.create(),
    dt: params.dt,
    lastRebase: -Infinity,
    rebases: 0,
  };
  v3.normalize(f.sun, params.sunDir);
  setOmega(f, Om || params.Omega || [0, 0, 0]);
  return f;
}

export function setOmega(f, Om) {
  v3.set(f.Om, Om[0], Om[1], Om[2]);
  v3.scale(f.b, f.Om, 0.5 * f.dt);
  f.qstep[0] = 1;
  f.qstep[1] = f.b[0];
  f.qstep[2] = f.b[1];
  f.qstep[3] = f.b[2];
  quat.normalize(f.qstep, f.qstep);
  quat.conj(f.qstepInv, f.qstep);
}

// Advance q_f by one step and rotate the frame-side sun vector by C(b) = R_stepᵀ.
export function advanceFrame(f) {
  quat.mul(f.qf, f.qf, f.qstep);
  quat.normalize(f.qf, f.qf);
  cayleyRotate(f.sun, f.b, f.sun);
  v3.normalize(f.sun, f.sun);
}

export function toInertial(out, f, v) {
  return quat.rotate(out, f.qf, v);
}
export function toFrame(out, f, v) {
  return quat.rotateInv(out, f.qf, v);
}
// Inertial orientation of a body: q_I = q_f ⊗ q.
export function inertialQuat(out, f, q) {
  return quat.mul(out, f.qf, q);
}

// W = u + Ω × x  (inertial velocity, frame axes). Aliasing out === u or out === x is safe.
export function inertialVel(out, f, x, u) {
  const O = f.Om,
    x0 = x[0],
    x1 = x[1],
    x2 = x[2];
  const c0 = O[1] * x2 - O[2] * x1,
    c1 = O[2] * x0 - O[0] * x2,
    c2 = O[0] * x1 - O[1] * x0;
  out[0] = u[0] + c0;
  out[1] = u[1] + c1;
  out[2] = u[2] + c2;
  return out;
}
// u = W − Ω × x. Aliasing safe.
export function frameVel(out, f, x, W) {
  const O = f.Om,
    x0 = x[0],
    x1 = x[1],
    x2 = x[2];
  const c0 = O[1] * x2 - O[2] * x1,
    c1 = O[2] * x0 - O[0] * x2,
    c2 = O[0] * x1 - O[1] * x0;
  out[0] = W[0] - c0;
  out[1] = W[1] - c1;
  out[2] = W[2] - c2;
  return out;
}

// Instantaneous change of observer Ω_old → Ω_new (§A.2.3). Positions, orientations and
// absolute body spins are unchanged; only frame velocities change.
export function rebase(world, OmNew) {
  const f = world.frame;
  const nx = OmNew[0],
    ny = OmNew[1],
    nz = OmNew[2];
  const dx = f.Om[0] - nx,
    dy = f.Om[1] - ny,
    dz = f.Om[2] - nz;
  for (const c of world.clusters) {
    if (!c.alive) continue;
    const X = c.X;
    c.U[0] += dy * X[2] - dz * X[1];
    c.U[1] += dz * X[0] - dx * X[2];
    c.U[2] += dx * X[1] - dy * X[0];
  }
  const P = world.particles;
  for (let i = 0; i < P.hi; i++) {
    if (!P.alive[i]) continue;
    const j = 3 * i,
      x = P.x[j],
      y = P.x[j + 1],
      z = P.x[j + 2];
    P.u[j] += dy * z - dz * y;
    P.u[j + 1] += dz * x - dx * z;
    P.u[j + 2] += dx * y - dy * x;
  }
  setOmega(f, [nx, ny, nz]);
  f.lastRebase = world.tick;
  f.rebases++;
}

// Most massive live cluster; ties → lowest id.
export function primaryCluster(world) {
  let best = null;
  for (const c of world.clusters) if (c.alive && c.M > 0 && (!best || c.M > best.M)) best = c;
  return best;
}

// Target Ω for the primary. Returns true if the primary tumbles (non-principal rotation),
// in which case the target is the spin component along L (the mean spin axis).
export function rebaseTarget(world, p, out) {
  m3.fromQuat(_R, p.q);
  m3.mulV(_w, _R, p.wb);
  m3.mulV(_L, p.Ib, p.wb);
  v3.cross(_t, p.wb, _L);
  const nw = v3.len(p.wb),
    nL = v3.len(_L);
  const tumbling = nw > 0 && nL > 0 && v3.len(_t) > world.params.tumbleTol * nw * nL;
  if (!tumbling) {
    v3.copy(out, _w);
    return false;
  }
  m3.mulV(_t, _R, _L);
  v3.normalize(_t, _t);
  v3.scale(out, _t, v3.dot(_t, _w));
  return true;
}

export function maybeRebase(world) {
  const P = world.params;
  if (P.Omega !== null) return false; // fixed frame requested
  const p = primaryCluster(world);
  if (!p) return false;
  const f = world.frame;
  const tumbling = rebaseTarget(world, p, _tgt);
  v3.sub(_d, _tgt, f.Om);
  if (v3.len(_d) * p.rad <= P.uRebase) return false;
  if (tumbling && (world.tick - f.lastRebase) * f.dt < P.tRebase) return false;
  rebase(world, _tgt);
  return true;
}
