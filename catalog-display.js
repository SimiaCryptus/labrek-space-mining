/**
 * games/labrek-space-mining/catalog-display.js
 * Custom 3D catalog backdrop for Labrek Space Mining:
 * Self-gravitating tumbling 3D voxel asteroid clusters with glowing cyan
 * thruster plumes and orbiting regolith dust.
 */

export function createCatalogDisplay({ THREE, group, accentColor }) {
  const voxelGeo = new THREE.BoxGeometry(0.42, 0.42, 0.42);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x5c677d,
    roughness: 0.85,
    metalness: 0.2,
  });
  const iceMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xb8c4d8,
    metalness: 0.8,
    roughness: 0.25,
  });

  function buildAsteroid(seed, count) {
    const ast = new THREE.Group();
    for (let i = 0; i < count; i++) {
      const a1 = ((i * 2.399 + seed) % (Math.PI * 2));
      const a2 = ((i * 1.17 + seed) % Math.PI) - Math.PI / 2;
      const r = 0.25 + ((i * 0.37) % 0.95);
      const mat = i % 5 === 0 ? iceMat : i % 3 === 0 ? metalMat : rockMat;
      const v = new THREE.Mesh(voxelGeo, mat);
      v.position.set(
        Math.cos(a1) * Math.cos(a2) * r,
        Math.sin(a2) * r,
        Math.sin(a1) * Math.cos(a2) * r
      );
      ast.add(v);
    }
    return ast;
  }

  const asteroids = [
    { pos: [-6.6, 3.8, -5.6], rx: 0.32, ry: 0.45, count: 14, seed: 1 },
    { pos: [6.4, 3.4, -5.8], rx: -0.28, ry: 0.38, count: 16, seed: 4 },
    { pos: [0.4, 5.4, -7.2], rx: 0.22, ry: -0.5, count: 12, seed: 9 },
  ].map((cfg) => {
    const ast = buildAsteroid(cfg.seed, cfg.count);
    ast.position.set(...cfg.pos);
    ast.userData = { ...cfg, baseY: cfg.pos[1] };

    // Add a glowing ion thruster plume cone on the first two asteroids
    if (cfg.seed < 5) {
      const plume = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 1.4, 10),
        new THREE.MeshBasicMaterial({
          color: accentColor,
          transparent: true,
          opacity: 0.65,
        })
      );
      plume.rotation.z = Math.PI / 2;
      plume.position.set(1.5, 0, 0);
      ast.add(plume);
      ast.userData.plume = plume;
    }

    group.add(ast);
    return ast;
  });

  // Orbiting regolith dust ring
  const dustCount = 110;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const a = (i / dustCount) * Math.PI * 2;
    const rad = 5.5 + (i % 7) * 0.9;
    dustPos[i * 3] = Math.cos(a) * rad;
    dustPos[i * 3 + 1] = 3.2 + (Math.random() - 0.5) * 3.8;
    dustPos[i * 3 + 2] = -6.0 + Math.sin(a) * 2.5;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({ color: accentColor, size: 0.13, transparent: true, opacity: 0.65 })
  );
  group.add(dust);

  return {
    update(dt, t) {
      for (const ast of asteroids) {
        ast.rotation.x += ast.userData.rx * dt;
        ast.rotation.y += ast.userData.ry * dt;
        ast.position.y = ast.userData.baseY + Math.sin(t * 0.8 + ast.userData.seed) * 0.3;
        if (ast.userData.plume) {
          ast.userData.plume.scale.y = 0.85 + Math.sin(t * 16 + ast.userData.seed) * 0.25;
        }
      }
      dust.rotation.y = t * 0.12;
    },
  };
}
