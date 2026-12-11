import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../world.js';
import {
  FS,
  AXIS_DIR,
  addClusterFaces,
  setState,
  staticFailure,
  faceRatio,
  applyFatigue,
  rankCandidates,
} from '../faces.js';
import { removeVoxel } from '../clusters.js';
import { MAT } from '../materials.js';
import { box } from './helpers/scenes.js';
import { close, relClose } from './helpers/close.js';

test('lattice faces: count, canonical order, slots, strengths', () => {
  const w = createWorld();
  const c = box(w, 3, 2, 2, MAT.SIL, [0, 0, 0], true);
  const F = w.faces,
    V = w.voxels;
  assert.equal(F.count, 20); // 2·2·2 + 3·1·2 + 3·2·1
  for (let f = 0; f < F.hi; f++) {
    assert.ok(F.alive[f]);
    const a = F.a[f],
      b = F.b[f],
      ax = F.axis[f];
    assert.ok(a < b);
    assert.deepEqual([V.kx[b] - V.kx[a], V.ky[b] - V.ky[a], V.kz[b] - V.kz[a]], AXIS_DIR[ax]);
    assert.equal(F.vface[6 * a + ax], f);
    assert.equal(F.vface[6 * b + (ax ^ 1)], f);
    assert.equal(F.state[f], FS.BONDED);
    relClose(F.area[f], 4, 1e-15);
    relClose(F.coh[f], w.mats[MAT.SIL].shear, 1e-15);
    relClose(F.ten[f], w.mats[MAT.SIL].ten, 1e-15);
    relClose(F.mud[f], w.params.kappaMu * F.mus[f], 1e-15);
  }
  addClusterFaces(w, c, FS.BONDED); // idempotent
  assert.equal(F.count, 20);
});

test('removing a voxel kills its faces and nothing else', () => {
  const w = createWorld();
  const c = box(w, 3, 2, 2, MAT.SIL, [0, 0, 0], true);
  removeVoxel(w, c.voxels[0]); // corner voxel: 3 faces
  const F = w.faces,
    V = w.voxels;
  assert.equal(F.count, 17);
  for (let f = 0; f < F.hi; f++) if (F.alive[f]) assert.ok(V.alive[F.a[f]] && V.alive[F.b[f]]);
});

test('staticFailure table (§A.5.2)', () => {
  const B = FS.BONDED,
    S = FS.STICK;
  assert.equal(staticFailure(B, 100, 50, 0.5, 0, 10, 104), null);
  assert.deepEqual(staticFailure(B, 100, 50, 0.5, 0, 10, 106), {
    to: FS.SLIP,
    reason: 'FRACTURE_SHEAR',
  });
  assert.deepEqual(staticFailure(B, 100, 50, 0.5, 0, -60, 0), {
    to: FS.OPEN,
    reason: 'FRACTURE_TENSION',
  });
  assert.equal(staticFailure(B, 100, 50, 0.5, 0, -40, 0), null);
  assert.equal(staticFailure(B, 100, 50, 0.5, 0.5, -30, 0).to, FS.OPEN); // damage halves tensile strength
  assert.equal(staticFailure(B, 100, 50, 0.5, 0, 0, 0), null);
  assert.equal(staticFailure(S, 0, 0, 0.5, 0, 10, 4.9), null);
  assert.equal(staticFailure(S, 0, 0, 0.5, 0, 10, 5.1).to, FS.SLIP);
  assert.equal(staticFailure(S, 0, 0, 0.5, 0, -1, 0).to, FS.OPEN);
  assert.equal(staticFailure(S, 0, 0, 0.5, 0, -1e-4, 0, 1e-3), null); // inside the tension tolerance
  assert.equal(staticFailure(FS.SLIP, 0, 0, 0.5, 0, -5, 5), null); // dynamic faces are not tested
});

test('faceRatio', () => {
  relClose(faceRatio(FS.BONDED, 100, 50, 0.5, 0, 10, 52.5), 0.5, 1e-15);
  relClose(faceRatio(FS.BONDED, 100, 50, 0.5, 0, -25, 0), 0.5, 1e-15);
  assert.ok(faceRatio(FS.STICK, 0, 0, 0.5, 0, -1, 0) >= 1e29);
  assert.equal(faceRatio(FS.STICK, 0, 0, 0.5, 0, 0, 0), 0);
});

test('setState drops cohesion; fatigue only above the onset on BONDED faces', () => {
  const w = createWorld();
  box(w, 2, 1, 1, MAT.SIL, [0, 0, 0], true);
  const F = w.faces;
  applyFatigue(w, 0, 0.5, 2);
  assert.equal(F.dmg[0], 0);
  applyFatigue(w, 0, 0.8, 2); // 0.2 · kfat(1) · kFatigue(0.05) · 2
  close(F.dmg[0], 0.02, 1e-7);
  setState(w, 0, FS.OPEN);
  assert.equal(F.state[0], FS.OPEN);
  assert.equal(F.coh[0], 0);
  assert.equal(F.ten[0], 0);
  assert.equal(F.count, 1);
  applyFatigue(w, 0, 5, 2);
  close(F.dmg[0], 0.02, 1e-7);
});

test('rankCandidates: ratio descending, ties by face id, rate-limited', () => {
  const c = [
    { face: 5, r: 1 },
    { face: 2, r: Infinity },
    { face: 3, r: Infinity },
    { face: 9, r: 3 },
  ];
  assert.deepEqual(
    rankCandidates(c.slice(), 3).map((x) => x.face),
    [2, 3, 9]
  );
  assert.deepEqual(
    rankCandidates(c.slice(), 10).map((x) => x.face),
    [2, 3, 9, 5]
  );
});
