import * as THREE from 'three';
import gsap from 'gsap';
import {
  PEARL_PALETTE,
  obsidianPearlMat,
  champagneBrassMat,
  opalGlassMat,
} from './materials.js';
import { kelvinToHex } from '../ui/format.js';
import { createLampSource } from './lampLight.js';
import { mergeStatic } from './mergeStatic.js';

export const LAMP_COUNT = 10;
const LAMP_START_X = -14.0;
const LAMP_END_X = 5.8;
const LAMP_Z = -0.46;
const EMPTY_IDLE_LAMP_INDEX = 7;

const isReducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function createPearlGlowTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255, 249, 236, 1.0)');
  g.addColorStop(0.24, 'rgba(255, 228, 192, 0.75)');
  g.addColorStop(0.55, 'rgba(225, 196, 224, 0.24)');
  g.addColorStop(0.82, 'rgba(166, 222, 216, 0.09)');
  g.addColorStop(1.0, 'rgba(166, 222, 216, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createConeTexture() {
  const w = 64;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0.0, 'rgba(255, 238, 206, 0.52)');
  g.addColorStop(0.45, 'rgba(236, 210, 225, 0.14)');
  g.addColorStop(1.0, 'rgba(170, 220, 218, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createLamps(scene) {
  const group = new THREE.Group();
  group.name = 'PearlescentLamps';
  scene.add(group);

  const glowTex = createPearlGlowTexture();
  const coneTex = createConeTexture();

  // Sculpted Art Deco Pearlescent Lamp geometries (cleanly below marquee at y = 4.06)
  const baseGeo = new THREE.CylinderGeometry(0.1, 0.19, 0.42, 12);
  const postGeo = new THREE.CylinderGeometry(0.048, 0.078, 2.15, 12);
  const collarGeo = new THREE.TorusGeometry(0.08, 0.026, 8, 16);
  const armGeo = new THREE.TorusGeometry(0.24, 0.028, 8, 16, Math.PI);
  const globeGeo = new THREE.IcosahedronGeometry(0.21, 2);
  const finialGeo = new THREE.ConeGeometry(0.12, 0.18, 10);
  const coneGeo = new THREE.ConeGeometry(1.38, 2.52, 18, 1, true);

  const ironMat = obsidianPearlMat(0x131826, { metalness: 0.62, roughness: 0.28, iridescence: 0.55 });
  const brassMat = champagneBrassMat(PEARL_PALETTE.champagne);

  const envState = {
    brightness: 1.0,
    r: 1.0,
    g: 0.88,
    b: 0.7,
    pulseMult: 1.0,
  };

  const lamps = [];

  for (let i = 0; i < LAMP_COUNT; i++) {
    const t = i / (LAMP_COUNT - 1);
    const x = LAMP_START_X + (LAMP_END_X - LAMP_START_X) * t;

    const lampGroup = new THREE.Group();
    lampGroup.position.set(x, 0.2, LAMP_Z);
    group.add(lampGroup);

    const base = new THREE.Mesh(baseGeo, ironMat);
    base.position.y = 0.21;
    lampGroup.add(base);

    const baseRing = new THREE.Mesh(collarGeo, brassMat);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.scale.setScalar(1.35);
    baseRing.position.y = 0.42;
    lampGroup.add(baseRing);

    const post = new THREE.Mesh(postGeo, ironMat);
    post.position.y = 0.42 + 1.075;
    lampGroup.add(post);

    const topCollar = new THREE.Mesh(collarGeo, brassMat);
    topCollar.rotation.x = Math.PI / 2;
    topCollar.position.y = 2.52;
    lampGroup.add(topCollar);

    // Gracefully curved brass gooseneck arch
    const arm = new THREE.Mesh(armGeo, brassMat);
    arm.rotation.y = Math.PI / 2;
    arm.position.set(0, 2.54, 0.24);
    lampGroup.add(arm);

    const lanternZ = 0.46;
    const lanternY = 2.38;

    // Brass decorative crown above opal globe
    const finial = new THREE.Mesh(finialGeo, brassMat);
    finial.position.set(0, lanternY + 0.25, lanternZ);
    lampGroup.add(finial);

    // Frosted iridescent opal glass globe
    const lanternMat = opalGlassMat();
    const lantern = new THREE.Mesh(globeGeo, lanternMat);
    lantern.position.set(0, lanternY, lanternZ);
    lampGroup.add(lantern);

    // Warm street pool, lit in the shaders (lampLight.js) so turning a lamp on rebuilds nothing
    const light = createLampSource(PEARL_PALETTE.lampWarm, 7.6, 2);
    light.position.set(0, lanternY - 0.16, lanternZ);
    lampGroup.add(light);

    // Soft opalescent additive halo
    const spriteMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: new THREE.Color(PEARL_PALETTE.lampWarm),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(0, lanternY, lanternZ);
    sprite.scale.set(1.65, 1.65, 1);
    lampGroup.add(sprite);

    // Silky volumetric light cone
    const coneMat = new THREE.MeshBasicMaterial({
      map: coneTex,
      color: new THREE.Color(PEARL_PALETTE.lampWarm),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(0, lanternY - 1.28, lanternZ);
    lampGroup.add(cone);

    lamps.push({
      index: i,
      x,
      group: lampGroup,
      light,
      lanternMat,
      sprite,
      spriteMat,
      cone,
      coneMat,
      proxy: { level: 0 },
    });
  }

  function applyLampVisuals(lamp) {
    const lvl = Math.max(0, lamp.proxy.level);
    const effective = lvl * envState.brightness * envState.pulseMult;

    lamp.light.color.setRGB(envState.r, envState.g, envState.b);
    lamp.lanternMat.emissive.setRGB(envState.r, envState.g, envState.b);
    lamp.spriteMat.color.setRGB(envState.r, envState.g, envState.b);
    lamp.coneMat.color.setRGB(envState.r, envState.g, envState.b);

    lamp.light.intensity = effective * 5.2;
    lamp.light.visible = effective > 0.004;
    lamp.lanternMat.emissiveIntensity = effective * 1.85;
    lamp.spriteMat.opacity = Math.min(0.88, effective * 0.68);
    const s = 1.38 + Math.min(0.62, effective * 0.38);
    lamp.sprite.scale.set(s, s, 1);
    lamp.coneMat.opacity = Math.min(0.24, effective * 0.14);
    // A glow at zero opacity is still a draw: skip it while the lamp is dark.
    lamp.sprite.visible = lamp.spriteMat.opacity > 0.002;
    lamp.cone.visible = lamp.coneMat.opacity > 0.002;
  }

  function refreshAll() {
    for (let i = 0; i < lamps.length; i++) applyLampVisuals(lamps[i]);
  }

  let currentProgress = 0;
  let currentEmpty = false;
  let activeTimeline = null;
  let breatheTween = null;
  let testTimeline = null;

  function stopBreathe() {
    if (breatheTween) {
      breatheTween.kill();
      breatheTween = null;
    }
    envState.pulseMult = 1.0;
  }

  function startFullBreathing(doInitialPulse) {
    stopBreathe();
    if (isReducedMotion()) {
      envState.pulseMult = 1.0;
      refreshAll();
      return;
    }
    const startGentle = () => {
      breatheTween = gsap.to(envState, {
        pulseMult: 1.08,
        duration: 2.4,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
        onUpdate: refreshAll,
      });
    };
    if (doInitialPulse) {
      breatheTween = gsap.timeline({ onComplete: startGentle });
      breatheTween
        .to(envState, { pulseMult: 1.44, duration: 0.38, ease: 'power2.out', onUpdate: refreshAll })
        .to(envState, { pulseMult: 0.96, duration: 0.55, ease: 'sine.inOut', onUpdate: refreshAll });
    } else {
      envState.pulseMult = 0.97;
      refreshAll();
      startGentle();
    }
  }

  function computeTargets(p, empty) {
    const targets = new Array(LAMP_COUNT).fill(0);
    if (empty) {
      targets[EMPTY_IDLE_LAMP_INDEX] = 0.28;
      return targets;
    }
    const clamped = Math.max(0, Math.min(1, Number(p) || 0));
    const lit = clamped * LAMP_COUNT;
    const fullCount = Math.floor(lit);
    const frac = lit - fullCount;
    for (let i = 0; i < LAMP_COUNT; i++) {
      targets[i] = i < fullCount ? 1.0 : i === fullCount ? frac : 0.0;
    }
    return targets;
  }

  function setProgress(p, { animate = true, empty = false, pulseIfFull = true } = {}) {
    const wasFull = !currentEmpty && currentProgress >= 0.999;
    currentProgress = Math.max(0, Math.min(1, Number(p) || 0));
    currentEmpty = Boolean(empty);

    if (testTimeline) {
      testTimeline.kill();
      testTimeline = null;
    }
    if (activeTimeline) {
      activeTimeline.kill();
      activeTimeline = null;
    }

    const targets = computeTargets(currentProgress, currentEmpty);
    const isNowFull = !currentEmpty && currentProgress >= 0.999;
    if (!isNowFull) stopBreathe();

    if (!animate || isReducedMotion()) {
      for (let i = 0; i < LAMP_COUNT; i++) {
        lamps[i].proxy.level = targets[i];
        applyLampVisuals(lamps[i]);
      }
      if (isNowFull) startFullBreathing(false);
      return;
    }

    const rising = [];
    const falling = [];
    for (let i = 0; i < LAMP_COUNT; i++) {
      const cur = lamps[i].proxy.level;
      const tgt = targets[i];
      if (tgt > cur + 0.005) rising.push({ lamp: lamps[i], from: cur, to: tgt });
      else if (tgt < cur - 0.005) falling.push({ lamp: lamps[i], from: cur, to: tgt });
    }

    const tl = gsap.timeline({
      onComplete: () => {
        if (isNowFull) startFullBreathing(pulseIfFull && !wasFull);
      },
    });
    activeTimeline = tl;

    rising.forEach(({ lamp, from, to }, idx) => {
      const delay = idx * 0.08;
      if (from < 0.08 && to > 0.12) {
        tl.to(
          lamp.proxy,
          {
            keyframes: [
              { level: to * 0.85, duration: 0.055 },
              { level: to * 0.24, duration: 0.05 },
              { level: to * 1.12, duration: 0.065 },
              { level: to * 0.54, duration: 0.05 },
              { level: to * 1.06, duration: 0.07 },
              { level: to, duration: 0.14 },
            ],
            ease: 'power1.out',
            onUpdate: () => applyLampVisuals(lamp),
          },
          delay
        );
      } else {
        tl.to(
          lamp.proxy,
          { level: to, duration: 0.32, ease: 'power2.out', onUpdate: () => applyLampVisuals(lamp) },
          delay
        );
      }
    });

    falling.reverse().forEach(({ lamp, to }, idx) => {
      tl.to(
        lamp.proxy,
        { level: to, duration: 0.34, ease: 'power2.inOut', onUpdate: () => applyLampVisuals(lamp) },
        idx * 0.075
      );
    });

    if (rising.length === 0 && falling.length === 0 && isNowFull) {
      startFullBreathing(false);
    }
  }

  function setBrightness(value, animate = true) {
    const v = Math.max(0.15, Math.min(2.5, Number(value) || 1.0));
    gsap.to(envState, {
      brightness: v,
      duration: animate && !isReducedMotion() ? 0.35 : 0,
      ease: 'power2.out',
      onUpdate: refreshAll,
    });
  }

  function setWarmth(kelvin, animate = true) {
    const col = new THREE.Color(kelvinToHex(kelvin));
    gsap.to(envState, {
      r: col.r,
      g: col.g,
      b: col.b,
      duration: animate && !isReducedMotion() ? 0.4 : 0,
      ease: 'power2.out',
      onUpdate: refreshAll,
    });
  }

  function runLightsTest() {
    if (testTimeline) testTimeline.kill();
    if (activeTimeline) activeTimeline.kill();
    stopBreathe();

    const tl = gsap.timeline({
      onComplete: () => {
        testTimeline = null;
        setProgress(currentProgress, { animate: true, empty: currentEmpty, pulseIfFull: false });
      },
    });
    testTimeline = tl;

    lamps.forEach((lamp) => {
      tl.to(lamp.proxy, { level: 0, duration: 0.16, onUpdate: () => applyLampVisuals(lamp) }, 0);
    });

    lamps.forEach((lamp, i) => {
      tl.to(lamp.proxy, { level: 1.15, duration: 0.16, ease: 'power2.out', onUpdate: () => applyLampVisuals(lamp) }, 0.22 + i * 0.085)
        .to(lamp.proxy, { level: 1.0, duration: 0.12, onUpdate: () => applyLampVisuals(lamp) }, 0.38 + i * 0.085);
    });

    const offStart = 0.22 + LAMP_COUNT * 0.085 + 0.45;
    for (let i = LAMP_COUNT - 1; i >= 0; i--) {
      const lamp = lamps[i];
      tl.to(
        lamp.proxy,
        { level: 0, duration: 0.2, ease: 'power2.in', onUpdate: () => applyLampVisuals(lamp) },
        offStart + (LAMP_COUNT - 1 - i) * 0.07
      );
    }
  }

  // The posts, collars and arms never change: one draw per material for all ten lamps.
  mergeStatic(group, { deep: true });

  return { group, lamps, setProgress, setBrightness, setWarmth, runLightsTest };
}
