import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step } from '../world.js';
import { toInertial, toFrame, inertialQuat, inertialVel } from '../frame.js';
import { MAT } from '../materials.js';
import { v3, m3, quat } from '../math.js';
import { box, setInertialVelocity } from './helpers/scenes.js';
import { relClose, closeVec } from './helpers/close.js';

const V = () => new Float64Array(3);

function spinner(Om) {
  const w = createWorld({ Omega: Om, gravity: false });
  const c = box(w, 3, 2, 1, MAT.SIL, [1, 2, 3]);
  setInertialVelocity(w, c, [0.01, -0.02, 0.005]);
  v3.set(c.wb, 0.02, -0.05, 0.03);
  return { w, c };
}

test('torque-free body: Ω = 0 and Ω ≠ 0 agree in 𝓘', () => {
  const A = spinner([0, 0, 0]),
    B = spinner([2e-3, -1e-3, 4e-3]);
  for (let i = 0; i < 6000; i++) {
    step(A.w);
    step(B.w);
  }
  closeVec(toInertial(V(), A.w.frame, A.c.X), toInertial(V(), B.w.frame, B.c.X), 1e-9, 'X');
  closeVec(A.c.wb, B.c.wb, 1e-12, 'ω_b');
  const qa = inertialQuat(quat.create(), A.w.frame, A.c.q),
    qb = inertialQuat(quat.create(), B.w.frame, B.c.q);
  for (const e of [
    [1, 0, 0],
    [0, 0, 1],
  ])
    closeVec(quat.rotate(V(), qa, e), quat.rotate(V(), qb, e), 1e-9, 'q');
});

test('constant inertial force in a rotating frame: exact symplectic-Euler trajectory in 𝓘', () => {
  const w = createWorld({ Omega: [0, 0, 0.01], gravity: false });
  const c = box(w, 2, 2, 2, MAT.SIL, [1, 0, 0]);
  const X0 = [1, 0, 0],
    W0 = [0, 0.02, 0],
    aI = [1e-3, -5e-4, 2e-4];
  setInertialVelocity(w, c, W0);
  const FI = aI.map((a) => a * c.M),
    N = 600,
    dt = w.params.dt;
  for (let n = 0; n < N; n++) step(w, [{ cluster: c.id, F: toFrame(V(), w.frame, FI) }]);
  const k = (dt * dt * N * (N + 1)) / 2,
    t = N * dt;
  closeVec(
    toInertial(V(), w.frame, c.X),
    X0.map((x, i) => x + t * W0[i] + k * aI[i]),
    1e-10,
    'X'
  );
  const WI = toInertial(V(), w.frame, inertialVel(V(), w.frame, c.X, c.U));
  closeVec(
    WI,
    W0.map((u, i) => u + t * aI[i]),
    1e-12,
    'W'
  );
});

test('constant body torque about a principal axis: ω = τ t / I', () => {
  const w = createWorld({ Omega: [0, 0, 0], gravity: false });
  const c = box(w, 3, 2, 1, MAT.SIL);
  const tau = 0.5,
    N = 600,
    R = m3.create();
  for (let n = 0; n < N; n++) {
    m3.fromQuat(R, c.q);
    step(w, [{ cluster: c.id, T: m3.mulV(V(), R, [0, 0, tau]) }]);
  }
  relClose(c.wb[2], (N * w.params.dt * tau) / c.Ib[8], 1e-12);
  assert.ok(Math.abs(c.wb[0]) < 1e-18 && Math.abs(c.wb[1]) < 1e-18);
});

test('torque-free tumbling at asteroid rates: L conserved in 𝓘, rotational KE non-increasing', () => {
  const w = createWorld({ Omega: [0, 0, 3e-4], gravity: false });
  const c = box(w, 3, 2, 1, MAT.SIL);
  v3.set(c.wb, 3e-4, 4e-4, 2e-4);
  const LI = () =>
    quat.rotate(V(), inertialQuat(quat.create(), w.frame, c.q), m3.mulV(V(), c.Ib, c.wb));
  const KE = () => 0.5 * v3.dot(c.wb, m3.mulV(V(), c.Ib, c.wb));
  const L0 = LI();
  let k = KE();
  for (let i = 0; i < 10000; i++) {
    step(w);
    const k1 = KE();
    assert.ok(k1 <= k * (1 + 1e-12), `KE grew at step ${i}`);
    k = k1;
  }
  assert.ok(v3.len(v3.sub(V(), LI(), L0)) / v3.len(L0) < 1e-6);
});

// Reference: RK4 on Euler's equations with a fine step.
function rk4FlipTime(I, w0, dt, maxT) {
  const f = (w) => [
    ((I[1] - I[2]) * w[1] * w[2]) / I[0],
    ((I[2] - I[0]) * w[2] * w[0]) / I[1],
    ((I[0] - I[1]) * w[0] * w[1]) / I[2],
  ];
  const ax = (a, b, s) => a.map((x, i) => x + s * b[i]);
  let w = w0.slice(),
    t = 0;
  while (t < maxT) {
    const k1 = f(w),
      k2 = f(ax(w, k1, dt / 2)),
      k3 = f(ax(w, k2, dt / 2)),
      k4 = f(ax(w, k3, dt));
    w = w.map((x, i) => x + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    t += dt;
    if (w[1] * w0[1] < 0) return t;
  }
  return Infinity;
}

test('Dzhanibekov: intermediate-axis flip time within 5% of RK4 reference', () => {
  const w = createWorld({ Omega: [0, 0, 0], gravity: false });
  const c = box(w, 6, 3, 1, MAT.NFE); // intermediate axis = y
  const w0 = [1e-3, 0.1, 1e-3];
  v3.set(c.wb, ...w0);
  const ref = rk4FlipTime([c.Ib[0], c.Ib[4], c.Ib[8]], w0, 1 / 600, 400);
  assert.ok(Number.isFinite(ref), 'reference flips');
  let t = Infinity;
  for (let n = 1; n <= 400 * 60; n++) {
    step(w);
    if (c.wb[1] * w0[1] < 0) {
      t = n * w.params.dt;
      break;
    }
  }
  assert.ok(Number.isFinite(t), 'expected a flip');
  assert.ok(Math.abs(t - ref) / ref < 0.05, `flip ${t}s vs ref ${ref}s`);
});
