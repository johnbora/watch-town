import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildSky } from './sky.js';
import { buildStreet } from './street.js';
import { buildPetals } from './petals.js';
import { buildCrown } from './crown.js';
import { installHaze, setHaze } from './haze.js';
import { mergeStatic } from './mergeStatic.js';
import {
  FrameGovernor,
  gpuName,
  installLeanMaterials,
  isTier,
  lowerTier,
  pixelRatioFor,
  rememberTier,
  setLeanMaterials,
  settingsFor,
  startTier,
} from './gfxTier.js';

// Before anything compiles: every fogged material is built with the new chunks.
// ?haze=off keeps plain fog, to compare.
if (new URLSearchParams(location.search).get('haze') !== 'off') installHaze();
installLeanMaterials();

const canvas = document.getElementById('c');
const hud = document.getElementById('hud');
const params = new URLSearchParams(location.search);

// No MSAA on the canvas: the scene is drawn into the composer's target, so
// the canvas only ever receives one full-screen copy. Edge smoothing lives
// on that target instead (samples below).
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.0;

const pinned = isTier(params.get('gfx'));
let gfx = settingsFor(startTier(gpuName(renderer.getContext())));
const governor = new FrameGovernor();
const gfxListeners = [];
const samplesFor = (s) => (s.antialias ? 4 : 0);
// ?slow=20 adds 20 ms of busy work a frame: a slower machine, to watch the tiers step down.
const slowMs = Number(params.get('slow')) || 0;
// The composer draws several passes a frame: count all of them, reset by hand.
renderer.info.autoReset = false;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x000000, 0.022);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 600);
camera.position.set(0, 2.2, 16);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 4.5, 0);
controls.enableDamping = true;

const sky = buildSky(scene);
const street = buildStreet(scene);
// The street never moves: join its pieces into one mesh per material.
// ?merge=off keeps them apart, to compare.
const joined = params.get('merge') === 'off' ? { joined: 0, into: 0 } : mergeStatic(street.group, { deep: true });
// Watch Town calls this every frame, as the sky changes with the time of night.
setHaze({ horizon: sky.horizon, mid: sky.mid, top: sky.top, moon: sky.moonColor, moonDir: sky.moonDir });

// Lights every theme has.
const hemi = new THREE.HemisphereLight(0xb2c8e8, 0x1e2030, 0.6);
const moonLight = new THREE.DirectionalLight(0xf6f8ff, 1.0);
moonLight.position.copy(sky.moonDir).multiplyScalar(50);
scene.add(hemi, moonLight);

// Each theme is a group with its own props and, as in Watch Town, its own lights.
const themes = { festival: new THREE.Group(), dusk: new THREE.Group() };
for (const [id, g] of Object.entries(themes)) {
  g.name = id;
  scene.add(g);
}
const crown = buildCrown(themes.festival);
const petals = buildPetals(themes.festival);
const lantern = new THREE.PointLight(0xffc27a, 6, 12, 2);
lantern.position.set(5, 3, 1);
themes.festival.add(lantern);

const composer = new EffectComposer(
  renderer,
  new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: samplesFor(gfx) })
);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.6, 0.8);
// The glow is blurry anyway: on the lower tiers, work it out on fewer pixels.
const bloomSetSize = bloom.setSize.bind(bloom);
bloom.setSize = (w, h) =>
  bloomSetSize(Math.max(2, Math.round(w * gfx.bloomScale)), Math.max(2, Math.round(h * gfx.bloomScale)));
composer.addPass(bloom);
composer.addPass(new OutputPass());

let theme = themes[params.get('theme')] ? params.get('theme') : 'festival';
let programsBefore = null;
function setTheme(id) {
  theme = id;
  for (const [k, g] of Object.entries(themes)) g.visible = k === id;
  for (const b of document.querySelectorAll('[data-theme]')) {
    b.setAttribute('aria-pressed', String(b.dataset.theme === id));
  }
}
document.getElementById('themes').addEventListener('click', (e) => {
  const id = e.target.closest('[data-theme]')?.dataset.theme;
  if (!id || id === theme) return;
  programsBefore = renderer.info.programs.length;
  setTheme(id);
});
setTheme(theme);

function resize() {
  const w = innerWidth;
  const h = innerHeight;
  const pr = pixelRatioFor(gfx, w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  composer.setPixelRatio(pr);
  composer.setSize(w, h);
}
addEventListener('resize', resize);
resize();

/** Switch tier: pixels, edge smoothing, glow buffer size. */
function setGfx(next) {
  const prev = gfx;
  gfx = next;
  if (samplesFor(prev) !== samplesFor(next)) {
    // A render target's sample count is fixed when it is created on the GPU:
    // change it, then drop the GPU copy so the next draw rebuilds it.
    for (const rt of [composer.renderTarget1, composer.renderTarget2]) {
      rt.samples = samplesFor(next);
      rt.dispose();
    }
  }
  resize();
  governor.reset(performance.now());
  for (const fn of gfxListeners) fn(gfx);
}

function stepDown() {
  const next = lowerTier(gfx.tier);
  if (!next) return;
  rememberTier(next);
  setGfx(settingsFor(next));
}

/**
 * Build shaders ahead of time, the way the scene is really drawn. Two things
 * decide which program a material needs besides the material itself:
 * - the render target: drawing into the composer's target means linear
 *   output and no tone mapping (the output pass does both), drawing to the
 *   canvas means sRGB and tone mapping. Compile against the wrong one and
 *   the programs are for a target nothing draws to.
 * - the lights: compile() visits every material, hidden or not, but only
 *   the lights that are visible. So warm each theme with its own lights on.
 */
function warm(root = scene) {
  const target = renderer.getRenderTarget();
  renderer.setRenderTarget(composer.readBuffer);
  try {
    // Without parallel compiling the browser builds them one by one anyway;
    // plain compile() does the same without three's warning each time.
    if (!renderer.extensions.has('KHR_parallel_shader_compile')) {
      renderer.compile(root, camera, scene);
      return Promise.resolve();
    }
    // Starts every program now (the settings are read here, so restoring the
    // target below is safe) and resolves once the GPU driver has them all.
    return renderer.compileAsync(root, camera, scene).catch(() => {});
  } finally {
    renderer.setRenderTarget(target);
  }
}

function warmThemes() {
  const saved = Object.values(themes).map((g) => [g, g.visible]);
  for (const id of Object.keys(themes)) {
    for (const [k, g] of Object.entries(themes)) g.visible = k === id;
    warm();
  }
  for (const [g, v] of saved) g.visible = v;
}
// After the first frame, which builds what is on screen first.
requestAnimationFrame(() => warmThemes());

// The low tiers drop the physical materials' costly layers; lean and rich
// are different programs, so warm again after a change.
setLeanMaterials(!gfx.richMaterials, scene);
gfxListeners.push((s) => {
  if (setLeanMaterials(!s.richMaterials, scene)) warmThemes();
});

// A hidden tab gets no frames; judge again from scratch when it comes back.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) governor.reset(performance.now());
});
governor.reset(performance.now());

const clock = new THREE.Clock();
let last = performance.now();
let frameMs = 16.7;
renderer.setAnimationLoop(() => {
  const now = performance.now();
  const frame = now - last;
  frameMs += (frame - frameMs) * 0.05;
  last = now;
  const dt = Math.min(clock.getDelta(), 0.1);
  const started = performance.now();
  while (performance.now() - started < slowMs);

  controls.update();
  sky.update(camera);
  if (themes.festival.visible) petals.update(dt, clock.elapsedTime);

  renderer.info.reset();
  composer.render();
  if (!pinned && governor.push(now, frame, performance.now() - started)) stepDown();

  const programs = renderer.info.programs.length;
  hud.textContent = [
    `draws/frame  ${renderer.info.render.calls}  (about 14 are bloom and output passes)`,
    `joined       ${joined.joined} street meshes into ${joined.into}`,
    `programs     ${programs}${programsBefore === null ? '' : `  (+${programs - programsBefore} since the last theme switch)`}`,
    `tier         ${gfx.tier}${pinned ? ' (forced by ?gfx)' : ''}  MSAA ${samplesFor(gfx)}x  glow x${gfx.bloomScale}  materials ${gfx.richMaterials ? 'rich' : 'lean'}`,
    `pixel ratio  ${renderer.getPixelRatio().toFixed(2)}`,
    `frame        ${frameMs.toFixed(1)} ms`,
  ].join('\n');
});

// For poking at from the browser console.
window.lab = { THREE, renderer, scene, camera, controls, composer, street, crown };
