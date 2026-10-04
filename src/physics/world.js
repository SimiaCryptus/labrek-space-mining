// World state and step pipeline (physics.md §A.9), stages implemented so far:
//   mass props → re-base Ω → forces (gravity, inputs) → particles → clusters → advance frame.
// The frame is advanced at the *end* of the step so that q_f always matches the coordinates
// the state is expressed in while forces are being computed (inputs may use toFrame exactly).
// Pending stages: contacts, stress, faces, topology, thermal (see tests/sim.test.js todos).
import { makeParams } from './params.js';
import { createMaterials } from './materials.js';
import { createVoxelPool } from './voxels.js';
import { createFrame, advanceFrame, maybeRebase } from './frame.js';
import { updateMassProps } from './clusters.js';
import { clearForces, integrateClusters, applyForce } from './rigid.js';
import { createParticlePool, stepParticles } from './particles.js';
import { directGravity, accelAt } from './gravity/direct.js';

// Minimal face pool until faces.js lands (hash.js reads hi/alive/state/dmg).
function faceStub() {
  return { hi: 0, alive: new Uint8Array(0), state: new Uint8Array(0), dmg: new Float32Array(0) };
}

export function createWorld(overrides = {}, materialOverrides = {}) {
  const params = makeParams(overrides);
  return {
    params, mats: createMaterials(materialOverrides), tick: 0,
    frame: createFrame(params, params.Omega),
    voxels: createVoxelPool(params.vcap),
    faces: faceStub(),
    particles: createParticlePool(params.particleCap),
    clusters: [], events: [],
    escaped: { P: new Float64Array(3), L: new Float64Array(3), K: 0, M: 0 },
  };
}

// inputs: [{ cluster, F?: [3] (frame), at?: [3] (frame point), T?: [3] (frame torque) }],
// applied in the given order.
function applyInputs(world, inputs) {
  for (const inp of inputs) {
    const c = world.clusters[inp.cluster]; if (!c || !c.alive) continue;
    if (inp.F) applyForce(c, inp.F, inp.at || null);
    if (inp.T) { c.T[0] += inp.T[0]; c.T[1] += inp.T[1]; c.T[2] += inp.T[2]; }
  }
}

export function emit(world, type, data = {}) { world.events.push({ tick: world.tick, type, ...data }); }

export function step(world, inputs = null) {
  for (const c of world.clusters) if (c.alive && c.massDirty) updateMassProps(world, c);
  if (maybeRebase(world)) emit(world, 'rebase', { Om: [...world.frame.Om] });
  clearForces(world);
  const grav = world.params.gravity !== false;
  if (grav) directGravity(world);
  if (inputs) applyInputs(world, inputs);
  stepParticles(world, grav ? accelAt : null);
  integrateClusters(world);
  advanceFrame(world.frame);
  world.tick++;
}