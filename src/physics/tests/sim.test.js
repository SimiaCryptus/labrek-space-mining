// Integration scenarios for the full step pipeline (§A.9, §B.7).
// Implemented: math, rng, hash, params, materials, voxels, frame, clusters, rigid, particles,
// gravity/direct (monopole placeholder), gravity/fft, ledger, faces, stress, topology, world.
// Covered elsewhere: conservation of split/merge (topology.test.js), Big Rocket and the CMP block
// (structure.test.js), column/parallel/STICK stress (stress.test.js), two-body orbit and
// determinism (world.test.js).
// Pending: gravity/pmGrid.js, contacts.js (+ SLIP→STICK merge timers), thermal.js.
// Convert each todo to a real test as the modules land (§B.8).
import test from 'node:test';

test.todo('gravity: uniform sphere outside field within 1% of GM/r² (≥ 2 cells from surface)');
test.todo('gravity: zero net self-force of a deposit (1e-10 relative)');
test.todo('gravity: body-attached sampling rotates exactly under 90° source rotation');
test.todo('gravity: contact-binary field points toward the lobes');
test.todo(
  'contacts: block on plate is static for tanθ < μ_s and slides with a = g(sinθ − μ_d cosθ)'
);
test.todo('contacts: slow SLIP contact re-sticks and merges after t_stick');
test.todo('conservation: inelastic collision closes the energy ledger with booked heat');
test.todo(
  'structure: rubble pile at 0.9× breakup spin stays intact; at 1.1× it sheds from the equator'
);
test.todo('structure: settling pass produces zero failures on the first real step');
