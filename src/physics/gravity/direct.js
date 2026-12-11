// Direct (monopole) gravity sources (physics.md §A.7.3.1). Placeholder for grid sources until
// gravity/pmGrid.js lands. Outside rc: point mass. Inside rc: uniform-sphere interior, so the
// pair potential is C¹ and forces/energies stay mutually consistent for the ledger.
// Pair forces are exactly antisymmetric → total momentum is conserved to roundoff.

function pairK(GMm, r2, rc) {
  if (r2 >= rc * rc) {
    const r = Math.sqrt(r2);
    return GMm / (r2 * r);
  }
  return GMm / (rc * rc * rc);
}

function pairPhi(GMm, r2, rc) {
  if (r2 >= rc * rc) return -GMm / Math.sqrt(r2);
  return (-GMm * (3 * rc * rc - r2)) / (2 * rc * rc * rc);
}

const live = (c) => c.alive && c.M > 0;

// Accumulate mutual cluster–cluster forces into c.F (frame coordinates). Monopoles exert no torque.
export function directGravity(world) {
  const G = world.params.Geff,
    cs = world.clusters,
    n = cs.length;
  for (let i = 0; i < n; i++) {
    const a = cs[i];
    if (!live(a)) continue;
    for (let j = i + 1; j < n; j++) {
      const b = cs[j];
      if (!live(b)) continue;
      const dx = b.X[0] - a.X[0],
        dy = b.X[1] - a.X[1],
        dz = b.X[2] - a.X[2];
      const k = pairK(G * a.M * b.M, dx * dx + dy * dy + dz * dz, a.rad > b.rad ? a.rad : b.rad);
      a.F[0] += k * dx;
      a.F[1] += k * dy;
      a.F[2] += k * dz;
      b.F[0] -= k * dx;
      b.F[1] -= k * dy;
      b.F[2] -= k * dz;
    }
  }
}

// Gravitational acceleration at frame point x from all clusters except `skip`.
export function accelAt(world, x, out, skip = -1) {
  out[0] = 0;
  out[1] = 0;
  out[2] = 0;
  const G = world.params.Geff;
  for (const c of world.clusters) {
    if (!live(c) || c.id === skip) continue;
    const dx = c.X[0] - x[0],
      dy = c.X[1] - x[1],
      dz = c.X[2] - x[2];
    const k = pairK(G * c.M, dx * dx + dy * dy + dz * dz, c.rad);
    out[0] += k * dx;
    out[1] += k * dy;
    out[2] += k * dz;
  }
  return out;
}

// Potential per unit mass at x.
export function potentialAt(world, x, skip = -1) {
  const G = world.params.Geff;
  let phi = 0;
  for (const c of world.clusters) {
    if (!live(c) || c.id === skip) continue;
    const dx = c.X[0] - x[0],
      dy = c.X[1] - x[1],
      dz = c.X[2] - x[2];
    phi += pairPhi(G * c.M, dx * dx + dy * dy + dz * dz, c.rad);
  }
  return phi;
}

// Mutual (cluster–cluster) potential energy; self-energies are constant and excluded.
export function potentialEnergy(world) {
  const G = world.params.Geff,
    cs = world.clusters,
    n = cs.length;
  let W = 0;
  for (let i = 0; i < n; i++) {
    const a = cs[i];
    if (!live(a)) continue;
    for (let j = i + 1; j < n; j++) {
      const b = cs[j];
      if (!live(b)) continue;
      const dx = b.X[0] - a.X[0],
        dy = b.X[1] - a.X[1],
        dz = b.X[2] - a.X[2];
      W += pairPhi(G * a.M * b.M, dx * dx + dy * dy + dz * dz, a.rad > b.rad ? a.rad : b.rad);
    }
  }
  return W;
}
