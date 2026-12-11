import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step } from '../world.js';
import { toInertial, frameVel, inertialQuat, rebase } from '../frame.js';
import { spawnParticle } from '../particles.js';
import { potentialAt } from '../gravity/direct.js';
import { MAT } from '../materials.js';
import { v3, m3, quat } from '../math.js';
import { box, setInertialVelocity } from './helpers/scenes.js';
import { closeVec } from './helpers/close.js';

const V = () => new Float64Array(3);

test('free particle integrated in 𝓕 maps to a straight line in 𝓘', () => {
  const w = createWorld({ Omega: [0.01, 0.005, -0.02], gravity: false });
  const x0 = [5, -3, 2],
    W0 = [0.01, 0.004, -0.007];
  spawnParticle(w.particles, x0, frameVel(V(), w.frame, x0, W0), 1);
  const N = 100000;
  for (let i = 0; i < N; i++) step(w);
  const xI = toInertial(V(), w.frame, w.particles.x.subarray(0, 3));
  const t = N * w.params.dt;
  closeVec(xI, [x0[0] + t * W0[0], x0[1] + t * W0[1], x0[2] + t * W0[2]], 1e-9);
});

test('sun direction stays fixed in 𝓘', () => {
  const w = createWorld({ Omega: [3e-4, -2e-4, 1e-3], gravity: false });
  const s0 = toInertial(V(), w.frame, w.frame.sun);
  for (let i = 0; i < 100000; i++) step(w);
  closeVec(toInertial(V(), w.frame, w.frame.sun), s0, 1e-12);
  assert.ok(Math.abs(v3.len(w.frame.sun) - 1) < 1e-15);
});

test('Jacobi integral bounded in a static point-mass potential', () => {
  const w = createWorld({ Omega: [0, 0, 0.05], Gmult: 1e6 });
  box(w, 1, 1, 1, MAT.NFE); // point mass at origin (static in 𝓕)
  const x0 = [20, 0, 0];
  const i = spawnParticle(w.particles, x0, frameVel(V(), w.frame, x0, [0, 0.4, 0.05]), 1);
  const P = w.particles,
    Om = w.frame.Om,
    ox = V();
  const CJ = () => {
    const x = P.x.subarray(3 * i, 3 * i + 3),
      u = P.u.subarray(3 * i, 3 * i + 3);
    v3.cross(ox, Om, x);
    return 0.5 * v3.len2(u) + potentialAt(w, x) - 0.5 * v3.len2(ox);
  };
  const c0 = CJ(),
    phi0 = Math.abs(potentialAt(w, x0));
  let maxDev = 0;
  for (let k = 0; k < 30000; k++) {
    step(w);
    maxDev = Math.max(maxDev, Math.abs(CJ() - c0));
  }
  assert.ok(P.alive[i], 'particle stayed bound');
  assert.ok(maxDev < 2e-3 * phi0, `C_J deviation ${maxDev / phi0}`);
});

function rebaseScene() {
  const w = createWorld({ Omega: [0, 0, 0.01], gravity: false });
  const c = box(w, 3, 2, 1, MAT.SIL, [3, 1, -2]);
  setInertialVelocity(w, c, [0.004, -0.01, 0.002]);
  v3.set(c.wb, 0.01, -0.02, 0.015);
  const x = [-4, 2, 5];
  spawnParticle(w.particles, x, frameVel(V(), w.frame, x, [0.02, 0.01, -0.005]), 1);
  return { w, c };
}

test('re-basing Ω mid-run does not change 𝓘 trajectories', () => {
  const A = rebaseScene(),
    B = rebaseScene();
  for (let i = 0; i < 3000; i++) {
    if (i === 1000) rebase(B.w, [0.003, -0.002, 0.02]);
    step(A.w);
    step(B.w);
  }
  assert.equal(B.w.frame.rebases, 1);
  closeVec(toInertial(V(), A.w.frame, A.c.X), toInertial(V(), B.w.frame, B.c.X), 1e-10, 'X');
  closeVec(
    toInertial(V(), A.w.frame, A.w.particles.x.subarray(0, 3)),
    toInertial(V(), B.w.frame, B.w.particles.x.subarray(0, 3)),
    1e-10,
    'particle'
  );
  const qa = inertialQuat(quat.create(), A.w.frame, A.c.q),
    qb = inertialQuat(quat.create(), B.w.frame, B.c.q);
  for (const e of [
    [1, 0, 0],
    [0, 1, 0],
  ])
    closeVec(quat.rotate(V(), qa, e), quat.rotate(V(), qb, e), 1e-10, 'q');
});

test('Ω initializes to the primary spin and then stays put', () => {
  const w = createWorld({ gravity: false });
  const c = box(w, 4, 3, 2, MAT.SIL);
  v3.set(c.wb, 0, 0, 1e-3);
  step(w);
  closeVec(w.frame.Om, [0, 0, 1e-3], 1e-15);
  for (let i = 0; i < 200; i++) step(w);
  assert.equal(w.frame.rebases, 1);
});

test('tumbling primary: Ω is aligned with L', () => {
  const w = createWorld({ gravity: false });
  const c = box(w, 3, 2, 1, MAT.SIL);
  v3.set(c.wb, 3e-4, 4e-4, 2e-4);
  step(w);
  const R = m3.fromQuat(m3.create(), c.q),
    L = m3.mulV(V(), R, m3.mulV(V(), c.Ib, c.wb));
  const Om = w.frame.Om;
  assert.ok(v3.len(Om) > 0);
  assert.ok(v3.len(v3.cross(V(), Om, L)) < 1e-9 * v3.len(Om) * v3.len(L));
});
