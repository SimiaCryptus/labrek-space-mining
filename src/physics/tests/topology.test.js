import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../world.js';
import { measure } from '../ledger.js';
import { FS, setState } from '../faces.js';
import { splitCluster, mergeClusters } from '../topology.js';
import { voxelPos, pointVelocity } from '../clusters.js';
import { MAT } from '../materials.js';
import { v3, quat } from '../math.js';
import { box } from './helpers/scenes.js';
import { relClose, closeVec } from './helpers/close.js';

const V3 = () => new Float64Array(3);

function scene() {
  const w = createWorld({ Omega: [1e-3, -2e-3, 5e-3], gravity: false });
  const c = box(w, 4, 3, 2, MAT.SIL, [10, -5, 3], true);
  quat.normalize(c.q, [0.9, 0.2, -0.3, 0.1]);
  v3.set(c.wb, 0.01, 0.02, -0.03);
  v3.set(c.U, 0.1, 0, -0.05);
  return { w, c };
}

function cut(w, x0) {
  const F = w.faces,
    V = w.voxels;
  for (let f = 0; f < F.hi; f++) {
    if (F.alive[f] && V.kx[F.a[f]] === x0 && V.kx[F.b[f]] === x0 + 1) setState(w, f, FS.OPEN);
  }
}

function conserved(m0, m1, tol, withL = true) {
  relClose(m1.M, m0.M, 1e-14, 'M');
  assert.ok(v3.len(v3.sub(V3(), m1.P, m0.P)) <= tol * v3.len(m0.P), 'P');
  if (withL) assert.ok(v3.len(v3.sub(V3(), m1.L, m0.L)) <= tol * v3.len(m0.L), 'L');
}

test('split conserves P, L, K, mass; world positions and velocities are unchanged', () => {
  const { w, c } = scene();
  const V = w.voxels,
    ids = [...c.voxels];
  const before = ids.map((v) => {
    const p = voxelPos(V3(), c, V, v);
    return [p, pointVelocity(V3(), w, c, p)];
  });
  const m0 = measure(w);
  cut(w, 1);
  const parts = splitCluster(w, c);
  assert.equal(parts.length, 2);
  assert.equal(parts[0].voxels.length + parts[1].voxels.length, 24);
  const m1 = measure(w);
  conserved(m0, m1, 1e-11);
  relClose(m1.K, m0.K, 1e-11, 'K');
  ids.forEach((v, i) => {
    const k = w.clusters[V.cluster[v]];
    const p = voxelPos(V3(), k, V, v);
    closeVec(p, before[i][0], 1e-10, 'pos');
    closeVec(pointVelocity(V3(), w, k, p), before[i][1], 1e-11, 'vel');
  });
  assert.equal(splitCluster(w, parts[0]).length, 1); // already connected
});

test('merge conserves P and L exactly, loses no energy for co-moving parts, restores faces', () => {
  const { w, c } = scene();
  const m0 = measure(w);
  cut(w, 1);
  const [a, b] = splitCluster(w, c);
  const A = mergeClusters(w, a, b);
  const m1 = measure(w);
  conserved(m0, m1, 1e-10);
  relClose(m1.K, m0.K, 1e-10, 'K');
  assert.equal(A.voxels.length, 24);
  assert.equal(w.clusters.filter((k) => k.alive).length, 1);
  const ev = w.events.find((e) => e.type === 'merge');
  assert.ok(ev && Math.abs(ev.dK) < 1e-9 * m0.K);
  const F = w.faces,
    count = [0, 0, 0, 0];
  for (let f = 0; f < F.hi; f++) if (F.alive[f]) count[F.state[f]]++;
  assert.equal(count[FS.BONDED], 40);
  assert.equal(count[FS.STICK], 6);
  assert.equal(count[FS.SLIP] + count[FS.OPEN], 0);
  assert.equal(splitCluster(w, A).length, 1); // STICK faces are static
});

test('inelastic merge books the lost kinetic energy as heat', () => {
  const w = createWorld({ gravity: false });
  const a = box(w, 2, 2, 2, MAT.SIL, [0, 0, 0]);
  const b = box(w, 2, 2, 2, MAT.SIL, [4, 0, 0]);
  v3.set(a.U, 0.05, 0, 0);
  v3.set(b.U, -0.05, 0, 0);
  const m0 = measure(w);
  mergeClusters(w, a, b);
  const m1 = measure(w);
  assert.ok(w.Eheat > 0);
  relClose(m1.K + w.Eheat, m0.K, 1e-9, 'K + heat');
  conserved(m0, m1, 1e-10);
});

test('small fast fragments are demoted to particles (P and mass conserved)', () => {
  const w = createWorld({ gravity: false });
  const c = box(w, 6, 1, 1, MAT.SIL, [0, 0, 0], true);
  v3.set(c.wb, 0, 0, 0.02);
  v3.set(c.U, 0.01, 0, 0);
  const m0 = measure(w);
  cut(w, 4);
  const parts = splitCluster(w, c);
  assert.equal(parts.length, 1);
  assert.equal(w.particles.count, 1);
  assert.equal(w.voxels.alive[5], 0);
  assert.equal(c.voxels.length, 5);
  const m1 = measure(w);
  conserved(m0, m1, 1e-11, false); // L loses only the dropped cube-inertia term of one voxel
});
