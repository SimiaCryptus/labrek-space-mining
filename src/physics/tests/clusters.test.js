import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../world.js';
import {
  removeVoxel,
  updateMassProps,
  recomputeMassProps,
  voxelPos,
  pointVelocity,
  voxelKey,
} from '../clusters.js';
import { MAT } from '../materials.js';
import { v3, m3, quat } from '../math.js';
import { box } from './helpers/scenes.js';
import { close, relClose, closeVec } from './helpers/close.js';

test('box mass properties match the continuous box', () => {
  const w = createWorld();
  const c = box(w, 4, 3, 2, MAT.SIL);
  const M = w.mats[MAT.SIL].rho * 24 * 8;
  relClose(c.M, M, 1e-14);
  closeVec(c.s, [3, 2, 1], 1e-12);
  const a = 8,
    b = 6,
    d = 4;
  relClose(c.Ib[0], (M * (b * b + d * d)) / 12, 1e-12);
  relClose(c.Ib[4], (M * (a * a + d * d)) / 12, 1e-12);
  relClose(c.Ib[8], (M * (a * a + b * b)) / 12, 1e-12);
  for (const k of [1, 2, 3, 5, 6, 7]) close(c.Ib[k], 0, 1e-9 * c.Ib[0]);
  closeVec(m3.mul(m3.create(), c.Ib, c.IbInv), [1, 0, 0, 0, 1, 0, 0, 0, 1], 1e-12);
  close(c.rad, Math.sqrt(9 + 4 + 1) + Math.sqrt(3), 1e-12);
  assert.deepEqual([...c.aabb], [0, 0, 0, 3, 2, 1]);
});

test('incremental removal matches exact recompute; slots and occupancy stay consistent', () => {
  const w = createWorld();
  const c = box(w, 5, 4, 3, MAT.SIL);
  for (const k of [0, 7, 13, 21, 40]) removeVoxel(w, c.voxels[k % c.voxels.length]);
  updateMassProps(w, c);
  const s = Float64Array.from(c.s),
    I = Float64Array.from(c.Ib),
    M = c.M;
  recomputeMassProps(w, c);
  relClose(c.M, M, 1e-13);
  closeVec(c.s, s, 1e-12);
  for (const k of [0, 4, 8]) relClose(c.Ib[k], I[k], 1e-10);
  const V = w.voxels;
  assert.equal(c.voxels.length, 55);
  assert.equal(c.occ.size, 55);
  c.voxels.forEach((v, i) => {
    assert.equal(V.slot[v], i);
    assert.equal(V.cluster[v], c.id);
    assert.equal(c.occ.get(voxelKey(V, v)), v);
  });
});

test('COM re-base keeps world positions and material velocities fixed', () => {
  const w = createWorld({ Omega: [1e-3, -2e-3, 5e-3] });
  const c = box(w, 4, 3, 2, MAT.SIL, [10, -5, 3]);
  quat.normalize(c.q, [0.9, 0.2, -0.3, 0.1]);
  v3.set(c.wb, 0.01, 0.02, -0.03);
  v3.set(c.U, 0.1, 0, -0.05);
  const V = w.voxels,
    gone = c.voxels[0],
    keep = c.voxels.slice(1);
  const before = keep.map((v) => {
    const p = voxelPos(new Float64Array(3), c, V, v);
    return [p, pointVelocity(new Float64Array(3), w, c, p)];
  });
  removeVoxel(w, gone);
  updateMassProps(w, c);
  keep.forEach((v, i) => {
    const p = voxelPos(new Float64Array(3), c, V, v);
    closeVec(p, before[i][0], 1e-11, 'pos');
    closeVec(pointVelocity(new Float64Array(3), w, c, p), before[i][1], 1e-12, 'vel');
  });
});
