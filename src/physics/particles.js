// Point-mass particle pool (physics.md §A.9 step 6). Same observer-rotation step as clusters.
// Particles feel gravity but do not source it. Escapes are booked in 𝓘 (world.escaped).
import { quat, cayleyRotate } from './math.js';

export function createParticlePool(cap) {
  return {
    cap,
    hi: 0,
    count: 0,
    free: [],
    alive: new Uint8Array(cap),
    x: new Float64Array(3 * cap),
    u: new Float64Array(3 * cap),
    m: new Float64Array(cap),
    mat: new Uint8Array(cap),
    age: new Float64Array(cap),
  };
}

export function spawnParticle(P, x, u, m, mat = 0) {
  let i;
  if (P.free.length) i = P.free.pop();
  else if (P.hi < P.cap) i = P.hi++;
  else return -1;
  const j = 3 * i;
  P.x[j] = x[0];
  P.x[j + 1] = x[1];
  P.x[j + 2] = x[2];
  P.u[j] = u[0];
  P.u[j + 1] = u[1];
  P.u[j + 2] = u[2];
  P.m[i] = m;
  P.mat[i] = mat;
  P.age[i] = 0;
  P.alive[i] = 1;
  P.count++;
  return i;
}

export function killParticle(P, i) {
  if (!P.alive[i]) return;
  P.alive[i] = 0;
  P.count--;
  P.free.push(i);
}

const _x = new Float64Array(3),
  _W = new Float64Array(3),
  _g = new Float64Array(3);
const _qn = new Float64Array(4),
  _v = new Float64Array(3),
  _o = new Float64Array(3);

function bookEscape(world, q, x, W, m) {
  const e = world.escaped;
  _v[0] = m * W[0];
  _v[1] = m * W[1];
  _v[2] = m * W[2];
  quat.rotate(_o, q, _v);
  e.P[0] += _o[0];
  e.P[1] += _o[1];
  e.P[2] += _o[2];
  _v[0] = m * (x[1] * W[2] - x[2] * W[1]);
  _v[1] = m * (x[2] * W[0] - x[0] * W[2]);
  _v[2] = m * (x[0] * W[1] - x[1] * W[0]);
  quat.rotate(_o, q, _v);
  e.L[0] += _o[0];
  e.L[1] += _o[1];
  e.L[2] += _o[2];
  e.K += 0.5 * m * (W[0] * W[0] + W[1] * W[1] + W[2] * W[2]);
  e.M += m;
}

// Must run before the frame advances; positions are written in next-frame coordinates and
// escapes are booked with q_f ⊗ q_step.
export function stepParticles(world, accelAt = null) {
  const P = world.particles;
  if (!P.count) return;
  const fr = world.frame,
    Om = fr.Om,
    dt = world.params.dt;
  const B = world.params.escapeBound,
    B2 = B * B;
  quat.mul(_qn, fr.qf, fr.qstep);
  quat.normalize(_qn, _qn);
  const x = P.x,
    u = P.u;
  for (let i = 0; i < P.hi; i++) {
    if (!P.alive[i]) continue;
    const j = 3 * i;
    _x[0] = x[j];
    _x[1] = x[j + 1];
    _x[2] = x[j + 2];
    _W[0] = u[j] + (Om[1] * _x[2] - Om[2] * _x[1]);
    _W[1] = u[j + 1] + (Om[2] * _x[0] - Om[0] * _x[2]);
    _W[2] = u[j + 2] + (Om[0] * _x[1] - Om[1] * _x[0]);
    if (accelAt) {
      accelAt(world, _x, _g);
      _W[0] += dt * _g[0];
      _W[1] += dt * _g[1];
      _W[2] += dt * _g[2];
    }
    _x[0] += dt * _W[0];
    _x[1] += dt * _W[1];
    _x[2] += dt * _W[2];
    cayleyRotate(_x, fr.b, _x);
    cayleyRotate(_W, fr.b, _W);
    x[j] = _x[0];
    x[j + 1] = _x[1];
    x[j + 2] = _x[2];
    u[j] = _W[0] - (Om[1] * _x[2] - Om[2] * _x[1]);
    u[j + 1] = _W[1] - (Om[2] * _x[0] - Om[0] * _x[2]);
    u[j + 2] = _W[2] - (Om[0] * _x[1] - Om[1] * _x[0]);
    P.age[i] += dt;
    if (_x[0] * _x[0] + _x[1] * _x[1] + _x[2] * _x[2] > B2) {
      bookEscape(world, _qn, _x, _W, P.m[i]);
      killParticle(P, i);
    }
  }
}
