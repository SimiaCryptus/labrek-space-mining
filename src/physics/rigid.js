// Rigid-cluster integrator in the rotating frame (physics.md §A.6.3).
// Translation: symplectic Euler on the inertial velocity W = U + Ω×X, then re-expression in
// the next frame by C(b) = R_stepᵀ (Coriolis/centrifugal are exactly the observer rotation).
// Rotation: explicit torque + one-Newton implicit gyroscopic step (Catto) on absolute ω_b.
// Orientation: q⁺ = q_step⁻¹ ⊗ q ⊗ normalize([1, ½dt ω_b⁺]).
import { v3, m3, quat, cayleyRotate } from './math.js';

const _W = new Float64Array(3),
  _R = new Float64Array(9),
  _tb = new Float64Array(3),
  _t = new Float64Array(3);
const _w0 = new Float64Array(3),
  _Iw = new Float64Array(3),
  _f = new Float64Array(3),
  _wn = new Float64Array(3);
const _S1 = new Float64Array(9),
  _S2 = new Float64Array(9),
  _J = new Float64Array(9);
const _dq = new Float64Array(4),
  _q = new Float64Array(4);

export function clearForces(world) {
  for (const c of world.clusters)
    if (c.alive) {
      v3.zero(c.F);
      v3.zero(c.T);
    }
}

// Frame force F applied at frame point p (at the COM if p is null).
export function applyForce(c, F, p = null) {
  c.F[0] += F[0];
  c.F[1] += F[1];
  c.F[2] += F[2];
  if (p) {
    const rx = p[0] - c.X[0],
      ry = p[1] - c.X[1],
      rz = p[2] - c.X[2];
    c.T[0] += ry * F[2] - rz * F[1];
    c.T[1] += rz * F[0] - rx * F[2];
    c.T[2] += rx * F[1] - ry * F[0];
  }
}

export function integrateCluster(world, c) {
  if (!c.alive || !(c.M > 0)) return;
  const fr = world.frame,
    Om = fr.Om,
    dt = world.params.dt,
    X = c.X,
    U = c.U;
  const iM = 1 / c.M;
  c.A[0] = c.F[0] * iM;
  c.A[1] = c.F[1] * iM;
  c.A[2] = c.F[2] * iM;

  // --- translation ---
  _W[0] = U[0] + (Om[1] * X[2] - Om[2] * X[1]) + dt * c.A[0];
  _W[1] = U[1] + (Om[2] * X[0] - Om[0] * X[2]) + dt * c.A[1];
  _W[2] = U[2] + (Om[0] * X[1] - Om[1] * X[0]) + dt * c.A[2];
  X[0] += dt * _W[0];
  X[1] += dt * _W[1];
  X[2] += dt * _W[2];
  cayleyRotate(X, fr.b, X);
  cayleyRotate(_W, fr.b, _W);
  U[0] = _W[0] - (Om[1] * X[2] - Om[2] * X[1]);
  U[1] = _W[1] - (Om[2] * X[0] - Om[0] * X[2]);
  U[2] = _W[2] - (Om[0] * X[1] - Om[1] * X[0]);

  // --- rotation (body coordinates, absolute spin) ---
  m3.fromQuat(_R, c.q);
  m3.mulTV(_tb, _R, c.T);
  m3.mulV(_t, c.IbInv, _tb);
  v3.addScaled(_w0, c.wb, _t, dt);
  m3.mulV(_Iw, c.Ib, _w0);
  v3.cross(_f, _w0, _Iw);
  v3.scale(_f, _f, dt);
  m3.skew(_S1, _w0);
  m3.mul(_S1, _S1, c.Ib);
  m3.skew(_S2, _Iw);
  for (let k = 0; k < 9; k++) _J[k] = c.Ib[k] + dt * (_S1[k] - _S2[k]);
  m3.solve(_t, _J, _f);
  v3.sub(_wn, _w0, _t);
  // absolute angular acceleration in frame coordinates (stress solver input, §A.7.2.1)
  v3.sub(_t, _wn, c.wb);
  v3.scale(_t, _t, 1 / dt);
  m3.mulV(c.alpha, _R, _t);
  v3.copy(c.wb, _wn);

  // --- orientation ---
  const hd = 0.5 * dt;
  _dq[0] = 1;
  _dq[1] = hd * _wn[0];
  _dq[2] = hd * _wn[1];
  _dq[3] = hd * _wn[2];
  quat.normalize(_dq, _dq);
  quat.mul(_q, c.q, _dq);
  quat.mul(_q, fr.qstepInv, _q);
  quat.normalize(c.q, _q);
}

export function integrateClusters(world) {
  for (const c of world.clusters) integrateCluster(world, c);
}
