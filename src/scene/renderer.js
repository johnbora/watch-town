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
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PEARL_PALETTE.bg);
  scene.fog = new THREE.FogExp2(PEARL_PALETTE.bg, 0.019);

  // Bake procedural Nocturnal Pearlescent IBL environment map
  const envTex = buildPearlescentEnvironment(renderer);
  scene.environment = envTex;

  const width = canvas.clientWidth || window.innerWidth;
  const height = canvas.clientHeight || window.innerHeight;

  const camera = new THREE.PerspectiveCamera(42, width / Math.max(1, height), 0.1, 180);
  camera.position.set(-2.6, 4.4, 18.6);

  renderer.setSize(width, height, false);

  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.56,
    0.52,
    0.82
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

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    applyCameraProjection(w, h);
    renderer.setSize(w, h, false);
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
    capturePNG,
    dispose,
  };
}
