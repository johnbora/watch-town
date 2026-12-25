// The last two steps of every frame, after xhonibora.com's finish
// (src/years/2026/planets/finish.ts there).

const FULLSCREEN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

/**
 * A pixel that comes out NaN or infinite would be smeared by the bloom into a
 * black or white blot (xhonibora.com guards against the same). Black instead,
 * and light capped; used by the bloom's bright pass and by the finish.
 */
const CLEAN = /* glsl */ `
  vec3 clean(vec3 c) {
    // NaN fails every comparison, so this also catches it.
    bool bad = !(c.r >= 0.0 && c.g >= 0.0 && c.b >= 0.0) || any(isinf(c));
    return bad ? vec3(0.0) : min(c, vec3(64.0));
  }`;

/** Puts the guard into the UnrealBloomPass's bright pass. */
export function guardBloom(bloomPass) {
  const m = bloomPass.materialHighPassFilter;
  m.fragmentShader = m.fragmentShader
    .replace('void main() {', `${CLEAN}\nvoid main() {`)
    .replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = texture2D( tDiffuse, vUv ); texel.rgb = clean( texel.rgb );');
  m.needsUpdate = true;
}

/**
 * Film curve, grade and grain, writing display colour.
 * AgX (fit by Benjamin Wrensch, MIT) rolls bright lamps off to warm white
 * where ACES pushed them pink and banded the halos; the grade puts back the
 * colour and the dark night AgX takes out; ±0.012 of grain hides what banding
 * is left.
 */
export const FinishShader = {
  name: 'WatchTownFinish',
  uniforms: {
    tDiffuse: { value: null },
    uExposure: { value: 1.15 },
    uContrast: { value: 1.45 },
    uSeed: { value: 0 },
  },
  vertexShader: FULLSCREEN_VERTEX,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uExposure;
    uniform float uContrast;
    uniform float uSeed;
    varying vec2 vUv;
    ${CLEAN}

    vec3 film(vec3 c) {
      const mat3 into = mat3(0.842479, 0.0423282, 0.0423757, 0.0784336, 0.878469, 0.0784336, 0.0792237, 0.0791661, 0.879143);
      const mat3 back = mat3(1.196879, -0.0528969, -0.0529716, -0.0980209, 1.151903, -0.0980435, -0.0990297, -0.0989612, 1.151074);
      vec3 x = (clamp(log2(max(into * c, 1e-10)), -12.47393, 4.026069) + 12.47393) / 16.5;
      vec3 x2 = x * x, x4 = x2 * x2;
      return back * (15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232);
    }

    float hash(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * 0.1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }

    void main() {
      vec3 c = film(clean(texture2D(tDiffuse, vUv).rgb) * uExposure);
      float grey = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = grey + (c - grey) * 1.16;
      // Around a pivot above mid-grey, so the night stays dark: AgX alone lifts
      // the shadows well above where ACES left them.
      c = (c - 0.5) * uContrast + 0.5;
      vec2 at = gl_FragCoord.xy + uSeed;
      c += (hash(at) + hash(at + 71.3) - 1.0) * 0.012;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};
