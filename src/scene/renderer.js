import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { PEARL_PALETTE } from './materials.js';
import { createThemeEnvironment } from './environment.js';
import { FinishShader, guardBloom } from './finish.js';
import { installHaze } from './haze.js';
import {
  FrameGovernor,
  gpuName,
  installLeanMaterials,
  isTier,
  lowerTier,
  pixelRatioFor,
  rememberTier,
  settingsFor,
  startTier,
} from './gfxTier.js';

export function createRenderer(canvas) {
  // Before any material compiles: fog takes the sky's colour (haze.js), and
  // glossy materials can drop their costly layers on slow machines (gfxTier.js).
  installHaze();
  installLeanMaterials();
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      // The scene is smoothed in the composer's target below; the canvas only
      // ever shows the finished full-screen picture.
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
  } catch (err) {
    return { ok: false, error: err };
  }

  const gl = renderer.getContext();
  if (!gl) {
    renderer.dispose();
    return { ok: false, error: new Error('WebGL context unavailable') };
  }

  // Quality tier: a guess from the graphics chip, a past measurement, or ?gfx= (gfxTier.js).
  const pinned = isTier(new URLSearchParams(location.search).get('gfx'));
  let gfx = settingsFor(startTier(gpuName(gl)));
  const gfxListeners = new Set();
  const governor = new FrameGovernor();
  // Tone mapping happens in the finish pass (finish.js); the scene renders in
  // linear HDR into the composer's target, where three applies none.

  // Enable soft PCF shadows from a single clean directional key/moon light
  // for grounded, clear, architectural depth without cartoonish flatness.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PEARL_PALETTE.bg);
  scene.fog = new THREE.FogExp2(PEARL_PALETTE.bg, 0.017);

  // What glossy surfaces reflect: the theme's sky, moon and tinted studio strips.
  // main.js calls setEnvironment() once the theme is known.
  const themeEnv = createThemeEnvironment(renderer);

  const width = canvas.clientWidth || window.innerWidth;
  const height = canvas.clientHeight || window.innerHeight;
  const dpr = pixelRatioFor(gfx, width, height);
  renderer.setPixelRatio(dpr);

  const camera = new THREE.PerspectiveCamera(42, width / Math.max(1, height), 0.1, 180);
  camera.position.set(-2.6, 4.4, 18.6);

  renderer.setSize(width, height, false);

  // WebGL2 MSAA (4x samples) HalfFloat render target for EffectComposer, so
  // edges are smooth; the lowest tier goes without.
  const isWebGL2 = renderer.capabilities.isWebGL2;
  const samplesFor = (s) => (isWebGL2 && s.antialias ? 4 : 0);
  const rtParams = {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    samples: samplesFor(gfx),
  };
  const renderTarget = new THREE.WebGLRenderTarget(
    Math.max(1, Math.floor(width * dpr)),
    Math.max(1, Math.floor(height * dpr)),
    rtParams
  );

  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(dpr);
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  // Bloom with a soft knee, as on xhonibora.com: light fades into glow over a
  // range instead of popping on at one brightness.
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.3, 0.5, 0.82);
  bloomPass.highPassUniforms.smoothWidth.value = 0.45;
  guardBloom(bloomPass);
  // Lower tiers blur a smaller glow buffer; it is drawn back at full size.
  const bloomSetSize = bloomPass.setSize.bind(bloomPass);
  bloomPass.setSize = (w, h) =>
    bloomSetSize(Math.max(2, Math.round(w * gfx.bloomScale)), Math.max(2, Math.round(h * gfx.bloomScale)));
  // AgX film curve + grade + grain in place of OutputPass's ACES (finish.js).
  const finishPass = new ShaderPass(FinishShader);
  // ?exposure= and ?contrast= in the address override the finish, for tuning.
  const params = new URLSearchParams(location.search);
  if (Number(params.get('exposure'))) finishPass.uniforms.uExposure.value = Number(params.get('exposure'));
  if (Number(params.get('contrast'))) finishPass.uniforms.uContrast.value = Number(params.get('contrast'));

  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(finishPass);

  const updateCallbacks = new Set();
  let rafId = null;
  let lastTime = performance.now();
  let paused = document.hidden;
  let disposed = false;
  let panelOffsetPx = 0;

  function applyCameraProjection(w, h) {
    camera.aspect = w / h;
    if (panelOffsetPx > 0 && w > 760) {
      camera.setViewOffset(w, h, panelOffsetPx * 0.5, 0, w, h);
    } else {
      camera.clearViewOffset();
    }
    camera.updateProjectionMatrix();
  }

  function resize() {
    if (disposed) return;
    const parent = canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    if (w <= 0 || h <= 0) return;

    const curDpr = pixelRatioFor(gfx, w, h);
    renderer.setPixelRatio(curDpr);
    applyCameraProjection(w, h);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(curDpr);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  }

  function setPanelOffset(px) {
    panelOffsetPx = Math.max(0, Number(px) || 0);
    const parent = canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    if (w > 0 && h > 0) applyCameraProjection(w, h);
  }

  window.addEventListener('resize', resize);

  function onVisibilityChange() {
    paused = document.hidden;
    if (!paused && !disposed && rafId === null) {
      lastTime = performance.now();
      governor.reset(lastTime);
      rafId = requestAnimationFrame(tick);
    } else if (paused && rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }
  document.addEventListener('visibilitychange', onVisibilityChange);

  /**
   * Builds the shaders for everything under root in the background
   * (compileAsync), lit by the lights now visible in the scene, so showing it
   * later does not stall a frame. main.js shows each theme's lights in turn.
   */
  function warm(root = scene) {
    // Compile as the scene is really drawn: into the composer's target, which
    // decides the shaders' output colour space. Compiled against the canvas
    // they would be built for a target nothing draws to.
    const target = renderer.getRenderTarget();
    renderer.setRenderTarget(composer.readBuffer);
    try {
      // Without parallel compiling the browser builds them in turn anyway;
      // plain compile() then does the same without three's warning each time.
      if (!renderer.extensions.has('KHR_parallel_shader_compile')) {
        renderer.compile(root, camera, scene);
        return Promise.resolve();
      }
      return renderer.compileAsync(root, camera, scene).catch(() => {});
    } catch {
      // Context lost: nothing to warm.
      return Promise.resolve();
    } finally {
      renderer.setRenderTarget(target);
    }
  }

  /** Switch quality tier: pixels, edge smoothing, glow buffers; listeners do the materials. */
  function setGfx(next) {
    const prev = gfx;
    gfx = next;
    if (samplesFor(prev) !== samplesFor(next)) {
      for (const rt of [composer.renderTarget1, composer.renderTarget2]) {
        rt.samples = samplesFor(next);
        rt.dispose();
      }
    }
    resize();
    for (const fn of gfxListeners) fn(gfx, prev);
    governor.reset(performance.now());
  }

  function stepDown() {
    const next = lowerTier(gfx.tier);
    if (!next) return;
    rememberTier(next);
    setGfx(settingsFor(next));
  }

  function tick(now) {
    if (disposed || paused) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(tick);
    const frameMs = now - lastTime;
    const dt = Math.min(0.05, Math.max(0.001, frameMs / 1000));
    lastTime = now;
    const started = performance.now();
    const elapsed = now / 1000;

    for (const fn of updateCallbacks) {
      fn(dt, elapsed);
    }

    // Grain that moves, so it reads as film rather than a dirty screen.
    finishPass.uniforms.uSeed.value = (finishPass.uniforms.uSeed.value + 17.13) % 997;
    composer.render();

    // Frames running long: step down a tier (not while ?gfx= pins one).
    if (!pinned && governor.push(now, frameMs, performance.now() - started)) stepDown();
  }

  /** Rebuild what glossy surfaces reflect (environment.js). */
  function setEnvironment(desc) {
    if (disposed) return;
    scene.environment = themeEnv.update(desc);
  }


  function start() {
    if (disposed) return;
    resize();
    if (!paused && rafId === null) {
      lastTime = performance.now();
      governor.reset(lastTime);
      rafId = requestAnimationFrame(tick);
    }
  }

  function capturePNG() {
    composer.render();
    return canvas.toDataURL('image/png');
  }

  function dispose() {
    disposed = true;
    if (rafId !== null) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    themeEnv.dispose();
    renderTarget.dispose();
    composer.dispose();
    renderer.dispose();
  }

  return {
    ok: true,
    renderer,
    scene,
    camera,
    composer,
    bloomPass,
    setEnvironment,
    onTick(fn) {
      updateCallbacks.add(fn);
      return () => updateCallbacks.delete(fn);
    },
    start,
    resize,
    setPanelOffset,
    warm,
    getGfx: () => gfx,
    /** fn(settings, previous) after the quality tier changes. */
    onGfxChange(fn) {
      gfxListeners.add(fn);
      return () => gfxListeners.delete(fn);
    },
    capturePNG,
    dispose,
  };
}
