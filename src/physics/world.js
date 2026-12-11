// World state and step pipeline (physics.md §A.9), stages implemented so far:
//   mass props → re-base Ω → forces (gravity, inputs) → particles → clusters → stress/fracture/split
//   → advance frame.
// The frame is advanced at the *end* of the step so that q_f always matches the coordinates
// the state is expressed in while forces are being computed (inputs may use toFrame exactly).
// Pending stages: contacts, merge timers, thermal (see tests/sim.test.js todos).
import { makeParams } from './params.js';
import { createMaterials } from './materials.js';
import { createVoxelPool } from './voxels.js';
import { createFrame, advanceFrame, maybeRebase } from './frame.js';
import { updateMassProps, voxelPos } from './clusters.js';
import { clearForces, integrateClusters, applyForce } from './rigid.js';
import { createParticlePool, stepParticles } from './particles.js';
import { directGravity, accelAt } from './gravity/direct.js';
import { createFacePool, setState, rankCandidates } from './faces.js';
import { evaluateStress } from './stress.js';
import { splitCluster } from './topology.js';
import { v3 } from './math.js';

export function createWorld(overrides = {}, materialOverrides = {}) {
  const params = makeParams(overrides);
  return {
    params,
    mats: createMaterials(materialOverrides),
    tick: 0,
    frame: createFrame(params, params.Omega),
    voxels: createVoxelPool(params.vcap),
    faces: createFacePool(params.fcap, params.vcap),
    particles: createParticlePool(params.particleCap),
    clusters: [],
    events: [],
    extList: [],
    Eheat: 0,
    escaped: { P: new Float64Array(3), L: new Float64Array(3), K: 0, M: 0 },
  };
}

const _p = new Float64Array(3);

// inputs, applied in the given order:
//   { cluster, F?: [3] (frame), at?: [3] (frame point), T?: [3] (frame torque) }   cluster-level
//   { voxel, F: [3] (frame) }  force on one voxel: loads the structure through its faces
function applyInputs(world, inputs) {
  const V = world.voxels;
  for (const inp of inputs) {
    if (inp.voxel !== undefined) {
      const v = inp.voxel;
      if (!V.alive[v]) continue;
      const c = world.clusters[V.cluster[v]];
      if (!c || !c.alive || !inp.F) continue;
      voxelPos(_p, c, V, v);
      applyForce(c, inp.F, _p);
      const j = 3 * v;
      V.fext[j] += inp.F[0];
      V.fext[j + 1] += inp.F[1];
      V.fext[j + 2] += inp.F[2];
      if (!V.extMark[v]) {
        V.extMark[v] = 1;
        world.extList.push(v);
      }
      c.stressActive = true;
      continue;
    }
    const c = world.clusters[inp.cluster];
    if (!c || !c.alive) continue;
    if (inp.F) applyForce(c, inp.F, inp.at || null);
    if (inp.T) {
      c.T[0] += inp.T[0];
      c.T[1] += inp.T[1];
      c.T[2] += inp.T[2];
    }
  }
}

function clearVoxelForces(world) {
  const V = world.voxels,
    list = world.extList;
  for (let i = 0; i < list.length; i++) {
    const v = list[i],
      j = 3 * v;
    V.fext[j] = 0;
    V.fext[j + 1] = 0;
    V.fext[j + 2] = 0;
    V.extMark[v] = 0;
  }
  list.length = 0;
}

export function emit(world, type, data = {}) {
  world.events.push({ tick: world.tick, type, ...data });
}

// §A.9 step 7 and 9: stress on scheduled clusters → rate-limited static→dynamic transitions → split.
function stressStage(world) {
  const P = world.params,
    F = world.faces,
    tick = world.tick;
  if (!F.count) return;
  const a2 = P.alphaActive * P.alphaActive,
    cands = [];
  for (const c of world.clusters) {
    if (!c.alive || c.voxels.length < 2) continue;
    const due = (tick + c.id) % P.stressEvery === 0;
    if (!c.stressActive && !due && v3.len2(c.alpha) <= a2) continue;
    const dt = c.lastStress < 0 ? P.dt : (tick - c.lastStress) * P.dt;
    c.lastStress = tick;
    c.stressActive = false;
    const res = evaluateStress(world, c, { dt });
    for (const x of res.cands) cands.push(x);
  }
  if (!cands.length) return;
  const picked = rankCandidates(cands, P.Nbreak);
  const affected = [];
  for (const x of picked) {
    setState(world, x.face, x.to);
    if (!affected.includes(x.cluster)) affected.push(x.cluster);
  }
  affected.sort((a, b) => a - b);
  emit(world, 'fracture', { faces: picked.length, worst: picked[0].r, reason: picked[0].reason });
  for (const id of affected) {
    const c = world.clusters[id];
    if (c && c.alive) {
      c.stressActive = true;
      splitCluster(world, c);
    }
  }
}

export function step(world, inputs = null) {
  for (const c of world.clusters) if (c.alive && c.massDirty) updateMassProps(world, c);
  if (maybeRebase(world)) emit(world, 'rebase', { Om: [...world.frame.Om] });
  clearForces(world);
  clearVoxelForces(world);
  const grav = world.params.gravity !== false;
  if (grav) directGravity(world);
  if (inputs) applyInputs(world, inputs);
  stepParticles(world, grav ? accelAt : null);
  integrateClusters(world);
  stressStage(world);
  advanceFrame(world.frame);
  world.tick++;
}
