// Scene builders for tests (physics.md §B.5): worlds built directly from voxel lists.
import { createCluster, addVoxel, updateMassProps } from '../../clusters.js';
import { frameVel } from '../../frame.js';
import { MAT } from '../../materials.js';

export function box(world, nx, ny, nz, mat = MAT.SIL, X = [0, 0, 0]) {
  const c = createCluster(world);
  for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) addVoxel(world, c, x, y, z, mat);
  updateMassProps(world, c);
  c.X[0] = X[0]; c.X[1] = X[1]; c.X[2] = X[2];
  return c;
}

// Set c.U from a desired inertial velocity W (frame axes).
export function setInertialVelocity(world, c, W) { frameVel(c.U, world.frame, c.X, W); return c; }