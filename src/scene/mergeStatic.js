import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Fewer draw calls: meshes that never move and share a material are joined
 * into one mesh, placed where they were. Each joined mesh is one draw (two
 * with its shadow) instead of one per piece.
 *
 * Only plain meshes are joined: opaque, one material, no children, no
 * skinning or morphing, visible, and not mirrored (a mirrored piece would
 * turn inside out once baked). Anything in `keep`, or under something in
 * `keep`, is left alone: pieces that move, hide or are looked up later.
 *
 * deep: false joins only `root`'s own children (for a group whose
 * sub-groups are shown and hidden on their own); true joins down the whole
 * tree, so `root` must be the only thing that is ever hidden or moved.
 *
 * Returns how many meshes were joined into how many.
 */
export function mergeStatic(root, { keep = [], deep = false } = {}) {
  const kept = new Set(keep.filter(Boolean));
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();

  const isKept = (o) => {
    for (let p = o; p && p !== root; p = p.parent) if (kept.has(p)) return true;
    return false;
  };

  const groups = new Map();
  const visit = (o) => {
    for (const c of o.children) {
      if (kept.has(c)) continue;
      if (deep) visit(c);
      if (!joinable(c) || (deep && isKept(c))) continue;
      const key = keyFor(c);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(c);
    }
  };
  visit(root);

  let joined = 0;
  let into = 0;
  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    const m = new THREE.Matrix4();
    const geos = meshes.map((mesh) => {
      m.multiplyMatrices(toRoot, mesh.matrixWorld);
      return mesh.geometry.clone().applyMatrix4(m);
    });
    const geometry = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!geometry) continue;
    const first = meshes[0];
    const merged = new THREE.Mesh(geometry, first.material);
    merged.name = `joined:${first.material.name || first.name || 'mesh'}`;
    merged.castShadow = first.castShadow;
    merged.receiveShadow = first.receiveShadow;
    merged.renderOrder = first.renderOrder;
    for (const mesh of meshes) mesh.removeFromParent();
    root.add(merged);
    joined += meshes.length;
    into++;
  }
  return { joined, into };
}

function joinable(o) {
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh) return false;
  if (!o.visible || o.children.length > 0 || !o.geometry || !o.material) return false;
  if (Array.isArray(o.material) || o.material.transparent) return false;
  if (Object.keys(o.geometry.morphAttributes).length > 0) return false;
  if (o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return false;
  return o.matrixWorld.determinant() > 0;
}

function keyFor(o) {
  const g = o.geometry;
  const attrs = Object.keys(g.attributes)
    .sort()
    .map((n) => {
      const a = g.attributes[n];
      return `${n}:${a.itemSize}:${a.normalized}:${a.array.constructor.name}`;
    })
    .join(',');
  return [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, g.index ? 'i' : 'n', attrs].join('|');
}
