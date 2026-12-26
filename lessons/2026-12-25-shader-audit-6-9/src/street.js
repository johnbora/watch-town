import * as THREE from 'three';

/** Small seeded random numbers, so the street looks the same on every run. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A night street built the way Watch Town's is: many small meshes that never
 * move, each its own draw call, sharing a handful of materials.
 */
export function buildStreet(scene) {
  const group = new THREE.Group();
  group.name = 'Street';
  const rand = seeded(3);

  const walls = [0x3b3352, 0x4a3b4f, 0x2f3a4f].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })
  );
  // Pearly trim: clearcoat, sheen and iridescence are the costly layers.
  const trim = new THREE.MeshPhysicalMaterial({
    color: 0xe9e1f2,
    roughness: 0.35,
    clearcoat: 1,
    clearcoatRoughness: 0.2,
    sheen: 1,
    sheenColor: 0xc9b8ff,
    iridescence: 0.6,
  });
  const glass = new THREE.MeshBasicMaterial({ color: 0xffc77a });
  const dark = new THREE.MeshStandardMaterial({ color: 0x15121c, roughness: 0.6 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x1b1a22, metalness: 0.8, roughness: 0.4 });
  const globe = new THREE.MeshPhysicalMaterial({
    color: 0xfff2dc,
    emissive: 0xffb866,
    emissiveIntensity: 1.6,
    roughness: 0.2,
    clearcoat: 1,
    iridescence: 1,
  });
  const far = new THREE.MeshStandardMaterial({ color: 0x241f36, roughness: 0.9 });

  const box = (w, h, d, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // Road and pavement slabs.
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 60),
    new THREE.MeshStandardMaterial({ color: 0x17151f, roughness: 0.75 })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.z = 10;
  group.add(road);
  for (let i = 0; i < 24; i++) box(1.6, 0.12, 2.4, dark, -19 + i * 1.65, 0.06, -2.6, group);

  // A row of buildings: body, cornice, sill line, door and nine windows each.
  for (let i = 0; i < 11; i++) {
    const b = new THREE.Group();
    const w = 3 + rand() * 0.5;
    const h = 6 + rand() * 4;
    b.position.set(-18 + i * 3.6, 0, -6);
    box(w, h, 3, walls[i % 3], 0, h / 2, 0, b);
    box(w + 0.3, 0.35, 3.3, trim, 0, h + 0.17, 0, b);
    box(w + 0.1, 0.12, 0.2, trim, 0, 2.4, 1.55, b);
    box(0.9, 1.9, 0.1, dark, 0, 0.95, 1.52, b);
    for (let f = 0; f < 3; f++) {
      for (let k = -1; k <= 1; k++) box(0.55, 0.8, 0.08, glass, k * 0.95, 3.4 + f * 1.5, 1.52, b);
    }
    group.add(b);
  }

  // Lamp posts along the kerb: base, pole, glass globe.
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Group();
    p.position.set(-15 + i * 4.3, 0, -1.2);
    box(0.36, 0.3, 0.36, iron, 0, 0.15, 0, p);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.6, 10), iron);
    pole.position.y = 2;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 14), globe);
    head.position.y = 3.95;
    p.add(pole, head);
    group.add(p);
  }

  // Far towers, for the haze to swallow.
  for (let i = 0; i < 14; i++) {
    const h = 12 + rand() * 14;
    box(6 + rand() * 5, h, 6, far, -60 + i * 9 + rand() * 3, h / 2, -55 - rand() * 15, group);
  }

  scene.add(group);
  return { group };
}
