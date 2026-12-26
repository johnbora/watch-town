# Watch Town shader audit, items 6 to 9: a code-along

This repo is a small three.js night street (Vite, plain JavaScript, no framework). At `step-01` it works the way Watch Town did before pull request [johnbora/watch-town#2](https://github.com/johnbora/watch-town/pull/2). Over nine steps you give it the same changes that pull request made. Plan on one to two hours.

It is not a copy of Watch Town. Each idea is cut down to the smallest version that still behaves the same way. The **Map back** table at the end tells you where each piece lives in the real project.

## 0. One-time setup

You need Node 22 or newer, Git, PowerShell 7 and VS Code. In this folder:

```powershell
pwsh ./init-repo.ps1            # turns the folder into a git repo, with every step tag
npm install
git switch -c my-work step-01   # your own branch, starting from the "before" street
npm run dev                     # opens http://localhost:5173
```

From step 06 on, run `npm test` in a second terminal.

**In the page**
- **Camera:** drag to orbit, scroll to zoom.
- **Theme buttons** (top right): Festival and Dusk.

**Address switches**, each available from the step shown:

| Switch | From step | What it does |
|---|---|---|
| `?theme=dusk` | 01 | Starts on the Dusk theme. |
| `?haze=off` | 02 | Plain fog, to compare with the haze. |
| `?gfx=high`, `mid`, `low` or `min` | 06 | Forces a quality tier. |
| `?slow=20` | 06 | Adds 20 ms of busy work a frame, to act like a slower machine. |
| `?merge=off` | 08 | Leaves the street's meshes unjoined. |

**The readout** (top left):
- `draws/frame`: draw calls in the last frame, counting the glow and output passes (about 14 of them).
- `programs`: how many shader programs three.js has built so far.
- `+N since the last theme switch`: how many programs a theme switch made three build while you watched. Every one of those is a stall the first time you switch.

**How the lab maps to Watch Town.** Festival plays the part of Watch Town's Sakura theme: a tree, petals and two extra point lights. Dusk is a theme without them. In Watch Town every theme is like this, a group of props and lights that is shown or hidden.

## Goal

The pull request changed how the street looks, and how much each frame costs on a slow laptop.

| Item | Before | After | Why |
|---|---|---|---|
| 6 · Haze | Fog faded everything to one flat colour. | Fog takes the sky's colour in the direction you look, and glows faintly toward the moon. | Far buildings stopped looking like flat cut-outs against the sky. |
| 7 · Petals | Every petal was a mesh instance that the CPU moved and sent to the GPU every frame. | The GPU works out each petal's whole path from its index; the CPU advances two numbers. The square sprite is cut into a notched petal shape. | Real petal shapes, and almost no CPU work. |
| 8 · Blossom | The crown was glossy balloons with a hot spot from a light inside it. | Matte, clustered blossom, one draw per tree, with the light moved under the crown. | It reads as blossom, not balloons. |
| 8 · Moon | A disc mesh with a halo sprite on top, with a visible line where they met. | One shader square with a soft edge and a glow that starts at that edge. | No seam. |
| 9 · Tiers | Every machine drew the same number of pixels and the same effects. | Four quality tiers, high, mid, low and min. They set pixel count, edge smoothing, the glossy materials' costly layers and the glow buffer size. The tier is guessed from the graphics chip, stepped down when frames run slow, and remembered. | Old laptops stay smooth. |
| 9 · Warm-up | Shaders were built ahead of time against the wrong lights and the wrong target, so switching themes still stalled. | Each theme is warmed under its own lights, into the composer's target. | Theme switches stop stalling. |
| 9 · Joining | Hundreds of static meshes, one draw call each. | Static meshes joined into one mesh per material. | Draw calls fell from about 484 to 229 in Watch Town's Pearl theme, and from 1175 to 323 in Stormwind. |

## Concepts

Line numbers are for `main` (the same as `step-09`).

1. **Every built-in three.js material is stitched together from shader chunks, and you can edit the chunks.**
   - `THREE.ShaderChunk` holds GLSL snippets such as `fog_vertex` and `fog_fragment`. Replace one before anything compiles and every material that includes it changes: lit, unlit, points and sprites alike. No material has to be touched. See `src/haze.js:31` and `src/haze.js:57`.
   - The alternative was `onBeforeCompile` on each material. It was rejected because it has to be attached to every material, it misses materials made by library code, and every patched material needs its own cache key.

2. **three.js caches a shader program by a key, not by its source.**
   - The key is made of the material type and its settings, the scene's light counts, the render target (its colour space and tone mapping), and whatever `customProgramCacheKey()` returns. Same key, same program.
   - A material also only looks for a new program when something it depends on changes. Unlit materials don't depend on lights, so a light change leaves them alone.
   - This is why chunk edits must come first (Break it 2), why lean materials add to the key (`src/gfxTier.js:174`), and why the warm-up must use the real lights and the real target (`src/main.js:164`).

3. **Uniforms: three copies colours and vectors for each material, but hands typed arrays on as they are.**
   - One `Float32Array` placed in `THREE.ShaderLib` becomes a single value shared by hundreds of materials. Update it once a frame and they all see it. See `src/haze.js:64`.
   - A plain `Array` is copied for each material instead (Break it 3).

4. **Move work that is done for each object into the vertex shader.**
   - `gl_VertexID` (WebGL 2) gives each point its own index. Hashing the index together with a cycle count gives each petal a new random place each time it falls, with no state kept on the CPU. See `src/petals.js:49`.

5. **Draw shapes from distance functions, and smooth their edges with `fwidth`.**
   - `d < 0` means inside the shape. `fwidth(d)` is how much `d` changes from one pixel to the next, so `smoothstep(-aa, aa, d)` with `aa = fwidth(d)` gives an edge about one pixel wide at any size. See the petal at `src/petals.js:87` and the moon at `src/sky.js:82`.
   - Premultiplied blending (`src/sky.js:58`) lets one square both cover what is behind it (the disc) and add light (the glow).

6. **Spend per-pixel work only where it shows, and count draw calls.**
   - The pixel ratio is capped by a megapixel budget (`src/gfxTier.js:95`).
   - Edge smoothing (MSAA) lives on the composer's target, not the canvas (`src/main.js:38` and `:88`).
   - A governor steps down on uneven or heavy frames (`src/gfxTier.js:150`).
   - Static meshes are joined by material (`src/mergeStatic.js:20`).

## Steps

For each step you get what to type, what to run, what to expect and why. A file listing is the whole file as it is at the step's tag. A `diff` shows what changes in an existing file: type the `+` lines, delete the `-` lines. If you'd rather not type a long listing, `git checkout step-NN -- <file>` drops the finished file in, and you can read it line by line instead.

The numbers below come from a software renderer at 1100×700. Yours will differ a little with window size, view and graphics chip. What matters is the change between steps.

### Step 01: run the "before" street (tag `step-01`)

**Type:** nothing. Read `src/main.js`, `src/street.js` and `src/sky.js`.

**Run:** `npm run dev`.

**Expect:**
- About 190 `draws/frame` and about 18 `programs`.
- Press **Dusk**: `+3 since the last theme switch`.
- The petals are flat rectangles, like confetti.
- The tree is a few glossy pink balloons with a bright hot spot.
- The moon has a hard edge, and a faint line runs across it where the disc and the halo, two separate meshes, overlap.

**Why:** this is the street you will measure every later step against.

### Step 02: sky-coloured haze (tag `step-02`)

**Type:** a new file, `src/haze.js`:

```js
import * as THREE from 'three';

/**
 * Haze that takes the sky's colour in the direction you look. three.js fog
 * fades everything to one flat colour; this keeps fog's density (scene.fog)
 * and swaps the colour it fades to.
 *
 * It works by editing three's shader chunks, the GLSL snippets every
 * built-in material is stitched from, so it must run before the first
 * material compiles.
 */

// horizon, mid sky, top sky, moon colour, moon direction: 5 vec3s.
const HAZE = new Float32Array(15);
let installed = false;

export function installHaze() {
  if (installed) return;
  installed = true;
  const C = THREE.ShaderChunk;

  // 1. A new varying: the direction from the camera to this point, in world space.
  C.fog_pars_vertex = C.fog_pars_vertex.replace(
    'varying float vFogDepth;',
    'varying float vFogDepth;\n\tvarying vec3 vFogDir;'
  );
  C.fog_vertex = C.fog_vertex.replace(
    'vFogDepth = - mvPosition.z;',
    // mvPosition is in view space. v * M multiplies by M's transpose, and the
    // transpose of a rotation is its inverse: view space back to world.
    'vFogDepth = - mvPosition.z;\n\tvFogDir = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;'
  );

  // 2. The colour to fade to, looked up by that direction.
  C.fog_pars_fragment = C.fog_pars_fragment.replace(
    'varying float vFogDepth;',
    `varying float vFogDepth;
	varying vec3 vFogDir;
	uniform vec3 uHazeSky[ 5 ];
	vec3 hazeColor( vec3 fallback ) {
		vec3 hor = uHazeSky[ 0 ];
		// Nothing set (or a material that missed the uniform): plain fog.
		if ( hor.r + hor.g + hor.b <= 0.0 ) return fallback;
		vec3 d = normalize( vFogDir );
		// Level and looking down: the same horizon/mid blend plain fog used,
		// so the street keeps its brightness. Looking up it deepens into the
		// sky above, and overhead into the top of the sky.
		vec3 c = mix( hor, uHazeSky[ 1 ], mix( 0.55, 1.0, smoothstep( 0.0, 0.35, d.y ) ) );
		c = mix( c, uHazeSky[ 2 ], smoothstep( 0.3, 0.85, d.y ) );
		// Forward scatter: the air between you and the moon catches its light.
		float m = max( dot( d, uHazeSky[ 4 ] ), 0.0 );
		return c + uHazeSky[ 3 ] * ( 0.02 * pow( m, 24.0 ) + 0.006 * pow( m, 4.0 ) );
	}`
  );
  C.fog_fragment = C.fog_fragment.replace(
    'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',
    'gl_FragColor.rgb = mix( gl_FragColor.rgb, hazeColor( fogColor ), fogFactor );'
  );

  // 3. Every built-in shader that has fog gets the uniform. three copies
  //    Color and Vector uniforms per material, but hands typed arrays on as
  //    they are: every material shares this one array.
  for (const lib of Object.values(THREE.ShaderLib)) {
    if (lib.uniforms && 'fogColor' in lib.uniforms) lib.uniforms.uHazeSky = { value: HAZE };
  }
}

/** Colours are linear THREE.Colors; moonDir is a world direction. */
export function setHaze({ horizon, mid, top, moon, moonDir }) {
  horizon.toArray(HAZE, 0);
  mid.toArray(HAZE, 3);
  top.toArray(HAZE, 6);
  moon.toArray(HAZE, 9);
  moonDir.toArray(HAZE, 12);
}
```

Then in `src/main.js`:

```diff
--- a/src/main.js
+++ b/src/main.js
@@ -9,4 +9,9 @@ import { buildStreet } from './street.js';
 import { buildPetals } from './petals.js';
 import { buildCrown } from './crown.js';
+import { installHaze, setHaze } from './haze.js';
+
+// Before anything compiles: every fogged material is built with the new chunks.
+// ?haze=off keeps plain fog, to compare.
+if (new URLSearchParams(location.search).get('haze') !== 'off') installHaze();
 
 const canvas = document.getElementById('c');
@@ -31,4 +36,6 @@ controls.enableDamping = true;
 const sky = buildSky(scene);
 const street = buildStreet(scene);
+// Watch Town calls this every frame, as the sky changes with the time of night.
+setHaze({ horizon: sky.horizon, mid: sky.mid, top: sky.top, moon: sky.moonColor, moonDir: sky.moonDir });
 
 // Lights every theme has.
```

**Run:** reload. Orbit so you look up at the far towers, then compare with `?haze=off`.

**Expect:**
- The upper parts of the far towers, and the air toward the moon, take on a little of the sky's colour.
- Level and looking down, the picture is unchanged.
- `programs` stays the same: the same number of programs, built from different source.
- The effect is subtle by design. Break it 1 shows it plainly.

**Why:**
- `fog_vertex` already has `mvPosition`, the point in view space. `vec4(v, 0) * viewMatrix` multiplies by the transpose of the view matrix. For a rotation, the transpose is the inverse, so this turns a view-space direction back into a world-space one. The `w = 0` drops the camera's position.
- The `0.55` anchor keeps level and downward haze at the old fog colour, `horizon.lerp(mid, 0.55)` in `src/sky.js`. Watch Town's Stormwind theme had been tuned to a brightness that a pure sky match made too warm and too bright.
- The guard (`hor.r + hor.g + hor.b <= 0.0`) falls back to plain fog for any shader that never got the uniform.
- `installHaze()` runs before the first frame because programs are only built once (concept 2).

### Step 03: GPU petals (tag `step-03`)

**Type:** replace `src/petals.js`. Nothing else changes, because it keeps the same `update(dt, t)` interface:

```js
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
```

**Run:** reload, on Festival.

**Expect:**
- Notched petals that spin and flip edge-on as they fall.
- Still one draw call.
- The CPU now changes two numbers a frame, where it used to send 140 matrices.

**Why:**
- **`position`** is never read. three takes the number of points to draw from it.
- **The respawn trick:** `t = fallen distance / span + offset`. `floor(t)` counts how many times this petal has fallen, `fract(t)` is how far it is through the current fall, and hashing the count picks the new place.
- **`gl_PointSize`** is in pixels. `projectionMatrix[1][1]` is `1 / tan(fov / 2)`. Multiplied by half the drawing buffer's height (`uScale`), it turns a world-space size at distance `-mv.z` into pixels. That is why `uScale` follows the drawing buffer (it changes with the pixel ratio) and not the CSS size.
- **`frustumCulled = false`:** every stored position is zero, so three's bounding sphere would be wrong.

### Step 04: the moon as one shape (tag `step-04`)

**Type:** in `src/sky.js`, replace the disc, the sprite and the `haloTexture()` helper with one shader square:

```diff
--- a/src/sky.js
+++ b/src/sky.js
@@ -1,4 +1,6 @@
 import * as THREE from 'three';
 
+const MOON_R = 6;
+
 /** The sky dome, the moon and the night's colours. */
 export function buildSky(scene) {
@@ -44,23 +46,57 @@ export function buildSky(scene) {
   scene.fog.color.copy(horizon).lerp(mid, 0.55);
 
-  // The moon: a disc mesh with a halo sprite over it.
-  const moon = new THREE.Group();
-  moon.position.copy(moonDir).multiplyScalar(200);
-  const disc = new THREE.Mesh(
-    new THREE.CircleGeometry(6, 48),
-    new THREE.MeshBasicMaterial({ color: moonColor, fog: false })
-  );
-  const halo = new THREE.Sprite(
-    new THREE.SpriteMaterial({
-      map: haloTexture(),
-      color: aura,
+  // The moon and its glow as one shape on one square: a disc with a soft,
+  // antialiased edge and a glow that starts exactly at that edge, so there
+  // is no ring where a disc mesh used to meet a halo sprite.
+  const moon = new THREE.Mesh(
+    new THREE.PlaneGeometry(MOON_R * 7.1, MOON_R * 7.1),
+    new THREE.ShaderMaterial({
+      uniforms: { uMoon: { value: moonColor }, uAuraA: { value: aura }, uAuraB: { value: horizon } },
       transparent: true,
       depthWrite: false,
-      blending: THREE.AdditiveBlending,
-      fog: false,
+      // Premultiplied: the disc covers what is behind it, the glow adds light.
+      blending: THREE.CustomBlending,
+      blendSrc: THREE.OneFactor,
+      blendDst: THREE.OneMinusSrcAlphaFactor,
+      vertexShader: /* glsl */ `
+        varying vec2 vP;
+        void main() {
+          vP = position.xy;
+          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
+        }`,
+      fragmentShader: /* glsl */ `
+        uniform vec3 uMoon;
+        uniform vec3 uAuraA;
+        uniform vec3 uAuraB;
+        varying vec2 vP;
+        const float R = ${MOON_R.toFixed(2)};
+        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
+        float noise(vec2 p) {
+          vec2 i = floor(p), f = fract(p);
+          f = f * f * (3.0 - 2.0 * f);
+          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
+        }
+        void main() {
+          float r = length(vP);
+          float aa = fwidth(r) * 1.25;
+          float disc = 1.0 - smoothstep(R - aa, R + aa, r);
+          // A sphere, not a sticker: darker toward the edge, faint maria.
+          float mu = sqrt(max(0.0, 1.0 - r * r / (R * R)));
+          vec2 q = vP / R;
+          float maria = noise(q * 2.3 + 4.0) * 0.65 + noise(q * 5.1 - 2.0) * 0.35;
+          vec3 face = uMoon * (1.05 + 0.3 * mu) * (1.0 - 0.08 * smoothstep(0.45, 0.8, maria));
+          // Glow from the edge outward (x: distance past the edge, in moon radii).
+          float x = max(r - R, 0.0) / R;
+          // The aura colours are dim sky colours: keep their hue, at the moon's brightness.
+          const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);
+          vec3 aura = mix(uAuraA, uAuraB, smoothstep(0.4, 1.8, x));
+          aura *= dot(uMoon, LUM) / max(dot(aura, LUM), 1e-3);
+          vec3 tint = mix(uMoon, aura, 0.3 * smoothstep(0.2, 1.6, x));
+          float glow = (0.3 * exp(-x * 2.6) + 0.2 * exp(-x * 0.75)) * (1.0 - smoothstep(1.1, 2.5, x));
+          gl_FragColor = vec4(face * disc + tint * glow * (1.0 - disc), disc);
+        }`,
     })
   );
-  halo.scale.setScalar(44);
-  moon.add(disc, halo);
+  moon.position.copy(moonDir).multiplyScalar(200);
   scene.add(moon);
 
@@ -77,18 +113,2 @@ export function buildSky(scene) {
   };
 }
-
-function haloTexture() {
-  const c = document.createElement('canvas');
-  c.width = c.height = 256;
-  const g = c.getContext('2d');
-  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
-  r.addColorStop(0, 'rgba(255,255,255,0.7)');
-  r.addColorStop(0.15, 'rgba(255,255,255,0.4)');
-  r.addColorStop(0.45, 'rgba(255,255,255,0.1)');
-  r.addColorStop(1, 'rgba(255,255,255,0)');
-  g.fillStyle = r;
-  g.fillRect(0, 0, 256, 256);
-  const tex = new THREE.CanvasTexture(c);
-  tex.colorSpace = THREE.SRGBColorSpace;
-  return tex;
-}
```

**Run:** reload and look at the moon. Scroll in on it.

**Expect:**
- A soft, clean edge with no line across it, and a glow that starts exactly at the edge.
- One draw call fewer.

**Why:**
- **Premultiplied output:** `gl_FragColor = vec4(colour, coverage)` with blend `One, OneMinusSrcAlpha`. Inside the disc, `alpha = 1` and the disc covers the stars and sky. Outside it, `alpha = 0` and the glow is purely added light. One draw does both, so the two can never disagree at the edge.
- **`mu`** is the cosine of the angle between the surface and your line of sight. A real sphere is darker toward its rim (limb darkening).
- **The aura colours** are dim sky colours. Scaling them to the moon's brightness keeps their hue without dimming the glow.

### Step 05: a matte blossom crown in one mesh (tag `step-05`)

**Type:** replace `src/crown.js`:

```js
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
```

**Run:** reload, on Festival, and orbit around the tree.

**Expect:**
- A clustered, soft pink crown with no hot spot.
- Draw calls go down by five: six spheres became one mesh.

**Why:**
- **Bent normals** are the foliage trick. Each little clump's own normals would light every clump like a separate ball. Leaning them 65% toward "out of the whole puff" lights the puff as one soft shape, while the clumps still give it a bumpy outline.
- **The colour sits on each vertex**, so a single material serves every clump.
- **The light moved.** Light falls off with the square of distance, so a light 0.25 units from the surface is about 16 times brighter there than at 1 unit: that was the hot spot. Under and in front of the crown, it lights the blossom from below and the street too.
- **`seeded(7)`** makes the crown identical on every load.

### Step 06: quality tiers and the frame governor (tag `step-06`)

**Type:**
- A new file, `src/gfxTier.js`. Type it or check it out. The parts worth typing yourself are `TIERS`, `pixelRatioFor` and `FrameGovernor.push`.

```js
/**
 * Graphics quality, picked per machine. Each tier keeps the same picture and
 * trims what costs the most per pixel: how many pixels are drawn, edge
 * smoothing (MSAA), and the size of the glow buffers.
 *
 * The first guess comes from the graphics chip's name and the machine's
 * core count. After that the renderer watches its own frame times and steps
 * down if frames run long, and the result is kept for the next visit.
 *
 * Force a tier with ?gfx=high|mid|low|min (a forced tier never steps down).
 */

const TIERS = {
  high: { dpr: 2, maxMegapixels: 4.2, antialias: true, richMaterials: true, bloomScale: 1 },
  mid: { dpr: 1.5, maxMegapixels: 2.1, antialias: true, richMaterials: true, bloomScale: 0.75 },
  low: { dpr: 1, maxMegapixels: 0.9, antialias: true, richMaterials: false, bloomScale: 0.5 },
  // Fewer pixels, scaled up by the browser: a slightly soft picture reads
  // better than an uneven one.
  min: { dpr: 1, maxMegapixels: 0.55, antialias: false, richMaterials: false, bloomScale: 0.5 },
};

const ORDER = ['high', 'mid', 'low', 'min'];
const STORE_KEY = 'lab-gfx';

export const isTier = (v) => ORDER.includes(v);

export function settingsFor(tier) {
  return { tier, ...TIERS[tier] };
}

export function lowerTier(tier) {
  const i = ORDER.indexOf(tier);
  return i < ORDER.length - 1 ? ORDER[i + 1] : null;
}

/** The graphics chip's name from a WebGL context. Empty if the browser hides it. */
export function gpuName(gl) {
  try {
    if (!gl) return 'none';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  } catch {
    return '';
  }
}

/** First guess from the hardware, before any frame is drawn. */
export function guessTier(gpu, { cores = navigator.hardwareConcurrency || 4, memory = navigator.deviceMemory ?? 8 } = {}) {
  const g = String(gpu || '').toLowerCase();
  if (g === 'none') return 'low';
  // Software drawing: no graphics chip at all.
  if (/swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic/.test(g)) return 'min';

  let tier = 'high';
  if (/intel.*(hd graphics|uhd graphics|iris\(tm\) graphics|iris pro|iris plus|gma)|mali-[t4]|adreno \(tm\) [2-5]\d\d|powervr|videocore/.test(g)) {
    // Older built-in Intel chips and old phone chips.
    tier = 'low';
  } else if (/intel.*iris.*xe|intel.*arc|radeon.*(vega|graphics)|mali-g|adreno/.test(g)) {
    // Newer built-in chips and phones: good, but not for the full scene.
    tier = 'mid';
  }
  if (cores <= 2 || memory <= 2) tier = 'low';
  else if ((cores <= 4 || memory <= 4) && tier === 'high') tier = 'mid';
  return tier;
}

/** The tier to start with: an override, a past measurement, or a guess. */
export function startTier(gpu) {
  try {
    const q = new URLSearchParams(location.search).get('gfx');
    if (isTier(q)) return q;
    // Kept as "tier|time". A busy moment should not hold a machine down for
    // good, so a kept tier is measured again after two weeks.
    const [kept, at] = (localStorage.getItem(STORE_KEY) || '').split('|');
    if (isTier(kept) && (!at || Date.now() - Number(at) < 14 * 864e5)) return kept;
  } catch {
    /* storage off */
  }
  return guessTier(gpu);
}

/** Keep a measured tier for the next visit (never kept from an override). */
export function rememberTier(tier) {
  try {
    if (new URLSearchParams(location.search).get('gfx')) return;
    localStorage.setItem(STORE_KEY, `${tier}|${Date.now()}`);
  } catch {
    /* storage off */
  }
}

/** Pixel ratio for a canvas of w by h CSS pixels under these settings. */
export function pixelRatioFor(s, w, h, deviceRatio = window.devicePixelRatio || 1) {
  const dpr = Math.min(deviceRatio, s.dpr);
  const cap = Math.sqrt((s.maxMegapixels * 1e6) / Math.max(1, w * h));
  return Math.max(0.5, Math.min(dpr, cap));
}

/**
 * Watches frame times and says when to step down. A frame longer than a
 * second (a hitch, a tab switch) is not counted, nor is the first moment
 * after a change.
 *
 * Two things count as too slow:
 * - uneven frames: a median over the budget with a wide spread between fast
 *   and slow frames. That is the jitter you see. An even 30 frames a second
 *   (a 30 Hz screen, or a browser saving battery) is left alone.
 * - heavy frames: the renderer's own work on the main thread over heavyMs.
 */
export class FrameGovernor {
  constructor(budgetMs = 25, window = 90, heavyMs = 12) {
    this.budgetMs = budgetMs;
    this.window = window;
    this.heavyMs = heavyMs;
    this.frames = [];
    this.work = [];
    this.settledAt = 0;
    this.since = -1;
  }

  /** Restart counting after a change, so the new setting is judged on its own. */
  reset(now) {
    this.frames.length = 0;
    this.work.length = 0;
    this.settledAt = now + 600;
    this.since = -1;
  }

  /** frameMs: time since the last frame. workMs: time this frame's own code took. True: step down. */
  push(now, frameMs, workMs) {
    if (now < this.settledAt || frameMs > 1000) return false;
    if (this.since < 0) this.since = now;
    this.frames.push(frameMs);
    this.work.push(workMs);
    // A full window, or two seconds of a very slow scene: no one should
    // wait through ninety slow frames before it improves.
    const enough = this.frames.length >= this.window || (now - this.since > 2000 && this.frames.length >= 12);
    if (!enough) return false;
    this.since = -1;
    const f = [...this.frames].sort((a, b) => a - b);
    const w = [...this.work].sort((a, b) => a - b);
    const n = f.length;
    const median = f[n >> 1];
    const spread = f[Math.floor(n * 0.9)] - f[Math.floor(n * 0.1)];
    const heavy = w[n >> 1] > this.heavyMs;
    this.frames.length = 0;
    this.work.length = 0;
    return heavy || median > 45 || (median > this.budgetMs && spread > 6);
  }
}
```

- Copy the tests with `git checkout step-06 -- test/gfxTier.test.js`.
- Wire it into `src/main.js`:

```diff
--- a/src/main.js
+++ b/src/main.js
@@ -10,4 +10,5 @@ import { buildPetals } from './petals.js';
 import { buildCrown } from './crown.js';
 import { installHaze, setHaze } from './haze.js';
+import { FrameGovernor, gpuName, isTier, lowerTier, pixelRatioFor, rememberTier, settingsFor, startTier } from './gfxTier.js';
 
 // Before anything compiles: every fogged material is built with the new chunks.
@@ -19,8 +20,17 @@ const hud = document.getElementById('hud');
 const params = new URLSearchParams(location.search);
 
-const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
+// No MSAA on the canvas: the scene is drawn into the composer's target, so
+// the canvas only ever receives one full-screen copy. Edge smoothing lives
+// on that target instead (samples below).
+const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
 renderer.toneMapping = THREE.AgXToneMapping;
 renderer.toneMappingExposure = 1.0;
-renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
+
+const pinned = isTier(params.get('gfx'));
+let gfx = settingsFor(startTier(gpuName(renderer.getContext())));
+const governor = new FrameGovernor();
+const samplesFor = (s) => (s.antialias ? 4 : 0);
+// ?slow=20 adds 20 ms of busy work a frame: a slower machine, to watch the tiers step down.
+const slowMs = Number(params.get('slow')) || 0;
 // The composer draws several passes a frame: count all of them, reset by hand.
 renderer.info.autoReset = false;
@@ -57,7 +67,14 @@ lantern.position.set(5, 3, 1);
 themes.festival.add(lantern);
 
-const composer = new EffectComposer(renderer);
+const composer = new EffectComposer(
+  renderer,
+  new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: samplesFor(gfx) })
+);
 composer.addPass(new RenderPass(scene, camera));
 const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.6, 0.8);
+// The glow is blurry anyway: on the lower tiers, work it out on fewer pixels.
+const bloomSetSize = bloom.setSize.bind(bloom);
+bloom.setSize = (w, h) =>
+  bloomSetSize(Math.max(2, Math.round(w * gfx.bloomScale)), Math.max(2, Math.round(h * gfx.bloomScale)));
 composer.addPass(bloom);
 composer.addPass(new OutputPass());
@@ -83,8 +100,10 @@ function resize() {
   const w = innerWidth;
   const h = innerHeight;
+  const pr = pixelRatioFor(gfx, w, h);
   camera.aspect = w / h;
   camera.updateProjectionMatrix();
+  renderer.setPixelRatio(pr);
   renderer.setSize(w, h, false);
-  composer.setPixelRatio(renderer.getPixelRatio());
+  composer.setPixelRatio(pr);
   composer.setSize(w, h);
 }
@@ -92,4 +111,33 @@ addEventListener('resize', resize);
 resize();
 
+/** Switch tier: pixels, edge smoothing, glow buffer size. */
+function setGfx(next) {
+  const prev = gfx;
+  gfx = next;
+  if (samplesFor(prev) !== samplesFor(next)) {
+    // A render target's sample count is fixed when it is created on the GPU:
+    // change it, then drop the GPU copy so the next draw rebuilds it.
+    for (const rt of [composer.renderTarget1, composer.renderTarget2]) {
+      rt.samples = samplesFor(next);
+      rt.dispose();
+    }
+  }
+  resize();
+  governor.reset(performance.now());
+}
+
+function stepDown() {
+  const next = lowerTier(gfx.tier);
+  if (!next) return;
+  rememberTier(next);
+  setGfx(settingsFor(next));
+}
+
+// A hidden tab gets no frames; judge again from scratch when it comes back.
+document.addEventListener('visibilitychange', () => {
+  if (!document.hidden) governor.reset(performance.now());
+});
+governor.reset(performance.now());
+
 const clock = new THREE.Clock();
 let last = performance.now();
@@ -97,7 +145,10 @@ let frameMs = 16.7;
 renderer.setAnimationLoop(() => {
   const now = performance.now();
-  frameMs += (now - last - frameMs) * 0.05;
+  const frame = now - last;
+  frameMs += (frame - frameMs) * 0.05;
   last = now;
   const dt = Math.min(clock.getDelta(), 0.1);
+  const started = performance.now();
+  while (performance.now() - started < slowMs);
 
   controls.update();
@@ -107,4 +158,5 @@ renderer.setAnimationLoop(() => {
   renderer.info.reset();
   composer.render();
+  if (!pinned && governor.push(now, frame, performance.now() - started)) stepDown();
 
   const programs = renderer.info.programs.length;
@@ -112,4 +164,5 @@ renderer.setAnimationLoop(() => {
     `draws/frame  ${renderer.info.render.calls}  (about 14 are bloom and output passes)`,
     `programs     ${programs}${programsBefore === null ? '' : `  (+${programs - programsBefore} since the last theme switch)`}`,
+    `tier         ${gfx.tier}${pinned ? ' (forced by ?gfx)' : ''}  MSAA ${samplesFor(gfx)}x  glow x${gfx.bloomScale}`,
     `pixel ratio  ${renderer.getPixelRatio().toFixed(2)}`,
     `frame        ${frameMs.toFixed(1)} ms`,
```

**Run:** `npm test` (4 pass), then reload.

**Expect:**
- The readout shows `tier` with its MSAA and glow settings. The first tier is a guess from your graphics chip.
- `?gfx=min` gives a slightly softer picture with no MSAA.
- `?slow=20` steps down a tier every few seconds, high → mid → low → min.
- Reload without `?slow` and the street starts at the remembered tier. To forget it, run `localStorage.removeItem('lab-gfx')` in the browser console.

**Why:**
- **Edge smoothing on the canvas is wasted here.** The scene is drawn into the composer's render target, and the canvas only receives one full-screen copy, so its MSAA smooths nothing. Edge smoothing belongs on the target (`samples: 4`).
- **A target's sample count is fixed when the GPU creates it**, so `setGfx` changes `samples` and calls `dispose()`. The next draw rebuilds it.
- **The pixel budget** (`maxMegapixels`) caps a large 4K window, where a pixel ratio of 2 would mean 33 million pixels a frame.
- **The governor** ignores an even 30 frames a second: a 30 Hz screen or a browser saving battery looks smooth. It acts on uneven frames, on a median over 45 ms, or on the renderer's own work over 12 ms.
- **Frames over a second are not counted:** they are hitches or a hidden tab, not the steady cost. `reset()` after each change means every tier is judged on its own frames.
- **A remembered tier expires after 14 days**, so one busy afternoon doesn't hold a machine down for good.

### Step 07: lean physical materials (tag `step-07`)

**Type:** add this to the end of `src/gfxTier.js`, and add `import * as THREE from 'three';` at its top:

```js
/**
 * Lean materials for the low tiers: physical materials drop clearcoat,
 * iridescence and sheen in the shader. Their settings stay as they are, so
 * turning lean off brings the full look straight back. Installed on the
 * prototype before any material compiles, so every MeshPhysicalMaterial
 * gets it.
 */
let lean = false;
let leanInstalled = false;

export function installLeanMaterials() {
  if (leanInstalled) return;
  leanInstalled = true;
  const P = THREE.MeshPhysicalMaterial.prototype;
  P.onBeforeCompile = function (shader) {
    // three adds its #defines in front of this text when it builds the
    // program, so these #undefs come after them and win.
    if (lean) shader.fragmentShader = '#undef USE_CLEARCOAT\n#undef USE_IRIDESCENCE\n#undef USE_SHEEN\n' + shader.fragmentShader;
  };
  // Part of the program's cache key: lean and rich are two programs, both kept.
  P.customProgramCacheKey = function () {
    return lean ? 'lean' : 'rich';
  };
}

/** Switch every physical material under root to lean or full; they rebuild on their next draw. */
export function setLeanMaterials(on, root) {
  if (lean === on) return false;
  lean = on;
  root?.traverse((o) => {
    for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) {
      if (m.isMeshPhysicalMaterial) m.needsUpdate = true;
    }
  });
  return true;
}
```

Then in `src/main.js`:

```diff
--- a/src/main.js
+++ b/src/main.js
@@ -10,9 +10,21 @@ import { buildPetals } from './petals.js';
 import { buildCrown } from './crown.js';
 import { installHaze, setHaze } from './haze.js';
-import { FrameGovernor, gpuName, isTier, lowerTier, pixelRatioFor, rememberTier, settingsFor, startTier } from './gfxTier.js';
+import {
+  FrameGovernor,
+  gpuName,
+  installLeanMaterials,
+  isTier,
+  lowerTier,
+  pixelRatioFor,
+  rememberTier,
+  setLeanMaterials,
+  settingsFor,
+  startTier,
+} from './gfxTier.js';
 
 // Before anything compiles: every fogged material is built with the new chunks.
 // ?haze=off keeps plain fog, to compare.
 if (new URLSearchParams(location.search).get('haze') !== 'off') installHaze();
+installLeanMaterials();
 
 const canvas = document.getElementById('c');
@@ -30,4 +42,5 @@ const pinned = isTier(params.get('gfx'));
 let gfx = settingsFor(startTier(gpuName(renderer.getContext())));
 const governor = new FrameGovernor();
+const gfxListeners = [];
 const samplesFor = (s) => (s.antialias ? 4 : 0);
 // ?slow=20 adds 20 ms of busy work a frame: a slower machine, to watch the tiers step down.
@@ -125,4 +138,5 @@ function setGfx(next) {
   resize();
   governor.reset(performance.now());
+  for (const fn of gfxListeners) fn(gfx);
 }
 
@@ -134,4 +148,8 @@ function stepDown() {
 }
 
+// The low tiers drop the physical materials' costly layers.
+setLeanMaterials(!gfx.richMaterials, scene);
+gfxListeners.push((s) => setLeanMaterials(!s.richMaterials, scene));
+
 // A hidden tab gets no frames; judge again from scratch when it comes back.
 document.addEventListener('visibilitychange', () => {
@@ -164,5 +182,5 @@ renderer.setAnimationLoop(() => {
     `draws/frame  ${renderer.info.render.calls}  (about 14 are bloom and output passes)`,
     `programs     ${programs}${programsBefore === null ? '' : `  (+${programs - programsBefore} since the last theme switch)`}`,
-    `tier         ${gfx.tier}${pinned ? ' (forced by ?gfx)' : ''}  MSAA ${samplesFor(gfx)}x  glow x${gfx.bloomScale}`,
+    `tier         ${gfx.tier}${pinned ? ' (forced by ?gfx)' : ''}  MSAA ${samplesFor(gfx)}x  glow x${gfx.bloomScale}  materials ${gfx.richMaterials ? 'rich' : 'lean'}`,
     `pixel ratio  ${renderer.getPixelRatio().toFixed(2)}`,
     `frame        ${frameMs.toFixed(1)} ms`,
```

Copy the new test with `git checkout step-07 -- test/gfxTier.test.js`.

**Run:** `npm test` (5 pass). Then compare `?gfx=low` with `?gfx=high` and look closely at the cornices and the lamp globes.

**Expect:** on low, the trim loses its sheen and rainbow shimmer and the globes lose their clearcoat gloss. `materials lean` appears in the readout.

**Why:**
- **The `#undef`s win** because three writes its `#define USE_CLEARCOAT` lines in front of the shader text when it builds the program. They come after the defines, so they switch the layers off.
- **The material's settings never change**, so turning lean off brings the full look straight back.
- **`customProgramCacheKey`** puts `lean` or `rich` into the program key, so both versions can be cached side by side.
- **`needsUpdate`** makes each material look up its program again on its next draw.
- **It is patched once on the prototype** and runs before anything compiles, so every `MeshPhysicalMaterial` gets it, including ones made later.

### Step 08: join the static street (tag `step-08`)

**Type:**
- A new file, `src/mergeStatic.js`. The loop and the `joinable` rules are the part to type.

```js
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
```

- Copy the tests with `git checkout step-08 -- test/mergeStatic.test.js`.
- Call it from `src/main.js`:

```diff
--- a/src/main.js
+++ b/src/main.js
@@ -10,4 +10,5 @@ import { buildPetals } from './petals.js';
 import { buildCrown } from './crown.js';
 import { installHaze, setHaze } from './haze.js';
+import { mergeStatic } from './mergeStatic.js';
 import {
   FrameGovernor,
@@ -59,4 +60,7 @@ controls.enableDamping = true;
 const sky = buildSky(scene);
 const street = buildStreet(scene);
+// The street never moves: join its pieces into one mesh per material.
+// ?merge=off keeps them apart, to compare.
+const joined = params.get('merge') === 'off' ? { joined: 0, into: 0 } : mergeStatic(street.group, { deep: true });
 // Watch Town calls this every frame, as the sky changes with the time of night.
 setHaze({ horizon: sky.horizon, mid: sky.mid, top: sky.top, moon: sky.moonColor, moonDir: sky.moonDir });
@@ -181,4 +185,5 @@ renderer.setAnimationLoop(() => {
   hud.textContent = [
     `draws/frame  ${renderer.info.render.calls}  (about 14 are bloom and output passes)`,
+    `joined       ${joined.joined} street meshes into ${joined.into}`,
     `programs     ${programs}${programsBefore === null ? '' : `  (+${programs - programsBefore} since the last theme switch)`}`,
     `tier         ${gfx.tier}${pinned ? ' (forced by ?gfx)' : ''}  MSAA ${samplesFor(gfx)}x  glow x${gfx.bloomScale}  materials ${gfx.richMaterials ? 'rich' : 'lean'}`,
```

**Run:** `npm test` (8 pass), then reload. Compare with `?merge=off`.

**Expect:**
- `draws/frame` drops from about 190 to about 29.
- The readout says `joined 205 street meshes into 9`.
- The picture is the same.

**Why:**
- **Each joined mesh is one draw.** The geometry is baked into the root's space (`toRoot × matrixWorld`), so every piece stays where it was.
- **Pieces are grouped** by material, shadow flags, render order, whether they have an index, and their attribute layout. `mergeGeometries` needs matching attributes.
- **What is never joined:**
  - transparent pieces, which three sorts back to front, one by one;
  - anything that moves, hides or is looked up later (pass it in `keep`);
  - mirrored pieces (`determinant() < 0`), which would turn inside out once baked.
- **The cost:** one big bounding box, so the camera can no longer skip pieces that are off screen one by one; the geometry copied once at load; and no showing or hiding pieces one at a time. For a street that never moves, that trade is easily worth it.

### Step 09: warm every theme's shaders (tag `step-09`)

**Type** in `src/main.js`:

```diff
--- a/src/main.js
+++ b/src/main.js
@@ -152,7 +152,49 @@ function stepDown() {
 }
 
-// The low tiers drop the physical materials' costly layers.
+/**
+ * Build shaders ahead of time, the way the scene is really drawn. Two things
+ * decide which program a material needs besides the material itself:
+ * - the render target: drawing into the composer's target means linear
+ *   output and no tone mapping (the output pass does both), drawing to the
+ *   canvas means sRGB and tone mapping. Compile against the wrong one and
+ *   the programs are for a target nothing draws to.
+ * - the lights: compile() visits every material, hidden or not, but only
+ *   the lights that are visible. So warm each theme with its own lights on.
+ */
+function warm(root = scene) {
+  const target = renderer.getRenderTarget();
+  renderer.setRenderTarget(composer.readBuffer);
+  try {
+    // Without parallel compiling the browser builds them one by one anyway;
+    // plain compile() does the same without three's warning each time.
+    if (!renderer.extensions.has('KHR_parallel_shader_compile')) {
+      renderer.compile(root, camera, scene);
+      return Promise.resolve();
+    }
+    // Starts every program now (the settings are read here, so restoring the
+    // target below is safe) and resolves once the GPU driver has them all.
+    return renderer.compileAsync(root, camera, scene).catch(() => {});
+  } finally {
+    renderer.setRenderTarget(target);
+  }
+}
+
+function warmThemes() {
+  const saved = Object.values(themes).map((g) => [g, g.visible]);
+  for (const id of Object.keys(themes)) {
+    for (const [k, g] of Object.entries(themes)) g.visible = k === id;
+    warm();
+  }
+  for (const [g, v] of saved) g.visible = v;
+}
+// After the first frame, which builds what is on screen first.
+requestAnimationFrame(() => warmThemes());
+
+// The low tiers drop the physical materials' costly layers; lean and rich
+// are different programs, so warm again after a change.
 setLeanMaterials(!gfx.richMaterials, scene);
-gfxListeners.push((s) => setLeanMaterials(!s.richMaterials, scene));
+gfxListeners.push((s) => {
+  if (setLeanMaterials(!s.richMaterials, scene)) warmThemes();
+});
 
 // A hidden tab gets no frames; judge again from scratch when it comes back.
```

**Run:** reload, wait a second, then press **Dusk**.

**Expect:** `programs` at the start is higher (about 25, against about 17 before), and the switch shows `+0 since the last theme switch`.

**Why:**
- **`renderer.compile(scene, camera)` builds programs for every material, hidden or not, but takes its lights only from visible objects.** Showing all themes at once would compile for a light count no theme has. That was the old warm-up's bug. So each theme is shown in turn with its own lights.
- **The render target decides the output.** Drawing into the composer's target means linear colour and no tone mapping (the output pass does both), while drawing to the canvas means sRGB and tone mapping. Compiled with the canvas as the target, every program would be for a target nothing draws to.
- **`compileAsync`** lets the browser compile in parallel when the `KHR_parallel_shader_compile` extension exists. Without it the work is serial anyway, and plain `compile()` avoids a warning each time.
- **Restoring the old target right away is safe:** the settings are read when compiling starts.
- **It runs after the first frame**, so what is on screen gets built first. After a change to lean materials it runs again, because lean and rich are separate programs.

## Checkpoints

| Tag | State |
|---|---|
| `step-01` | the street before the audit |
| `step-02` | sky-coloured haze |
| `step-03` | GPU petals |
| `step-04` | one-shape moon |
| `step-05` | matte crown in one mesh |
| `step-06` | quality tiers, frame governor, tests |
| `step-07` | lean physical materials |
| `step-08` | static meshes joined by material |
| `step-09` | per-theme warm-up (same as `main`) |

Useful commands:

```powershell
git diff step-03 step-04                 # everything one step changed
git diff my-work step-05 -- src/crown.js # your version against the reference
git checkout step-06 -- src/gfxTier.js   # drop one finished file into your branch
git switch -c try-08 step-08             # start fresh from any step
```

## Break it

Predict each result before you run it, then undo the change with `git checkout -- <file>`.

1. **Match the sky exactly.** In `src/haze.js`, change `mix( 0.55, 1.0, ...)` to `mix( 0.0, 1.0, ...)`.
   - *Predict:* what happens to the far towers, and to the colour of the fog on the street?
   - *Result:* the towers melt into the horizon, and the street's fog turns pinker and brighter.
   - *Why:* this is the trade-off behind the 0.55 anchor. Watch Town chose to keep its tuned brightness.
2. **Install the haze too late.** On `step-02`, with experiment 1's change still in, replace the `installHaze()` line in `src/main.js` with `requestAnimationFrame(() => requestAnimationFrame(() => installHaze()));`.
   - *Predict:* do the towers dissolve? What happens when you press Dusk?
   - *Result:* no haze at first. After the switch the towers dissolve, but the lit windows keep plain fog.
   - *Why:* the first programs were built from the old chunks and are reused while their key holds. The switch changes the light count, which is part of every lit material's key, so those are rebuilt from the edited chunks. Unlit windows don't depend on lights and keep their program.
   - From `step-09` on it never shows at all, because the warm-up has built every program before the late install.
3. **Copy the array.** In `src/haze.js`, change `{ value: HAZE }` to `{ value: Array.from(HAZE) }`.
   - *Predict:* the haze still updates from `setHaze`, doesn't it?
   - *Result:* it looks exactly like `?haze=off`.
   - *Why:* three copies a plain array for each material (`slice()`). `ShaderLib` held a copy made at install time, which was all zeros, so the guard returns the plain fog colour. `setHaze` writes into a typed array nobody reads.
4. **Warm the wrong way.** On `step-09`:
   - (a) Comment out `renderer.setRenderTarget(composer.readBuffer);`. *Result:* `programs` starts at about 33 instead of 25, and Dusk shows `+3` again. Eight programs were built for the canvas, which nothing draws to.
   - (b) Undo (a), then call `warm()` in place of `warmThemes()`. *Result:* `+3` again. Only the current theme's lights were compiled.

## Exercises

Reference solutions are on the `solutions` branch. Try first, then compare with `git diff main solutions`.

1. **Gusts.** Hold W to push the falling petals sideways.
   - Hint: add a `uWind` uniform. A petal that has fallen further should have been pushed further (`f * span`). Ease toward the target on the CPU so a gust builds and dies down.
2. **A storm theme.** Add a third theme whose light is a kind no other theme has, a `SpotLight`, with its own button. Check that the first switch to it shows `+0`.
   - Question: what did you have to change in the warm-up?
3. **One live window.** Make one window flicker while the rest of the street stays joined.
   - Hint: it needs its own material, and it needs to stay out of the join. Work out why each one alone is not enough.

## Map back to Watch Town

Paths are in johnbora/watch-town at commit `9d6c5ad` (the merge of pull request 2).

| Step | Lab | Watch Town |
|---|---|---|
| 02 Haze | `src/haze.js`, `src/main.js` (`installHaze`, `setHaze`) | `src/scene/haze.js`. `installHaze()` at `src/scene/renderer.js:25`. `updateHaze()` every frame at `src/scene/weather.js:418` |
| 03 Petals | `src/petals.js` | `src/scene/weather.js:244-340` (`leafPoints`). Colours per theme in `setTheme` |
| 04 Moon | `src/sky.js` | `src/scene/weather.js:105-165`. Its aura colours come from the sky uniforms |
| 05 Crown | `src/crown.js` | `buildCrown` at `src/scene/town.js:273`. Clumps and the moved light in `buildSakuraProps`, `src/scene/town.js:318-413` |
| 06 Tiers | `src/gfxTier.js`, `src/main.js` | `src/scene/gfxTier.js:1-160`. Wiring in `src/scene/renderer.js:50-110`. `setGfx` and `stepDown` at `:204`, the governor in the frame loop at `:246`. Ported from xhonibora.com's `src/lib/gfx-tier.ts` |
| 07 Lean | `src/gfxTier.js` (end) | `src/scene/gfxTier.js:169-194`. `src/main.js:36` and `:133`. `src/scene/lampLight.js:142` chains its own cache key onto the lean key |
| 08 Joining | `src/mergeStatic.js` | `src/scene/mergeStatic.js`. Called at `src/scene/town.js:1707` and `:1709` (the theatre, keeping its doors), `src/scene/lamps.js:407`, and `src/scene/stormwindViaduct.js:509` (keeping the ring, doors and boats) |
| 09 Warm-up | `warm`, `warmThemes` in `src/main.js` | `warm()` at `src/scene/renderer.js:181`. `warmThemes` at `src/main.js:206`. First run once the reflections exist, at `src/main.js:113-123` |

Watch Town has more to switch per theme than the lab. Stormwind swaps the whole street for a separate model, which is warmed again when it finishes loading (`src/main.js:80`). The reflections are part of every glossy material's key, which is why the first warm-up waits for them.

## Part B: the deploy updates (no code to write)

Along with the code, the same session changed how watch.xhonibora.com is served. To check each layer from your PC, run:

```powershell
pwsh ./scripts/check-domain.ps1          # or: pwsh ./scripts/check-domain.ps1 -Flush
```

The script asks, in order:
1. your computer's DNS cache;
2. your router or ISP's resolver;
3. Cloudflare's public resolver (over HTTPS);
4. how long the zone lets resolvers keep a "no such name" answer;
5. the site itself, and its certificate.

**B1. Vercel linked to GitHub.**
- The Vercel project builds from johnbora/watch-town. A push to `main` becomes the production deployment at watch.xhonibora.com. A pull request's branch gets a preview deployment, and Vercel's bot comments its address on the pull request.
- An "ignore build step" command runs before each build. If it exits 0 the build is skipped; if it exits 1 the build goes ahead. It skips anything pushed from a repository other than watch-town, which is why the push that retired the old TimerTownNotion repo shows as CANCELED, not deployed.
- In outline the command is: `if [ "$VERCEL_GIT_REPO_SLUG" != "watch-town" ]; then exit 0; fi; exit 1`.
- Check: the Deployments tab in Vercel, or the "Vercel" status on a pull request.

**B2. The DNS record.**
- In Squarespace's DNS settings, a CNAME's *name* is the label in front of the domain. A record named `watch-town` makes `watch-town.xhonibora.com`, so the record had to be named `watch` to make `watch.xhonibora.com`.
- Its value is the target Vercel gives, of the form `<id>.vercel-dns-017.com`.
- Check: step 3 of the script shows `watch.xhonibora.com CNAME <id>.vercel-dns-017.com` followed by two `A` addresses.

**B3. The certificate.**
- Vercel gets a free certificate for a domain once the domain's DNS points at Vercel. Here the record came after the domain was added, so the certificate was requested again by hand.
- Check: step 5 prints `server: Vercel`, a `strict-transport-security` header, and the certificate's subject (`CN=watch.xhonibora.com`), issuer and expiry date.

**B4. "This site can't be reached: DNS_PROBE_FINISHED_NXDOMAIN".**
- *What happened:* the browser asked for `watch.xhonibora.com` while the only record was still `watch-town`. The answer was NXDOMAIN, "no such name", and **a "no such name" answer is cached too**:
  - resolvers keep it for up to the SOA record's last field, 3600 seconds for xhonibora.com (RFC 2308);
  - Windows keeps it for up to 15 minutes;
  - Chrome keeps its own host cache on top of both.
- *How to read the script:* if step 3 (public resolver) finds the name but step 1 or 2 says it doesn't exist, the record is fine and a cache is stale.
- *The fix:*
  - Run the script with `-Flush`, which is the same as `ipconfig /flushdns`.
  - Clear Chrome's cache at `chrome://net-internals/#dns`, **Clear host cache**.
  - If your router or ISP is the stale one, wait out the minutes from step 4, or try another network.
