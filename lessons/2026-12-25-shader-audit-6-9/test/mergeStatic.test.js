import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mergeStatic } from '../src/mergeStatic.js';

const box = (mat, x) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
  m.position.x = x;
  return m;
};

test('joins meshes that share a material, where they stood', () => {
  const root = new THREE.Group();
  root.position.set(5, 0, 0);
  const stone = new THREE.MeshStandardMaterial();
  const brass = new THREE.MeshStandardMaterial();
  const lamp = new THREE.Group();
  lamp.position.y = 2;
  lamp.add(box(stone, 0), box(brass, 1));
  root.add(box(stone, 3), box(stone, 6), lamp);

  const { joined, into } = mergeStatic(root, { deep: true });
  assert.deepEqual({ joined, into }, { joined: 3, into: 1 });
  const merged = root.children.find((c) => c.name.startsWith('joined:'));
  assert.equal(merged.material, stone);
  merged.geometry.computeBoundingBox();
  const { min, max } = merged.geometry.boundingBox;
  // Pieces at x 0..6 (root's own offset is not baked in), the lamp's one raised by 2.
  assert.deepEqual([min.x, max.x, min.y, max.y], [-0.5, 6.5, -0.5, 2.5]);
  // The brass piece had no partner and stays as it was.
  assert.equal(lamp.children.length, 1);
});

test('leaves kept, transparent and mirrored pieces alone', () => {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial();
  const glass = new THREE.MeshStandardMaterial({ transparent: true });
  const door = box(mat, 0);
  const mirrored = box(mat, 2);
  mirrored.scale.x = -1;
  root.add(door, box(mat, 4), box(mat, 6), mirrored, box(glass, 8), box(glass, 9));
  const { joined, into } = mergeStatic(root, { keep: [door] });
  assert.deepEqual({ joined, into }, { joined: 2, into: 1 });
  assert.ok(root.children.includes(door) && root.children.includes(mirrored));
  assert.equal(root.children.filter((c) => c.material === glass).length, 2);
});

test('shallow mode does not reach into sub-groups', () => {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial();
  const theme = new THREE.Group();
  theme.add(box(mat, 0), box(mat, 1));
  root.add(theme, box(mat, 2), box(mat, 3));
  mergeStatic(root);
  assert.equal(theme.children.length, 2);
  assert.equal(root.children.length, 2);
});
