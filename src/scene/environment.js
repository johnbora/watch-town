import * as THREE from 'three';

/**
 * What shiny things reflect: the theme's own night sky, its moon, and the
 * pearlescent studio strips, tinted by the sky and turned down.
 *
 * Every theme used to reflect the same white strips, which is why glossy
 * surfaces read milky and alike from Halloween to Sakura. Now the reflection
 * carries the sky's gradient and aura colours and a bright moon, the way
 * xhonibora.com lights its scenes from their own sky. Rebuilt (one PMREM
 * pass) when the theme or the time of night changes.
 */

// The pearlescent signature: crisp strips that catch on glass and acetate.
// Colour, then how strongly it follows the sky's aura (0 none, 1 fully).
const STRIPS = [
  { pos: [0, 12, 8], rot: [Math.PI / 2.6, 0, -0.18], size: [34, 2.6], color: 0xffffff, intensity: 3.1, tint: 'moon' },
  { pos: [-8, 10, 11], rot: [Math.PI / 2.8, 0.25, 0.22], size: [22, 1.5], color: 0xf6f2ff, intensity: 2.6, tint: 'moon' },
  { pos: [0, 15, -6], rot: [Math.PI / 2.2, 0, 0], size: [26, 12], color: 0xdbe6ff, intensity: 1.4, tint: 'top' },
  { pos: [-15, 5, 10], rot: [0, Math.PI / 3, 0], size: [18, 6], color: 0xffdeb0, intensity: 1.65, tint: 'auraA' },
  { pos: [15, 6, 8], rot: [0, -Math.PI / 3, 0], size: [16, 7], color: 0xf0bdd6, intensity: 1.4, tint: 'auraB' },
  { pos: [-10, 9, -14], rot: [0.3, 0.5, 0], size: [18, 8], color: 0x9debe2, intensity: 1.35, tint: 'auraA' },
  { pos: [12, 10, -12], rot: [0.35, -0.5, 0], size: [16, 8], color: 0xcabcf8, intensity: 1.3, tint: 'auraB' },
  { pos: [0, -10, 4], rot: [-Math.PI / 2, 0, 0], size: [24, 14], color: 0x241f30, intensity: 0.65, tint: null },
];

const SKY_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uAuraA;
  uniform vec3 uAuraB;
  uniform vec3 uGround;
  uniform float uLift;
  varying vec3 vDir;
  void main() {
    float h = vDir.y;
    vec3 sky = h > 0.0
      ? mix(mix(uHorizon, uMid, smoothstep(0.0, 0.32, h)), uTop, smoothstep(0.32, 0.9, h))
      : mix(uHorizon, uGround, smoothstep(0.0, 0.35, -h));
    // The aurora band low on the sky, as the sky dome draws it.
    float band = exp(-pow((h - 0.16) / 0.11, 2.0));
    sky += mix(uAuraA, uAuraB, 0.5 + 0.5 * vDir.x) * band * 0.35;
    gl_FragColor = vec4(sky * uLift, 1.0);
  }`;

export function createThemeEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileCubemapShader();

  const envScene = new THREE.Scene();
  const skyUniforms = {
    uTop: { value: new THREE.Color() },
    uMid: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uAuraA: { value: new THREE.Color() },
    uAuraB: { value: new THREE.Color() },
    uGround: { value: new THREE.Color(0x07080c) },
    uLift: { value: 1.0 },
  };
  envScene.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(60, 48, 24),
      new THREE.ShaderMaterial({
        uniforms: skyUniforms,
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
        side: THREE.BackSide,
        depthWrite: false,
      })
    )
  );

  const moonMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(2.6, 24, 12), moonMat);
  envScene.add(moon);

  const strips = STRIPS.map((p) => {
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.size[0], p.size[1]), mat);
    mesh.position.set(...p.pos);
    mesh.rotation.set(...p.rot);
    envScene.add(mesh);
    return { ...p, mat, base: new THREE.Color(p.color) };
  });

  let target = null;
  const tint = new THREE.Color();

  /**
   * sky: { top, mid, horizon, auraA, auraB, moon } THREE.Colors (linear);
   * moonDir: unit Vector3 toward the moon; strips: 0–1, how much of the
   * studio strips to keep (the pearlescent theme keeps the most).
   */
  function update({ sky, moonDir, strips: stripGain = 0.5 }) {
    skyUniforms.uTop.value.copy(sky.top);
    skyUniforms.uMid.value.copy(sky.mid);
    skyUniforms.uHorizon.value.copy(sky.horizon);
    skyUniforms.uAuraA.value.copy(sky.auraA);
    skyUniforms.uAuraB.value.copy(sky.auraB);
    moon.position.copy(moonDir).multiplyScalar(48);
    moonMat.color.copy(sky.moon).multiplyScalar(7);

    for (const s of strips) {
      s.mat.color.copy(s.base);
      if (s.tint) {
        const source = s.tint === 'moon' ? sky.moon : s.tint === 'top' ? sky.top : sky[s.tint];
        // Keep the strip's brightness, borrow the sky's hue.
        tint.copy(source);
        const lum = Math.max(1e-4, tint.r * 0.2126 + tint.g * 0.7152 + tint.b * 0.0722);
        tint.multiplyScalar(0.7 / lum);
        tint.setRGB(Math.min(tint.r, 1.5), Math.min(tint.g, 1.5), Math.min(tint.b, 1.5));
        s.mat.color.lerp(tint, s.tint === 'moon' ? 0.35 : 0.55);
      }
      s.mat.color.multiplyScalar(s.intensity * stripGain);
    }

    const next = pmrem.fromScene(envScene, 0.032);
    target?.dispose();
    target = next;
    return target.texture;
  }

  function dispose() {
    target?.dispose();
    pmrem.dispose();
  }

  return { update, dispose };
}
