import * as THREE from 'three';

const MOON_R = 6;

/** The sky dome, the moon and the night's colours. */
export function buildSky(scene) {
  // Linear colours (three converts hex from sRGB).
  const horizon = new THREE.Color(0x7a5a8e);
  const mid = new THREE.Color(0x2e2a5c);
  const top = new THREE.Color(0x0b0c22);
  const aura = new THREE.Color(0xc9b8ff);
  const moonColor = new THREE.Color(0xfbf7ff);
  const moonDir = new THREE.Vector3(-0.35, 0.53, -1).normalize();

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(300, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { uHorizon: { value: horizon }, uMid: { value: mid }, uTop: { value: top } },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uHorizon;
        uniform vec3 uMid;
        uniform vec3 uTop;
        varying vec3 vDir;
        void main() {
          float y = normalize(vDir).y;
          vec3 c = mix(uHorizon, uMid, smoothstep(0.0, 0.35, y));
          c = mix(c, uTop, smoothstep(0.3, 0.85, y));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    })
  );
  dome.renderOrder = -1;
  scene.add(dome);

  // Plain fog fades everything to one colour, whichever way you look.
  scene.fog.color.copy(horizon).lerp(mid, 0.55);

  // The moon and its glow as one shape on one square: a disc with a soft,
  // antialiased edge and a glow that starts exactly at that edge, so there
  // is no ring where a disc mesh used to meet a halo sprite.
  const moon = new THREE.Mesh(
    new THREE.PlaneGeometry(MOON_R * 7.1, MOON_R * 7.1),
    new THREE.ShaderMaterial({
      uniforms: { uMoon: { value: moonColor }, uAuraA: { value: aura }, uAuraB: { value: horizon } },
      transparent: true,
      depthWrite: false,
      // Premultiplied: the disc covers what is behind it, the glow adds light.
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `
        varying vec2 vP;
        void main() {
          vP = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uMoon;
        uniform vec3 uAuraA;
        uniform vec3 uAuraB;
        varying vec2 vP;
        const float R = ${MOON_R.toFixed(2)};
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        void main() {
          float r = length(vP);
          float aa = fwidth(r) * 1.25;
          float disc = 1.0 - smoothstep(R - aa, R + aa, r);
          // A sphere, not a sticker: darker toward the edge, faint maria.
          float mu = sqrt(max(0.0, 1.0 - r * r / (R * R)));
          vec2 q = vP / R;
          float maria = noise(q * 2.3 + 4.0) * 0.65 + noise(q * 5.1 - 2.0) * 0.35;
          vec3 face = uMoon * (1.05 + 0.3 * mu) * (1.0 - 0.08 * smoothstep(0.45, 0.8, maria));
          // Glow from the edge outward (x: distance past the edge, in moon radii).
          float x = max(r - R, 0.0) / R;
          // The aura colours are dim sky colours: keep their hue, at the moon's brightness.
          const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);
          vec3 aura = mix(uAuraA, uAuraB, smoothstep(0.4, 1.8, x));
          aura *= dot(uMoon, LUM) / max(dot(aura, LUM), 1e-3);
          vec3 tint = mix(uMoon, aura, 0.3 * smoothstep(0.2, 1.6, x));
          float glow = (0.3 * exp(-x * 2.6) + 0.2 * exp(-x * 0.75)) * (1.0 - smoothstep(1.1, 2.5, x));
          gl_FragColor = vec4(face * disc + tint * glow * (1.0 - disc), disc);
        }`,
    })
  );
  moon.position.copy(moonDir).multiplyScalar(200);
  scene.add(moon);

  return {
    horizon,
    mid,
    top,
    aura,
    moonColor,
    moonDir,
    update(camera) {
      moon.lookAt(camera.position);
    },
  };
}
