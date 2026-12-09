import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { PEARL_PALETTE, buildPearlescentEnvironment } from './materials.js';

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
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;

  // Enable soft PCF shadows from a single clean directional key/moon light
  // for grounded, clear, architectural depth without cartoonish flatness.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PEARL_PALETTE.bg);
  scene.fog = new THREE.FogExp2(PEARL_PALETTE.bg, 0.017);

  // Bake procedural Nocturnal Pearlescent + Studio-Strip IBL environment map
  const envTex = buildPearlescentEnvironment(renderer);
  scene.environment = envTex;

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
  // Restrained, high-threshold bloom so glowing lanterns softly kiss highlights without whiteout glare
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.22,
    0.34,
    0.96
  );
  const outputPass = new OutputPass();

  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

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

    composer.render();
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
    envTex.dispose();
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
