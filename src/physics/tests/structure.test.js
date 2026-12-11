import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step } from '../world.js';
import { FS } from '../faces.js';
import { MAT } from '../materials.js';
import { box } from './helpers/scenes.js';

test('Big Rocket: 50 kN on a bare regolith mount tears it off within 1 s', () => {
  const w = createWorld({ gravity: false });
  const c = box(w, 6, 6, 6, MAT.REG, [0, 0, 0], true);
  const V = w.voxels;
  let mount = -1;
  for (const v of c.voxels) if (V.kx[v] === 5 && V.ky[v] === 3 && V.kz[v] === 3) mount = v;
  assert.ok(mount >= 0);
  const id = c.id;
  let t = -1;
  for (let i = 0; i < 60; i++) {
    step(w, [{ voxel: mount, F: [5e4, 0, 0] }]);
    if (V.cluster[mount] !== id) {
      t = i;
      break;
    }
  }
  assert.ok(t >= 0, 'mount voxel should have detached');
  assert.ok(w.events.some((e) => e.type === 'fracture'));
  assert.ok(w.events.some((e) => e.type === 'split'));
});

test('the same engine on a composite block holds for 2 s', () => {
  const w = createWorld({ gravity: false });
  const c = box(w, 4, 4, 4, MAT.CMP, [0, 0, 0], true);
  const mount = c.voxels[0];
  for (let i = 0; i < 120; i++) step(w, [{ voxel: mount, F: [5e4, 0, 0] }]);
  assert.equal(w.clusters.filter((k) => k.alive).length, 1);
  const F = w.faces;
  let maxRatio = 0;
  for (let f = 0; f < F.hi; f++) {
    if (!F.alive[f]) continue;
    assert.equal(F.state[f], FS.BONDED);
    if (F.ratio[f] > maxRatio) maxRatio = F.ratio[f];
  }
  assert.ok(maxRatio < 0.1, `max ratio ${maxRatio}`);
  assert.ok(!w.events.some((e) => e.type === 'fracture'));
});
