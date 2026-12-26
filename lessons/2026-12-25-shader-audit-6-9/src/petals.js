import * as THREE from 'three';

/**
 * Falling petals as GPU point sprites. Each petal's path is worked out in
 * the vertex shader from its index and two numbers the CPU advances (time
 * and distance fallen); the fragment shader cuts the square sprite into a
 * notched petal with a distance function.
 */
export function buildPetals(parent, count = 140) {
  const seed = new Float32Array(count * 4);
  const motion = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    // start offset, x, z, colour pick
    seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    // fall speed, drift speed, spin, phase
    motion.set([0.75 + Math.random() * 0.85, 0.85 + Math.random() * 1.1, 1.5 + Math.random() * 2.5, Math.random() * Math.PI * 2], i * 4);
  }
  const geo = new THREE.BufferGeometry();
  // Never read: the shader places every point. three takes the draw count from it.
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  geo.setAttribute('aMotion', new THREE.BufferAttribute(motion, 4));

  const uniforms = {
    uTime: { value: 0 },
    uFall: { value: 0 },
    uScale: { value: 400 },
    uSize: { value: 0.21 },
    uColors: { value: [0xffd4e4, 0xf59ec0, 0xffe6ee, 0xe9a3c9].map((c) => new THREE.Color(c)) },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uFall;
      uniform float uScale;
      uniform float uSize;
      uniform vec3 uColors[4];
      attribute vec4 aSeed;
      attribute vec4 aMotion;
      varying vec3 vColor;
      varying float vAngle;
      varying float vFlip;
      float hash(float n) { return fract(sin(n) * 43758.5453); }
      void main() {
        float id = float(gl_VertexID);
        // Each petal falls from its own height to the street, then starts again
        // somewhere new: the cycle number picks the new place.
        float top = 11.0 + hash(id * 1.31) * 4.0;
        float span = top - 0.1;
        float t = uFall * aMotion.x / span + aSeed.x;
        float cycle = floor(t);
        float f = t - cycle;
        float x0 = -20.0 + hash(cycle * 7.13 + id * 1.7 + aSeed.y * 13.0) * 40.0;
        float z = -4.0 + hash(cycle * 3.71 + id * 2.9 + aSeed.z * 17.0) * 14.0;
        float x = x0 + f * span * aMotion.y / aMotion.x + sin(uTime * 1.8 + aMotion.w) * 0.44;
        x = mod(x + 20.0, 40.0) - 20.0;
        vec4 mv = modelViewMatrix * vec4(x, top - f * span, z, 1.0);
        gl_Position = projectionMatrix * mv;
        // World size to pixels: projectionMatrix[1][1] is 1 / tan(fov / 2).
        gl_PointSize = uSize * uScale * projectionMatrix[1][1] / max(-mv.z, 0.1);
        vColor = uColors[int(aSeed.w * 3.999)];
        vAngle = aMotion.w + uTime * aMotion.z;
        vFlip = cos(aMotion.w * 1.3 + uTime * aMotion.z * 0.75);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAngle;
      varying float vFlip;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        p.y = -p.y;
        float c = cos(vAngle), s = sin(vAngle);
        vec2 q = mat2(c, -s, s, c) * p;
        // Tumbling: seen edge-on the petal thins to a sliver.
        float flip = max(abs(vFlip), 0.18);
        q.x /= flip;
        // An oval, narrow at the base, with a notch at the tip.
        float w = mix(0.3, 0.52, smoothstep(-0.85, 0.35, q.y));
        float d = length(vec2(q.x / w, q.y / 0.86)) - 1.0;
        float notch = length((q - vec2(0.0, 0.98)) * vec2(1.0, 0.8)) - 0.2;
        d = max(d, -notch * 2.4);
        // fwidth: how much d changes per pixel, for a one-pixel soft edge at any size.
        float aa = fwidth(d) * 1.2;
        float a = 1.0 - smoothstep(-aa, aa, d);
        if (a < 0.01) discard;
        // Paler at the tip, deeper at the base, brighter while it faces you.
        float shade = mix(0.8, 1.05, smoothstep(-0.8, 0.7, q.y)) * (0.74 + 0.26 * flip);
        gl_FragColor = vec4(vColor * shade, a * 0.88);
        #include <colorspace_fragment>
      }`,
  });

  const points = new THREE.Points(geo, material);
  // Its bounding sphere is meaningless (every position is zero): never cull it.
  points.frustumCulled = false;
  const size = new THREE.Vector2();
  points.onBeforeRender = (renderer) => {
    // Pixels per unit of point size follow the drawing buffer, not the CSS size.
    uniforms.uScale.value = renderer.getDrawingBufferSize(size).y * 0.5;
  };

  function update(dt, t) {
    uniforms.uTime.value = t;
    uniforms.uFall.value += dt;
  }

  parent.add(points);
  return { object: points, update };
}
