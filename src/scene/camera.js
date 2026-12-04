import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import gsap from 'gsap';

const isReducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const PRESETS = {
  street: {
    pos: new THREE.Vector3(-2.6, 4.4, 18.8),
    target: new THREE.Vector3(-2.2, 3.1, -1.6),
    fov: 42,
  },
  isometric: {
    // True 45-degree corner isometric diorama view framing full domes, corner wing, plaza fountain, and aqueduct
    pos: new THREE.Vector3(-28.5, 22.0, 28.5),
    target: new THREE.Vector3(1.4, 4.2, 0.2),
    fov: 27,
  },
  marquee: {
    pos: new THREE.Vector3(2.5, 3.65, 9.4),
    target: new THREE.Vector3(2.5, 3.45, -1.8),
    fov: 42,
  },
  'birds-eye': {
    pos: new THREE.Vector3(-3.2, 14.2, 17.6),
    target: new THREE.Vector3(-2.0, 1.5, -2.2),
    fov: 42,
  },
  lofi: {
    // Wider cozy interior framing inside Jaina's Stormwind study showing left Alliance banner/ship,
    // Jaina + Frost Staff, hovering spellbook, Water Elemental, right bookshelf, and live Stormwind outside!
    pos: new THREE.Vector3(0.28, 5.1, 19.3),
    target: new THREE.Vector3(0.22, 4.92, 11.4),
    fov: 44,
  },
};

export function createCameraController(camera, domElement, getBartholomewPos) {
  const controls = new OrbitControls(camera, domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 4.2;
  controls.maxDistance = 62;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.minPolarAngle = 0.16;
  controls.panSpeed = 0.7;
  controls.rotateSpeed = 0.65;
  controls.target.copy(PRESETS.street.target);
  camera.position.copy(PRESETS.street.pos);
  controls.update();

  let activePreset = 'street';
  let followMode = false;
  let camTween = null;
  let userDragging = false;
  let desiredAutoOrbit = 0;

  controls.addEventListener('start', () => {
    userDragging = true;
    if (camTween) {
      camTween.kill();
      camTween = null;
    }
  });
  controls.addEventListener('end', () => {
    userDragging = false;
  });

  function setPreset(name, animate = true) {
    activePreset = name || 'street';
    if (camTween) {
      camTween.kill();
      camTween = null;
    }

    if (activePreset === 'follow') {
      followMode = true;
      const bpos = getBartholomewPos?.();
      if (bpos) {
        const dur = animate && !isReducedMotion() ? 0.9 : 0;
        camTween = gsap.timeline();
        camTween
          .to(camera.position, { x: bpos.x + 0.8, y: 2.8, z: 7.0, duration: dur, ease: 'power2.inOut' }, 0)
          .to(controls.target, { x: bpos.x, y: 1.4, z: -1.1, duration: dur, ease: 'power2.inOut' }, 0)
          .to(camera, { fov: 42, duration: dur, ease: 'power2.inOut', onUpdate: () => camera.updateProjectionMatrix() }, 0);
      }
      return;
    }

    followMode = false;
    const preset = PRESETS[activePreset] || PRESETS.street;
    const targetFov = preset.fov || 42;
    const isLofi = activePreset === 'lofi';

    // Keep camera comfortably inside the study walls when in Lofi Study mode
    controls.autoRotate = !isLofi && !isReducedMotion() && desiredAutoOrbit > 0.01;
    controls.minAzimuthAngle = isLofi ? -0.35 : -Infinity;
    controls.maxAzimuthAngle = isLofi ? 0.35 : Infinity;
    controls.minDistance = isLofi ? 4.5 : 4.2;
    controls.maxDistance = isLofi ? 10.5 : 62;

    const dur = animate && !isReducedMotion() ? 0.95 : 0;
    if (dur === 0) {
      camera.position.copy(preset.pos);
      controls.target.copy(preset.target);
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
      controls.update();
      return;
    }

    camTween = gsap.timeline();
    camTween
      .to(camera.position, { x: preset.pos.x, y: preset.pos.y, z: preset.pos.z, duration: dur, ease: 'power2.inOut' }, 0)
      .to(controls.target, { x: preset.target.x, y: preset.target.y, z: preset.target.z, duration: dur, ease: 'power2.inOut' }, 0)
      .to(camera, { fov: targetFov, duration: dur, ease: 'power2.inOut', onUpdate: () => camera.updateProjectionMatrix() }, 0);
  }

  function setAutoOrbit(speed, animate = true) {
    const s = Math.max(0, Math.min(3, Number(speed) || 0));
    desiredAutoOrbit = s;
    if (isReducedMotion() || s <= 0.01 || activePreset === 'lofi') {
      controls.autoRotate = false;
      controls.autoRotateSpeed = 0;
      return;
    }
    controls.autoRotate = true;
    const targetSpeed = s * 1.4;
    if (animate) gsap.to(controls, { autoRotateSpeed: targetSpeed, duration: 0.4, ease: 'power2.out' });
    else controls.autoRotateSpeed = targetSpeed;
  }

  function tick(dt) {
    if (followMode && !userDragging && !camTween) {
      const bpos = getBartholomewPos?.();
      if (bpos) {
        const lerpAlpha = isReducedMotion() ? 1 : Math.min(1, dt * 3.2);
        const dx = bpos.x - controls.target.x;
        controls.target.x += dx * lerpAlpha;
        controls.target.y += (1.4 - controls.target.y) * lerpAlpha;
        controls.target.z += (-1.1 - controls.target.z) * lerpAlpha;
        camera.position.x += dx * lerpAlpha;
      }
    }
    controls.update();
  }

  return { controls, setPreset, setAutoOrbit, tick };
}
