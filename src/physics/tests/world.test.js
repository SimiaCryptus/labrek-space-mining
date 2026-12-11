import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step } from '../world.js';
import { measure } from '../ledger.js';
import { hashState } from '../hash.js';
import { frameVel } from '../frame.js';
import { spawnParticle } from '../particles.js';
import { MAT } from '../materials.js';
import { v3 } from '../math.js';
import { box } from './helpers/scenes.js';

const V = () => new Float64Array(3);

test('two-body orbit in a rotating frame conserves P (1e-9), L (1e-6), E (1e-4) in 𝓘', () => {
  const w = createWorld({ Omega: [0, 0, 2e-3], Gmult: 1e4 });
  const a = box(w, 2, 2, 2, MAT.NFE),
    b = box(w, 1, 1, 1, MAT.NFE);
  const Mt = a.M + b.M,
    d = 30,
    v = Math.sqrt((w.params.Geff * Mt) / d);
  v3.set(a.X, (-d * b.M) / Mt, 0, 0);
  v3.set(b.X, (d * a.M) / Mt, 0, 0);
  frameVel(a.U, w.frame, a.X, [0, (-v * b.M) / Mt, 0]);
  frameVel(b.U, w.frame, b.X, [0, (v * a.M) / Mt, 0]);
  const m0 = measure(w),
    pScale = b.M * v;
  let maxDE = 0;
  for (let i = 1; i <= 100000; i++) {
    step(w);
    if (i % 1000 === 0) maxDE = Math.max(maxDE, Math.abs(measure(w).E - m0.E));
  }
  const m1 = measure(w);
  assert.ok(v3.len(v3.sub(V(), m1.P, m0.P)) / pScale < 1e-9, 'P');
  assert.ok(v3.len(v3.sub(V(), m1.L, m0.L)) / v3.len(m0.L) < 1e-6, 'L');
  assert.ok(maxDE / Math.abs(m0.E) < 1e-4, `E drift ${maxDE / Math.abs(m0.E)}`);
  assert.ok(v3.len(v3.sub(V(), b.X, [(d * a.M) / Mt, 0, 0])) > 1, 'bodies actually moved');
});

function scene(perturb = 0) {
  const w = createWorld({ Gmult: 1e5 });
  const a = box(w, 3, 3, 2, MAT.SIL);
  v3.set(a.wb, 2e-4, 1e-4, 1e-3 + perturb);
  const b = box(w, 1, 2, 1, MAT.REG, [15, 1, 0]);
  v3.set(b.U, -1e-3, 2e-3, 0);
  for (let i = 0; i < 20; i++)
    spawnParticle(w.particles, [8 + i * 0.1, -3, 1], [0, 0.002 * i, 0], 5);
  for (let i = 0; i < 2000; i++) step(w);
  return hashState(w);
}

test('determinism: identical runs give identical hashState; perturbation changes it', () => {
  const h = scene();
  assert.equal(scene(), h);
  assert.notEqual(scene(1e-15), h);
});
