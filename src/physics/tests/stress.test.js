import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../world.js';
import { evaluateStress } from '../stress.js';
import { FS, setState } from '../faces.js';
import { MAT } from '../materials.js';
import { box } from './helpers/scenes.js';
import { close, relClose } from './helpers/close.js';

const opts = { gravity: false, stressTol: 1e-12 };

test('column pushed at one end: face k carries (n−1−k)·m·a in compression', () => {
  const w = createWorld(opts);
  const n = 8,
    c = box(w, 1, 1, n, MAT.SIL, [0, 0, 0], true);
  const V = w.voxels,
    F = w.faces,
    m = V.mass[0],
    a = 1e-3;
  c.A[2] = a;
  V.fext[2] = c.M * a; // thrust on voxel 0 (z = 0)
  const r = evaluateStress(w, c);
  assert.equal(r.faces, n - 1);
  assert.ok(r.residual < 1e-9, `residual ${r.residual}`);
  assert.equal(r.cands.length, 0);
  for (let f = 0; f < F.hi; f++) {
    const k = V.kz[F.a[f]];
    relClose(F.F[3 * f + 2], -(n - 1 - k) * m * a, 1e-6, `face ${k}`);
    close(F.F[3 * f], 0, 1e-6);
    close(F.F[3 * f + 1], 0, 1e-6);
  }
});

test('two parallel columns share the load equally; lateral faces stay unloaded', () => {
  const w = createWorld(opts);
  const n = 6,
    c = box(w, 2, 1, n, MAT.SIL, [0, 0, 0], true);
  const V = w.voxels,
    F = w.faces,
    m = V.mass[0],
    a = 1e-3;
  c.A[2] = a;
  V.fext[2] = (c.M * a) / 2; // voxel 0: column x = 0, z = 0
  V.fext[3 * n + 2] = (c.M * a) / 2; // voxel n: column x = 1, z = 0
  const r = evaluateStress(w, c);
  assert.ok(r.residual < 1e-9, `residual ${r.residual}`);
  for (let f = 0; f < F.hi; f++) {
    if (F.axis[f] === 4) {
      const k = V.kz[F.a[f]];
      relClose(F.F[3 * f + 2], -(n - 1 - k) * m * a, 1e-6, `column face ${k}`);
    } else {
      close(F.F[3 * f], 0, 1e-6 * m * a * n, 'lateral');
      close(F.F[3 * f + 1], 0, 1e-6 * m * a * n);
      close(F.F[3 * f + 2], 0, 1e-6 * m * a * n);
    }
  }
});

test('STICK faces cannot carry tension: they come back as OPEN candidates', () => {
  const w = createWorld({ gravity: false });
  const n = 6,
    c = box(w, 1, 1, n, MAT.SIL, [0, 0, 0], true);
  for (let f = 0; f < w.faces.hi; f++) setState(w, f, FS.STICK);
  const V = w.voxels,
    a = 1e-3;
  c.A[2] = -a;
  V.fext[2] = -c.M * a; // voxel 0 is dragged away: the column is in tension
  const r = evaluateStress(w, c);
  assert.equal(r.cands.length, n - 1);
  for (const x of r.cands) assert.equal(x.to, FS.OPEN);
});

test('unloaded cluster: zero ratios, no candidates', () => {
  const w = createWorld({ gravity: false });
  const c = box(w, 3, 3, 3, MAT.REG, [0, 0, 0], true);
  const r = evaluateStress(w, c);
  assert.equal(r.cands.length, 0);
  assert.ok(r.maxRatio < 1e-12);
});
