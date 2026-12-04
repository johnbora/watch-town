import * as THREE from 'three';
import gsap from 'gsap';
import { TOWN_METRICS } from './town.js';
import { getTheme } from './themes.js';

const isReducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const isMobile = () => window.innerWidth <= 760;

const PEARL_CONFETTI_COLORS = [
  new THREE.Color(0xf6f2fc), // pearl white
  new THREE.Color(0xead4a4), // champagne gold
  new THREE.Color(0xa8dfd9), // aqua nacre
  new THREE.Color(0xe3b9cc), // rose quartz
  new THREE.Color(0xc9bff0), // lavender pearl
];

function createSparkTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255, 252, 255, 1.0)');
  g.addColorStop(0.35, 'rgba(235, 224, 255, 0.85)');
  g.addColorStop(1.0, 'rgba(170, 224, 220, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createCelebrate({ scene, town, marquee, characters, getStateSnapshot }) {
  const group = new THREE.Group();
  group.name = 'PearlescentCelebrations';
  scene.add(group);

  const tx = TOWN_METRICS.theaterX;
  const fz = TOWN_METRICS.facadeZ;

  const sparkTex = createSparkTexture();
  const staticGlowMat = new THREE.SpriteMaterial({
    map: sparkTex,
    color: 0xebd7f5,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const staticGlow = new THREE.Sprite(staticGlowMat);
  staticGlow.position.set(tx, 5.4, fz + 0.6);
  staticGlow.scale.set(9.5, 4.5, 1);
  group.add(staticGlow);

  // Iridescent Pearl-Foil Confetti (Instanced MeshPhysicalMaterial!)
  const confettiCount = isMobile() ? 95 : 185;
  const confettiGeo = new THREE.PlaneGeometry(0.125, 0.072);
  const confettiMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.16,
    metalness: 0.4,
    iridescence: 1.0,
    clearcoat: 1.0,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, confettiCount);
  confettiMesh.visible = false;
  confettiMesh.renderOrder = 7;
  group.add(confettiMesh);

  const confettiParticles = [];
  for (let i = 0; i < confettiCount; i++) {
    confettiMesh.setColorAt(i, PEARL_CONFETTI_COLORS[i % PEARL_CONFETTI_COLORS.length]);
    confettiParticles.push({
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0, vrx: 0, vry: 0, vrz: 0, scale: 1,
    });
  }
  if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;

  let confettiActive = false;
  let confettiAge = 0;
  const CONFETTI_LIFETIME = 4.2;
  const dummy = new THREE.Object3D();

  function launchConfetti() {
    if (isReducedMotion()) {
      gsap.killTweensOf(staticGlowMat);
      gsap.fromTo(staticGlowMat, { opacity: 0.55 }, { opacity: 0, duration: 2.8, ease: 'power1.out' });
      return;
    }
    confettiActive = true;
    confettiAge = 0;
    confettiMesh.visible = true;
    confettiMat.opacity = 1;

    for (let i = 0; i < confettiCount; i++) {
      const p = confettiParticles[i];
      p.x = tx + (Math.random() - 0.5) * 7.0;
      p.y = 4.65 + (Math.random() - 0.3) * 0.4;
      p.z = fz + 1.15 + (Math.random() - 0.5) * 0.85;
      p.vx = (Math.random() - 0.5) * 3.8;
      p.vy = 2.2 + Math.random() * 3.8;
      p.vz = 0.6 + Math.random() * 2.4;
      p.rx = Math.random() * Math.PI * 2;
      p.ry = Math.random() * Math.PI * 2;
      p.rz = Math.random() * Math.PI * 2;
      p.vrx = (Math.random() - 0.5) * 10;
      p.vry = (Math.random() - 0.5) * 10;
      p.vrz = (Math.random() - 0.5) * 10;
      p.scale = 0.75 + Math.random() * 0.75;
    }
  }

  // Opalescent Aerial Fireworks
  const FW_MAX = isMobile() ? 150 : 290;
  const fwPositions = new Float32Array(FW_MAX * 3);
  const fwColors = new Float32Array(FW_MAX * 3);
  const fwGeo = new THREE.BufferGeometry();
  fwGeo.setAttribute('position', new THREE.BufferAttribute(fwPositions, 3));
  fwGeo.setAttribute('color', new THREE.BufferAttribute(fwColors, 3));

  const fwPoints = new THREE.Points(
    fwGeo,
    new THREE.PointsMaterial({
      size: 0.52,
      map: sparkTex,
      vertexColors: true,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  fwPoints.frustumCulled = false;
  fwPoints.visible = false;
  fwPoints.renderOrder = 8;
  group.add(fwPoints);

  const fwPool = Array.from({ length: FW_MAX }, (_, i) => {
    fwPositions[i * 3 + 1] = -999;
    return { alive: false, age: 0, life: 1.5, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1 };
  });
  let fwCursor = 0;
  let fwAliveCount = 0;

  function spawnFireworkBurst(bx, by, bz, colorHex) {
    if (isReducedMotion()) {
      gsap.killTweensOf(staticGlowMat);
      gsap.fromTo(staticGlowMat, { opacity: 0.75 }, { opacity: 0, duration: 3.2, ease: 'power1.out' });
      return;
    }
    const perBurst = isMobile() ? 32 : 52;
    const baseCol = new THREE.Color(colorHex);
    fwPoints.visible = true;

    for (let i = 0; i < perBurst; i++) {
      const p = fwPool[fwCursor];
      fwCursor = (fwCursor + 1) % FW_MAX;
      if (!p.alive) fwAliveCount++;

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 1.8 + Math.random() * 3.8;

      p.alive = true;
      p.age = 0;
      p.life = 1.4 + Math.random() * 0.75;
      p.x = bx;
      p.y = by;
      p.z = bz;
      p.vx = Math.sin(phi) * Math.cos(theta) * speed;
      p.vy = Math.cos(phi) * speed + 0.6;
      p.vz = Math.sin(phi) * Math.sin(theta) * speed * 0.45;
      const bright = 1.5 + Math.random() * 0.55;
      p.r = baseCol.r * bright;
      p.g = baseCol.g * bright;
      p.b = baseCol.b * bright;
    }
  }

  let currentTheme = getTheme('pearlescent');

  function setTheme(themeId) {
    currentTheme = getTheme(themeId);
    const cols = currentTheme.confetti.map((hex) => new THREE.Color(hex));
    for (let i = 0; i < confettiCount; i++) {
      confettiMesh.setColorAt(i, cols[i % cols.length]);
    }
    if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;
  }

  function launchFireworksSequence() {
    const fwCols = currentTheme.fireworks;
    const bursts = [
      { delay: 0.4, x: tx - 4.8, y: 10.6, z: -7.5, color: fwCols[0] },
      { delay: 0.95, x: tx + 3.2, y: 11.4, z: -8.2, color: fwCols[1] },
      { delay: 1.55, x: tx - 0.8, y: 12.2, z: -8.8, color: fwCols[2] },
      { delay: 2.15, x: tx - 8.2, y: 10.2, z: -7.2, color: fwCols[3] },
      { delay: 2.75, x: tx + 6.4, y: 10.8, z: -7.8, color: fwCols[4] },
      { delay: 3.35, x: tx + 0.4, y: 11.8, z: -8.0, color: fwCols[0] },
    ];
    for (const b of bursts) {
      gsap.delayedCall(b.delay, () => spawnFireworkBurst(b.x, b.y, b.z, b.color));
    }
  }

  let doorsTween = null;
  function setDoorsOpen(open, animate = true) {
    if (doorsTween) doorsTween.kill();
    const dur = animate && !isReducedMotion() ? 0.65 : 0;
    town.setLobbyGlow(open);
    doorsTween = gsap.timeline();
    for (const pair of town.doors) {
      doorsTween.to(pair.leftPivot.rotation, { y: open ? -1.48 : 0, duration: dur, ease: open ? 'back.out(1.4)' : 'power2.inOut' }, 0);
      doorsTween.to(pair.rightPivot.rotation, { y: open ? 1.48 : 0, duration: dur, ease: open ? 'back.out(1.4)' : 'power2.inOut' }, 0);
    }
  }

  let activeSeq = null;
  function cancelActiveSequence() {
    if (activeSeq) {
      activeSeq.kill();
      activeSeq = null;
    }
  }

  function playVideoCelebration({ preview = false } = {}) {
    cancelActiveSequence();
    setDoorsOpen(true, true);
    marquee.boostBulbs(3.6);
    launchConfetti();
    characters.showSpeech('Bravo!', { bravo: true, duration: 3.2 });
    characters.hopFriendsOutOfDoors({ includeWatcher: false, partyHats: true });
    characters.startHatTipping(3.4);

    activeSeq = gsap.timeline();
    activeSeq.call(() => setDoorsOpen(false, true), null, 3.3);
    if (preview) {
      activeSeq.call(() => {
        const snap = getStateSnapshot?.();
        if (snap) {
          characters.update(snap.sel, snap.day, { animate: true, celebrating: false });
          town.setLitWindows(snap.day.doneCount, snap.day.allDone);
        }
      }, null, 5.2);
    }
  }

  function playDayCelebration({ preview = false } = {}) {
    cancelActiveSequence();
    setDoorsOpen(true, true);
    marquee.boostBulbs(5.0);
    launchConfetti();
    town.setLitWindows(99, true);
    characters.showSpeech('Encore!', { bravo: true, duration: 3.6 });
    characters.hopFriendsOutOfDoors({ includeWatcher: true, partyHats: true });
    characters.startHatTipping(4.6);

    activeSeq = gsap.timeline();
    activeSeq.call(() => {
      characters.formDayLineup();
      launchFireworksSequence();
    }, null, 1.15);
    activeSeq.call(() => setDoorsOpen(false, true), null, 4.4);
    if (preview) {
      activeSeq.call(() => {
        const snap = getStateSnapshot?.();
        if (snap) {
          characters.update(snap.sel, snap.day, { animate: true, celebrating: false });
          town.setLitWindows(snap.day.doneCount, snap.day.allDone);
        }
      }, null, 6.8);
    }
  }

  function check(prev, next) {
    if (!prev || !next || prev.dateKey !== next.dateKey) return null;
    if (next.dayAllDone && !prev.dayAllDone && next.totalCount > 0) {
      playDayCelebration({ preview: false });
      return 'day';
    }
    if (next.selectedId && next.selectedId === prev.selectedId && next.selectedDone && !prev.selectedDone) {
      playVideoCelebration({ preview: false });
      return 'video';
    }
    return null;
  }

  function tick(dt) {
    if (confettiActive) {
      confettiAge += dt;
      const t = confettiAge / CONFETTI_LIFETIME;
      if (t >= 1) {
        confettiActive = false;
        confettiMesh.visible = false;
      } else {
        confettiMat.opacity = t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 1;
        for (let i = 0; i < confettiCount; i++) {
          const p = confettiParticles[i];
          p.vy -= 4.2 * dt;
          p.vx *= 1 - 0.65 * dt;
          p.vz *= 1 - 0.65 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          if (p.y < 0.22) {
            p.y = 0.22;
            p.vy *= -0.15;
            p.vx *= 0.6;
            p.vz *= 0.6;
          }
          p.rx += p.vrx * dt;
          p.ry += p.vry * dt;
          p.rz += p.vrz * dt;
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(p.rx, p.ry, p.rz);
          dummy.scale.setScalar(p.scale);
          dummy.updateMatrix();
          confettiMesh.setMatrixAt(i, dummy.matrix);
        }
        confettiMesh.instanceMatrix.needsUpdate = true;
      }
    }

    if (fwAliveCount > 0) {
      let aliveNow = 0;
      for (let i = 0; i < FW_MAX; i++) {
        const p = fwPool[i];
        if (!p.alive) continue;
        p.age += dt;
        if (p.age >= p.life) {
          p.alive = false;
          fwPositions[i * 3 + 1] = -999;
          fwColors[i * 3] = fwColors[i * 3 + 1] = fwColors[i * 3 + 2] = 0;
          continue;
        }
        aliveNow++;
        p.vx *= 1 - 1.45 * dt;
        p.vy = p.vy * (1 - 1.2 * dt) - 1.65 * dt;
        p.vz *= 1 - 1.45 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const fade = Math.max(0, 1 - p.age / p.life);
        const f = fade * fade * (0.8 + 0.2 * Math.sin(p.age * 26 + i));
        fwPositions[i * 3] = p.x;
        fwPositions[i * 3 + 1] = p.y;
        fwPositions[i * 3 + 2] = p.z;
        fwColors[i * 3] = p.r * f;
        fwColors[i * 3 + 1] = p.g * f;
        fwColors[i * 3 + 2] = p.b * f;
      }
      fwAliveCount = aliveNow;
      fwGeo.attributes.position.needsUpdate = true;
      fwGeo.attributes.color.needsUpdate = true;
      if (fwAliveCount === 0) fwPoints.visible = false;
    }
  }

  return { group, check, setTheme, playVideoCelebration, playDayCelebration, setDoorsOpen, tick };
}
