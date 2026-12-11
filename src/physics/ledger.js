// Diagnostics ledger (physics.md §A.10). All quantities in 𝓘-equivalent form.
import { m3, quat } from './math.js';
import { potentialEnergy } from './gravity/direct.js';

const _R = new Float64Array(9),
  _l = new Float64Array(3);

export function measure(world, out = {}) {
  const Om = world.frame.Om;
  let K = 0,
    M = 0,
    px = 0,
    py = 0,
    pz = 0,
    lx = 0,
    ly = 0,
    lz = 0;
  for (const c of world.clusters) {
    if (!c.alive || !(c.M > 0)) continue;
    const X = c.X,
      U = c.U,
      m = c.M;
    const Wx = U[0] + Om[1] * X[2] - Om[2] * X[1];
    const Wy = U[1] + Om[2] * X[0] - Om[0] * X[2];
    const Wz = U[2] + Om[0] * X[1] - Om[1] * X[0];
    K += 0.5 * m * (Wx * Wx + Wy * Wy + Wz * Wz);
    m3.mulV(_l, c.Ib, c.wb);
    K += 0.5 * (c.wb[0] * _l[0] + c.wb[1] * _l[1] + c.wb[2] * _l[2]);
    m3.fromQuat(_R, c.q);
    m3.mulV(_l, _R, _l);
    lx += _l[0] + m * (X[1] * Wz - X[2] * Wy);
    ly += _l[1] + m * (X[2] * Wx - X[0] * Wz);
    lz += _l[2] + m * (X[0] * Wy - X[1] * Wx);
    px += m * Wx;
    py += m * Wy;
    pz += m * Wz;
    M += m;
  }
  const P = world.particles;
  for (let i = 0; i < P.hi; i++) {
    if (!P.alive[i]) continue;
    const j = 3 * i,
      m = P.m[i],
      x = P.x[j],
      y = P.x[j + 1],
      z = P.x[j + 2];
    const Wx = P.u[j] + Om[1] * z - Om[2] * y;
    const Wy = P.u[j + 1] + Om[2] * x - Om[0] * z;
    const Wz = P.u[j + 2] + Om[0] * y - Om[1] * x;
    K += 0.5 * m * (Wx * Wx + Wy * Wy + Wz * Wz);
    px += m * Wx;
    py += m * Wy;
    pz += m * Wz;
    lx += m * (y * Wz - z * Wy);
    ly += m * (z * Wx - x * Wz);
    lz += m * (x * Wy - y * Wx);
    M += m;
  }
  const e = world.escaped,
    qf = world.frame.qf;
  out.P = quat.rotate(new Float64Array(3), qf, [px, py, pz]);
  out.L = quat.rotate(new Float64Array(3), qf, [lx, ly, lz]);
  for (let k = 0; k < 3; k++) {
    out.P[k] += e.P[k];
    out.L[k] += e.L[k];
  }
  out.K = K;
  out.W = world.params.gravity === false ? 0 : potentialEnergy(world);
  out.Kesc = e.K;
  out.E = K + out.W + e.K;
  out.M = M + e.M;
  return out;
}
