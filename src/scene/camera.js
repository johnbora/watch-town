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
};

// Exterior framing tailored to sit squarely inside the upper-center window opening of each Lofi Study room.
// Shifting target.x right of theaterX (2.5) places the marquee, clock, and street lamps in the open
// left-center gap of the window — 100% clear of the character seated on the right!
const LOFI_WINDOW_VIEWS = {
  pearlescent: {
    pos: new THREE.Vector3(0.4, 5.1, 21.8),
    target: new THREE.Vector3(3.3, 2.0, -1.8),
    fov: 44,
  },
  christmas: {
    pos: new THREE.Vector3(0.2, 5.2, 22.2),
    target: new THREE.Vector3(3.2, 2.1, -1.8),
    fov: 45,
  },
  halloween: {
    pos: new THREE.Vector3(0.4, 5.1, 22.0),
    target: new THREE.Vector3(3.3, 2.1, -1.8),
    fov: 44,
  },
  sakura: {
    pos: new THREE.Vector3(0.4, 5.1, 21.8),
    target: new THREE.Vector3(3.3, 2.0, -1.8),
    fov: 44,
  },
  fontaine: {
    // Frames Opera Epiclese cobalt dome, full clock, theater marquee, and lamps cleanly inside the gold arch
    pos: new THREE.Vector3(-13.8, 9.8, 21.4),
    target: new THREE.Vector3(3.0, 2.7, -1.6),
    fov: 40,
  },
  stardew: {
    // Frames Community Center Junimo Star clock, Red Barn, Silo, and marquee cleanly left of the farmer
    pos: new THREE.Vector3(-12.2, 8.9, 21.8),
    target: new THREE.Vector3(3.1, 2.5, -1.6),
    fov: 41,
  },
  stormwind: {
    // Frames Wizard's Sanctum turret on left + full Stormwind Theater clock, marquee & spire clear of Jaina
    pos: new THREE.Vector3(0.6, 5.6, 23.0),
    target: new THREE.Vector3(3.2, 2.3, -2.0),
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
  let inLofiWindow = false;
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

  function applyPose(pos, target, fov, animate = true) {
    if (camTween) {
      camTween.kill();
      camTween = null;
    }
    const dur = animate && !isReducedMotion() ? 0.9 : 0;
    if (dur === 0) {
      camera.position.copy(pos);
      controls.target.copy(target);
      camera.fov = fov;
      camera.updateProjectionMatrix();
      controls.update();
      return;
    }
    camTween = gsap.timeline();
    camTween
      .to(camera.position, { x: pos.x, y: pos.y, z: pos.z, duration: dur, ease: 'power2.inOut' }, 0)
      .to(controls.target, { x: target.x, y: target.y, z: target.z, duration: dur, ease: 'power2.inOut' }, 0)
      .to(camera, { fov, duration: dur, ease: 'power2.inOut', onUpdate: () => camera.updateProjectionMatrix() }, 0);
  }

  function setLofiWindowView(themeId, animate = true) {
    inLofiWindow = true;
    followMode = false;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 0;
    controls.minAzimuthAngle = -0.45;
    controls.maxAzimuthAngle = 0.45;
    controls.minDistance = 8.0;
    controls.maxDistance = 28.0;

    const view = LOFI_WINDOW_VIEWS[themeId] || LOFI_WINDOW_VIEWS.pearlescent;
    applyPose(view.pos, view.target, view.fov, animate);
  }

  function setPreset(name, animate = true) {
    inLofiWindow = false;
    activePreset = name || 'street';
    controls.minAzimuthAngle = -Infinity;
    controls.maxAzimuthAngle = Infinity;
    controls.minDistance = 4.2;
    controls.maxDistance = 62;

    if (activePreset === 'follow') {
      followMode = true;
      controls.autoRotate = false;
      const bpos = getBartholomewPos?.();
      if (bpos) {
        applyPose(
          new THREE.Vector3(bpos.x + 0.8, 2.8, 7.0),
          new THREE.Vector3(bpos.x, 1.4, -1.1),
          42,
          animate
        );
      }
      return;
    }

    followMode = false;
    const preset = PRESETS[activePreset] || PRESETS.street;
    controls.autoRotate = !isReducedMotion() && desiredAutoOrbit > 0.01;
    controls.autoRotateSpeed = desiredAutoOrbit * 1.4;
    applyPose(preset.pos, preset.target, preset.fov || 42, animate);
  }

  function setAutoOrbit(speed, animate = true) {
    const s = Math.max(0, Math.min(3, Number(speed) || 0));
    desiredAutoOrbit = s;
    if (isReducedMotion() || s <= 0.01 || inLofiWindow || followMode) {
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
    if (followMode && !inLofiWindow && !userDragging && !camTween) {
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

  return { controls, setPreset, setLofiWindowView, setAutoOrbit, tick };
}
