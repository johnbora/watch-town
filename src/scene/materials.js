import * as THREE from 'three';

export const PEARL_PALETTE = {
  bg: 0x0b0e17,
  obsidian: 0x161c2b,
  obsidianPlum: 0x1c1a2c,
  obsidianTeal: 0x13202a,
  obsidianSlate: 0x1c2334,
  nacre: 0xeee8f6,
  nacreWarm: 0xf4ece0,
  champagne: 0xe6cf9d,
  rosePearl: 0xe3b9cc,
  aquaPearl: 0xa6ded8,
  lavenderPearl: 0xc5bbf0,
  lampWarm: 0xffe0b2,
};

const trackedPearlMaterials = [];
let sheenMultiplier = 1.0;

/**
 * Generates a procedural HDR-like Nocturnal Pearlescent + Studio-Strip environment
 * baked through PMREMGenerator.
 *
 * Includes razor-sharp white/pearl overhead softbox light strips specifically inspired
 * by the glossy acetate-over-matte-print reference photo so transparent glass overlays
 * and wet pavements catch crisp editorial reflection streaks!
 */
export function buildPearlescentEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x090d18);

  const panels = [
    // Crisp white editorial studio-strip reflector (creates the signature glass/acetate reflection band!)
    { pos: [0, 12, 8], rot: [Math.PI / 2.6, 0, -0.18], size: [34, 2.6], color: 0xffffff, intensity: 3.1 },
    { pos: [-8, 10, 11], rot: [Math.PI / 2.8, 0.25, 0.22], size: [22, 1.5], color: 0xf6f2ff, intensity: 2.6 },
    // Soft opalescent pearlescent overhead canopy
    { pos: [0, 15, -6], rot: [Math.PI / 2.2, 0, 0], size: [26, 12], color: 0xdbe6ff, intensity: 1.4 },
    // Warm champagne glow strip on left-front
    { pos: [-15, 5, 10], rot: [0, Math.PI / 3, 0], size: [18, 6], color: 0xffdeb0, intensity: 1.65 },
    // Rose-pearl atmospheric bounce on right-front
    { pos: [15, 6, 8], rot: [0, -Math.PI / 3, 0], size: [16, 7], color: 0xf0bdd6, intensity: 1.4 },
    // Aquamarine moonlit rim on back-left
    { pos: [-10, 9, -14], rot: [0.3, 0.5, 0], size: [18, 8], color: 0x9debe2, intensity: 1.35 },
    // Lavender-pearl shimmer on back-right
    { pos: [12, 10, -12], rot: [0.35, -0.5, 0], size: [16, 8], color: 0xcabcf8, intensity: 1.3 },
    // Dark specular floor bounce
    { pos: [0, -10, 4], rot: [-Math.PI / 2, 0, 0], size: [24, 14], color: 0x241f30, intensity: 0.65 },
  ];

  for (const p of panels) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(p.color).multiplyScalar(p.intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.size[0], p.size[1]), mat);
    mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
    mesh.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
    envScene.add(mesh);
  }

  const envRT = pmrem.fromScene(envScene, 0.032);
  pmrem.dispose();
  return envRT.texture;
}

function registerMaterial(mat, baseIridescence, baseClearcoat, baseEnv = 1.0) {
  trackedPearlMaterials.push({ mat, baseIridescence, baseClearcoat, baseEnv });
  applySheenToEntry(trackedPearlMaterials[trackedPearlMaterials.length - 1]);
  return mat;
}

function applySheenToEntry(entry) {
  const m = sheenMultiplier;
  entry.mat.iridescence = Math.min(1.0, entry.baseIridescence * m);
  entry.mat.clearcoat = Math.min(1.0, entry.baseClearcoat * Math.min(1.3, 0.35 + 0.65 * m));
  entry.mat.envMapIntensity = entry.baseEnv * (0.55 + 0.65 * m);
}

export function setPearlSheen(mult) {
  sheenMultiplier = Math.max(0, Math.min(2.0, Number(mult) || 0));
  for (let i = 0; i < trackedPearlMaterials.length; i++) {
    applySheenToEntry(trackedPearlMaterials[i]);
  }
}

export function obsidianPearlMat(color = PEARL_PALETTE.obsidian, extra = {}) {
  const baseIr = extra.iridescence ?? 0.65;
  const baseCc = extra.clearcoat ?? 0.48;
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.38,
    metalness: 0.14,
    iridescence: baseIr,
    iridescenceIOR: 1.38,
    iridescenceThicknessRange: [180, 480],
    clearcoat: baseCc,
    clearcoatRoughness: 0.24,
    sheen: 0.32,
    sheenRoughness: 0.46,
    sheenColor: new THREE.Color(0xcbc4e8),
    ...extra,
  });
  return registerMaterial(mat, baseIr, baseCc);
}

export function motherOfPearlMat(color = PEARL_PALETTE.nacre, extra = {}) {
  const baseIr = extra.iridescence ?? 0.92;
  const baseCc = extra.clearcoat ?? 0.9;
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.22,
    metalness: 0.06,
    iridescence: baseIr,
    iridescenceIOR: 1.44,
    iridescenceThicknessRange: [210, 560],
    clearcoat: baseCc,
    clearcoatRoughness: 0.14,
    sheen: 0.42,
    sheenRoughness: 0.3,
    sheenColor: new THREE.Color(0xf6d4e6),
    ...extra,
  });
  return registerMaterial(mat, baseIr, baseCc);
}

export function champagneBrassMat(color = PEARL_PALETTE.champagne, extra = {}) {
  const baseIr = extra.iridescence ?? 0.46;
  const baseCc = extra.clearcoat ?? 0.68;
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.25,
    metalness: 0.85,
    iridescence: baseIr,
    iridescenceIOR: 1.48,
    iridescenceThicknessRange: [160, 420],
    clearcoat: baseCc,
    clearcoatRoughness: 0.16,
    ...extra,
  });
  return registerMaterial(mat, baseIr, baseCc);
}

export function opalGlassMat(extra = {}) {
  const baseIr = extra.iridescence ?? 1.0;
  const baseCc = extra.clearcoat ?? 1.0;
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xdcd9ec,
    emissive: new THREE.Color(PEARL_PALETTE.lampWarm),
    emissiveIntensity: 0,
    roughness: 0.12,
    metalness: 0.04,
    iridescence: baseIr,
    iridescenceIOR: 1.46,
    iridescenceThicknessRange: [220, 620],
    clearcoat: baseCc,
    clearcoatRoughness: 0.06,
    toneMapped: false,
    ...extra,
  });
  return registerMaterial(mat, baseIr, baseCc);
}

/**
 * Signature Transparent Glossy Acetate / Glass Glaze material inspired by the
 * user's reference photo (clear glossy sheet hovering over matte dark printed paper/pavement).
 * Catches razor-sharp editorial light-strip specular reflections while letting the
 * matte textured surface beneath read clearly through!
 */
export function acetateGlazeMat(extra = {}) {
  const baseIr = extra.iridescence ?? 0.52;
  const baseCc = extra.clearcoat ?? 1.0;
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xf7f9ff,
    transparent: true,
    opacity: 0.2,
    roughness: 0.018,
    metalness: 0.08,
    clearcoat: baseCc,
    clearcoatRoughness: 0.012,
    reflectivity: 1.0,
    iridescence: baseIr,
    iridescenceIOR: 1.48,
    iridescenceThicknessRange: [200, 520],
    depthWrite: false,
    ...extra,
  });
  return registerMaterial(mat, baseIr, baseCc, 2.35);
}

/**
 * Procedural tactile matte cobblestone / fine-grained architectural paper-pavement texture
 * designed to sit directly beneath the razor-glossy transparent glass glaze layer.
 */
export function createStreetTextures() {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  // Deep matte tactile base
  cctx.fillStyle = '#181e2b';
  cctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#d4d4d4'; // high matte contrast under the glass glaze!
  rctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#555555';
  bctx.fillRect(0, 0, size, size);

  // Fine cobblestone / architectural print grid
  const rows = 20;
  const cols = 10;
  const rw = size / cols;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (rw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const seed = Math.sin(r * 41.3 + c * 17.7) * 43758.5453;
      const frac = seed - Math.floor(seed);

      const cv = 24 + Math.floor(frac * 18);
      cctx.fillStyle = `rgb(${cv}, ${cv + 5}, ${cv + 14})`;
      cctx.fillRect(c * rw + offset + 2, r * rh + 2, rw - 4, rh - 4);

      const bv = 110 + Math.floor(frac * 65);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(c * rw + offset + 2, r * rh + 2, rw - 4, rh - 4);

      // Alternating matte stone vs glossy damp film micro-variation
      const rv = 135 + Math.floor(frac * 85);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(c * rw + offset + 1.5, r * rh + 1.5, rw - 3, rh - 3);
    }
  }

  // Subtle paper/print halftone grain lines across the matte pavement
  cctx.strokeStyle = 'rgba(235, 240, 255, 0.045)';
  cctx.lineWidth = 1;
  for (let y = 0; y < size; y += 8) {
    cctx.beginPath();
    cctx.moveTo(0, y);
    cctx.lineTo(size, y);
    cctx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 6);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(14, 6);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(14, 6);

  return { map, roughnessMap, bumpMap };
}

/**
 * Creates a crisp acetate specular streak overlay texture (like a studio highlight
 * sweeping diagonally across a transparent sheet over matte paper/pavement).
 */
export function createAcetateSheenTexture() {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Razor-sharp diagonal glossy highlight streak + secondary soft reflection
  const g1 = ctx.createLinearGradient(0, 0, w, h * 0.85);
  g1.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  g1.addColorStop(0.32, 'rgba(255, 255, 255, 0.04)');
  g1.addColorStop(0.41, 'rgba(255, 255, 255, 0.34)');
  g1.addColorStop(0.44, 'rgba(245, 252, 255, 0.58)');
  g1.addColorStop(0.47, 'rgba(255, 255, 255, 0.16)');
  g1.addColorStop(0.55, 'rgba(255, 255, 255, 0.02)');
  g1.addColorStop(0.76, 'rgba(230, 245, 255, 0.14)');
  g1.addColorStop(0.8, 'rgba(255, 255, 255, 0.02)');
  g1.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  // Delicate crisp glass edge bevel glint
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(4, 6, 14, 0.72)');
  g.addColorStop(0.55, 'rgba(4, 6, 14, 0.3)');
  g.addColorStop(1.0, 'rgba(4, 6, 14, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// =========================================================================
// ANIME / GAME CEL-SHADED TOON PIPELINE (Fontaine, Stardew, Jaina Stormwind)
// =========================================================================
let cachedToonGradient = null;

export function getToonGradientMap() {
  if (cachedToonGradient) return cachedToonGradient;
  // Crisp 4-band painterly luminance ramp (shadow -> midtone -> lit -> bright rim)
  const data = new Uint8Array([
    88, 88, 88, 255,
    152, 152, 152, 255,
    214, 214, 214, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedToonGradient = tex;
  return tex;
}

export function celToonMat(color, extra = {}) {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonGradientMap(),
    ...extra,
  });
}

/**
 * Adds delicate hand-inked architectural contour lines to all major meshes in a group
 * so cel-shaded game worlds (Fontaine, Stardew, Stormwind) read like crisp vector/anime art.
 */
export function addAnimeInkEdges(root, { color = 0x1c2538, threshold = 28, opacity = 0.38 } = {}) {
  const lineMat = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const meshes = [];
  root.traverse((obj) => {
    if (obj.isMesh && obj.geometry && !obj.userData.skipInkEdge) {
      // Skip tiny/emissive/instanced/transparent water overlays
      if (obj.isInstancedMesh) return;
      if (obj.material && (obj.material.transparent || obj.material.toneMapped === false)) return;
      meshes.push(obj);
    }
  });
  for (const mesh of meshes) {
    const edges = new THREE.EdgesGeometry(mesh.geometry, threshold);
    const lines = new THREE.LineSegments(edges, lineMat);
    lines.userData.isInkEdge = true;
    lines.renderOrder = 2;
    mesh.add(lines);
  }
  return lineMat;
}

