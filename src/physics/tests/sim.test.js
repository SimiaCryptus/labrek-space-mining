// Integration scenarios for the full step pipeline (§A.9, §B.7).
// Implemented: math, rng, hash, params, materials, voxels, frame, clusters, rigid, particles,
// gravity/direct (monopole placeholder), ledger (K/W/P/L), world. See frame/clusters/rigid/world
// tests (two-body orbit conservation and determinism now live in world.test.js).
// Pending: faces.js, topology.js, contacts.js, stress.js, gravity/fft+pmGrid, thermal.js. Convert
// each todo to a real test against createWorld/step/measure/hashState as the modules land (§B.8).
import test from 'node:test';

test.todo('conservation: split conserves P and L exactly (1e-12)');
test.todo('conservation: merge conserves P and L exactly; lost KE booked as heat');
test.todo('gravity: uniform sphere outside field within 1% of GM/r² (≥ 2 cells from surface)');
test.todo('gravity: zero net self-force of a deposit (1e-10 relative)');
test.todo('gravity: body-attached sampling rotates exactly under 90° source rotation');
test.todo('structure: Big Rocket 50 kN tears a regolith mount within 1 s');
test.todo('structure: same engine on a CMP block holds for 60 s');