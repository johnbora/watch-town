import * as THREE from 'three';
import { seeded } from './street.js';

// Where the blossom puffs sit on the tree: x, y, z, radius.
export const PUFFS = [
  [0.0, 3.6, 0.0, 0.95],
  [0.95, 3.45, 0.22, 0.82],
  [-0.85, 3.3, -0.12, 0.78],
  [0.45, 4.1, -0.18, 0.72],
  [-0.3, 3.95, 0.28, 0.68],
  [1.35, 3.1, 0.1, 0.58],
];

/**
 * A blossom tree whose crown is many small matte clumps in one mesh, lit as
 * one soft shape: each clump's normals lean out of its puff, so light falls
 * across the whole puff instead of across every little ball.
 */
export function buildCrown(parent) {
  const tree = new THREE.Group();
  tree.position.set(-4.2, 0, -2.2);
  const bark = new THREE.MeshStandardMaterial({ color: 0x2b1d24, roughness: 0.86 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 2.8, 10), bark);
  trunk.position.y = 1.4;
  tree.add(trunk);

  // Each puff: a deep-pink core with small clumps over it. Lower clumps are
  // darker, as if shaded by the ones above.
  const rand = seeded(7);
  const clumps = [];
  for (const [px, py, pz, r] of PUFFS) {
    const center = new THREE.Vector3(px, py, pz);
    clumps.push({ x: px, y: py, z: pz, s: r * 0.86, shade: 0.6, deep: 1, center });
    const n = Math.round(56 * r);
    for (let i = 0; i < n; i++) {
      const u = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 0.8, rand() * 2 - 1).normalize();
      const reach = r * (0.7 + rand() * 0.28);
      clumps.push({
        x: px + u.x * reach * 1.15,
        y: py + u.y * reach * 0.78,
        z: pz + u.z * reach * 0.95,
        s: r * (0.15 + rand() * 0.13),
        shade: 0.7 + 0.3 * THREE.MathUtils.smoothstep(u.y, -0.7, 0.8),
        deep: rand(),
        center,
      });
    }
  }

  // Matte, like petals; the colour lives on each clump (vertex colours).
  const blossom = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.92, metalness: 0 });
  const geometry = crownGeometry(clumps, new THREE.IcosahedronGeometry(1, 1), new THREE.Color(0xffd4e4), new THREE.Color(0xf59ec0));
  tree.add(new THREE.Mesh(geometry, blossom));

  // Under and in front of the crown, not inside it: it lights the blossom
  // from below and the street, instead of burning a hot spot into it.
  const light = new THREE.PointLight(0xffb5ce, 2.8, 8, 2);
  light.position.set(0.5, 2.3, 1.6);
  tree.add(light);

  parent.add(tree);
  return { object: tree, light };
}

/** One geometry for the whole crown: a copy of `unit` per clump, placed, coloured and with bent normals. */
export function crownGeometry(clumps, unit, light, deep) {
  const src = unit.attributes.position;
  const n = src.count;
  const pos = new Float32Array(clumps.length * n * 3);
  const nor = new Float32Array(clumps.length * n * 3);
  const col = new Float32Array(clumps.length * n * 3);
  const v = new THREE.Vector3();
  const out = new THREE.Vector3();
  const c = new THREE.Color();
  clumps.forEach((k, j) => {
    c.copy(light).lerp(deep, k.deep).multiplyScalar(k.shade);
    for (let i = 0; i < n; i++) {
      const o = (j * n + i) * 3;
      v.fromBufferAttribute(src, i);
      pos[o] = k.x + v.x * k.s * 1.08;
      pos[o + 1] = k.y + v.y * k.s * 0.86;
      pos[o + 2] = k.z + v.z * k.s;
      // The clump's own normal, bent 65% toward "out of the puff".
      out.set(pos[o], pos[o + 1], pos[o + 2]).sub(k.center).normalize();
      v.normalize().lerp(out, 0.65).normalize();
      v.toArray(nor, o);
      c.toArray(col, o);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}
