import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { PEARL_PALETTE } from './materials.js';
import { createThemeEnvironment } from './environment.js';
import { FinishShader, guardBloom } from './finish.js';

export function createRenderer(canvas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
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

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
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

  const camera = new THREE.PerspectiveCamera(42, width / Math.max(1, height), 0.1, 180);
  camera.position.set(-2.6, 4.4, 18.6);

  renderer.setSize(width, height, false);

  // WebGL2 MSAA (4x samples) HalfFloat render target for EffectComposer!
  // Without this, EffectComposer disables hardware antialiasing and causes jagged edges.
  const isWebGL2 = renderer.capabilities.isWebGL2;
  const rtParams = {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    samples: isWebGL2 ? 4 : 0,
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

    const curDpr = Math.min(window.devicePixelRatio || 1, 2);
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
      rafId = requestAnimationFrame(tick);
    } else if (paused && rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }
  document.addEventListener('visibilitychange', onVisibilityChange);

  /**
   * Pre-compiles shaders for all theme prop groups up front so switching
   * themes never stalls the main thread with synchronous gl.compileShader calls.
   */
  function precompileGroups(groupsToWarm = []) {
    const prevStates = groupsToWarm.map((g) => g.visible);
    for (const g of groupsToWarm) g.visible = true;
    try {
      renderer.compile(scene, camera);
    } catch {
      // Ignore if context lost
    }
    for (let i = 0; i < groupsToWarm.length; i++) {
      groupsToWarm[i].visible = prevStates[i];
    }
  }

  function tick(now) {
    if (disposed || paused) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(tick);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    const elapsed = now / 1000;

    for (const fn of updateCallbacks) {
      fn(dt, elapsed);
    }

    // Grain that moves, so it reads as film rather than a dirty screen.
    finishPass.uniforms.uSeed.value = (finishPass.uniforms.uSeed.value + 17.13) % 997;
    composer.render();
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
    precompileGroups,
    capturePNG,
    dispose,
  };
}
