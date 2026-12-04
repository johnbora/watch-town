import * as THREE from 'three';
import gsap from 'gsap';
import { clock } from '../ui/format.js';
import { champagneBrassMat, motherOfPearlMat, acetateGlazeMat, createAcetateSheenTexture, PEARL_PALETTE } from './materials.js';
import { getTheme } from './themes.js';

const isReducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function drawSpacedText(ctx, text, centerX, y, letterSpacing) {
  const chars = Array.from(text);
  if (chars.length === 0) return;
  let totalW = 0;
  const widths = chars.map((ch) => {
    const m = ctx.measureText(ch).width;
    totalW += m;
    return m;
  });
  totalW += letterSpacing * (chars.length - 1);
  let x = centerX - totalW / 2;
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], x, y);
    x += widths[i] + letterSpacing;
  }
  ctx.textAlign = 'center';
}

function drawPearlescentMarquee(ctx, w, h, sel, theme) {
  ctx.clearRect(0, 0, w, h);
  const mc = theme.marquee;

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0.0, mc.bgA);
  bg.addColorStop(0.5, mc.bgB);
  bg.addColorStop(1.0, mc.bgA);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const sheen = ctx.createLinearGradient(0, 0, w * 0.85, h);
  sheen.addColorStop(0.0, 'rgba(244, 240, 250, 0.03)');
  sheen.addColorStop(0.45, 'rgba(244, 240, 250, 0.08)');
  sheen.addColorStop(1.0, 'rgba(244, 240, 250, 0.02)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(244, 240, 250, 0.09)';
  ctx.lineWidth = 1.5;
  for (const y of [48, 100, 154, 208]) {
    ctx.beginPath();
    ctx.moveTo(30, y);
    ctx.lineTo(w - 30, y);
    ctx.stroke();
  }

  const borderGrad = ctx.createLinearGradient(0, 0, w, 0);
  borderGrad.addColorStop(0.0, mc.borderA);
  borderGrad.addColorStop(0.5, '#f6f2fb');
  borderGrad.addColorStop(1.0, mc.borderB);
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  ctx.strokeStyle = 'rgba(244, 240, 250, 0.35)';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(23, 23, w - 46, h - 46);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (!sel) {
    ctx.fillStyle = '#9aa2b8';
    ctx.font = '500 28px "EB Garamond", Georgia, serif';
    drawSpacedText(ctx, 'THE EVENING PROGRAM', w / 2, 86, 6);

    ctx.fillStyle = 'rgba(244, 240, 249, 0.65)';
    ctx.font = 'italic 48px "EB Garamond", Georgia, serif';
    ctx.fillText('Intermission', w / 2, 166);
    return;
  }

  let title = String(sel.title || 'Untitled').toUpperCase();
  if (title.length > 34) title = title.slice(0, 33).trimEnd() + '…';
  ctx.fillStyle = '#f4effa';
  ctx.font = '500 31px "EB Garamond", Georgia, serif';
  drawSpacedText(ctx, title, w / 2, 74, 5.5);

  ctx.strokeStyle = mc.borderA;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(w * 0.27, 108);
  ctx.lineTo(w * 0.73, 108);
  ctx.stroke();
  ctx.globalAlpha = 1.0;

  if (sel.done) {
    const bravoGrad = ctx.createLinearGradient(w * 0.3, 130, w * 0.7, 210);
    bravoGrad.addColorStop(0.0, mc.bravoA);
    bravoGrad.addColorStop(0.5, mc.bravoB);
    bravoGrad.addColorStop(1.0, mc.bravoC);
    ctx.fillStyle = bravoGrad;
    ctx.font = '600 88px "EB Garamond", Georgia, serif';
    drawSpacedText(ctx, 'BRAVO', w / 2, 174, 14);

    ctx.fillStyle = mc.borderA;
    ctx.font = '400 34px "EB Garamond", Georgia, serif';
    ctx.fillText('✦', w * 0.24, 172);
    ctx.fillText('✦', w * 0.76, 172);
  } else {
    ctx.fillStyle = '#fcf9ff';
    ctx.font = '500 94px "EB Garamond", Georgia, serif';
    ctx.fillText(clock(sel.left), w / 2, 175);
  }
}

function createClockFaceTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.44;

  const grad = ctx.createRadialGradient(cx - 18, cy - 22, 12, cx, cy, r + 8);
  grad.addColorStop(0.0, '#272c42');
  grad.addColorStop(0.65, '#171c2d');
  grad.addColorStop(1.0, '#101422');
  ctx.beginPath();
  ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, r - 12, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(244, 240, 249, 0.35)';
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const isMajor = i % 3 === 0;
    const inner = r - (isMajor ? 22 : 12);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2));
    ctx.lineWidth = isMajor ? 4.2 : 2;
    ctx.strokeStyle = isMajor ? '#ead4a4' : '#e8e2f4';
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createMarquee(scene, town) {
  const group = new THREE.Group();
  group.name = 'PearlescentMarquee';
  scene.add(group);

  const m = town.marqueeMount;

  // Marquee face
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const faceTexture = new THREE.CanvasTexture(canvas);
  faceTexture.colorSpace = THREE.SRGBColorSpace;
  faceTexture.anisotropy = 4;

  const faceMat = new THREE.MeshBasicMaterial({ map: faceTexture, toneMapped: true });
  const faceMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(m.width - 0.52, m.height - 0.24),
    faceMat
  );
  faceMesh.position.set(m.x, m.y, m.z);
  group.add(faceMesh);

  // Transparent glossy acetate/glass sheet hovering cleanly in front of the matte letterboard
  const glassFront = new THREE.Mesh(
    new THREE.PlaneGeometry(m.width - 0.46, m.height - 0.2),
    acetateGlazeMat({ opacity: 0.18, iridescence: 0.55 })
  );
  glassFront.position.set(m.x, m.y, m.z + 0.022);
  const glassSheen = new THREE.Mesh(
    new THREE.PlaneGeometry(m.width - 0.46, m.height - 0.2),
    new THREE.MeshBasicMaterial({
      map: createAcetateSheenTexture(),
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  glassSheen.position.set(m.x, m.y, m.z + 0.025);
  group.add(glassFront, glassSheen);

  let latestSel = null;
  let currentTheme = getTheme('pearlescent');
  function redrawFace() {
    drawPearlescentMarquee(ctx, canvas.width, canvas.height, latestSel, currentTheme);
    faceTexture.needsUpdate = true;
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(redrawFace);
  }
  redrawFace();

  // Chasing instanced pearl-filament bulbs
  const bulbPositions = [];
  const bw = m.width - 0.2;
  const bh = m.height - 0.12;
  const bz = m.z + 0.04;
  const topCount = 20;
  const sideCount = 3;

  for (let i = 0; i < topCount; i++) {
    bulbPositions.push(new THREE.Vector3(m.x - bw / 2 + bw * (i / (topCount - 1)), m.y + bh / 2, bz));
  }
  for (let i = 1; i <= sideCount; i++) {
    bulbPositions.push(new THREE.Vector3(m.x + bw / 2, m.y + bh / 2 - bh * (i / (sideCount + 1)), bz));
  }
  for (let i = 0; i < topCount; i++) {
    bulbPositions.push(new THREE.Vector3(m.x + bw / 2 - bw * (i / (topCount - 1)), m.y - bh / 2, bz));
  }
  for (let i = 1; i <= sideCount; i++) {
    bulbPositions.push(new THREE.Vector3(m.x - bw / 2, m.y - bh / 2 + bh * (i / (sideCount + 1)), bz));
  }

  const bulbCount = bulbPositions.length;
  const bulbGeo = new THREE.SphereGeometry(0.045, 10, 8);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const bulbsInstanced = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < bulbCount; i++) {
    dummy.position.copy(bulbPositions[i]);
    dummy.updateMatrix();
    bulbsInstanced.setMatrixAt(i, dummy.matrix);
  }
  bulbsInstanced.instanceMatrix.needsUpdate = true;
  group.add(bulbsInstanced);

  const bulbState = { phase: 0, boost: 0 };
  let baseSpeed = 1.0;
  const tmpColor = new THREE.Color();

  function updateBulbs() {
    for (let i = 0; i < bulbCount; i++) {
      const dist = ((i - bulbState.phase) % 3 + 3) % 3;
      const wave = Math.max(0, 1 - Math.abs(dist - 1));
      const intensity = 0.34 + wave * 1.15 + bulbState.boost * 0.48;
      // Subtle warm-pearl tint alternating slightly across bulbs
      const tintShift = Math.sin(i * 0.45) * 0.08;
      tmpColor.setRGB(
        intensity * (1.14 + tintShift),
        intensity * 0.98,
        intensity * (0.78 - tintShift * 0.8)
      );
      bulbsInstanced.setColorAt(i, tmpColor);
    }
    if (bulbsInstanced.instanceColor) bulbsInstanced.instanceColor.needsUpdate = true;
  }

  const chaseTimeline = gsap.timeline({ repeat: -1 });
  chaseTimeline.to(bulbState, {
    phase: bulbCount,
    duration: 9.0,
    ease: 'none',
    onUpdate: updateBulbs,
  });

  if (isReducedMotion()) {
    chaseTimeline.pause();
    bulbState.phase = 0;
  }
  updateBulbs();

  // 3D Parapet Clock Dial & Sculpted Progress Hand
  const c = town.clockMount;
  const clockGroup = new THREE.Group();
  clockGroup.position.set(c.x, c.y, c.z);
  group.add(clockGroup);

  const dialMesh = new THREE.Mesh(
    new THREE.CircleGeometry(c.radius, 32),
    new THREE.MeshBasicMaterial({ map: createClockFaceTexture(), transparent: true })
  );
  clockGroup.add(dialMesh);

  const brassMat = champagneBrassMat(PEARL_PALETTE.champagne);
  const pearlMat = motherOfPearlMat(PEARL_PALETTE.nacre);

  const stubHand = new THREE.Mesh(new THREE.BoxGeometry(0.036, c.radius * 0.44, 0.025), pearlMat);
  stubHand.position.set(0, c.radius * 0.18, 0.02);
  clockGroup.add(stubHand);

  const handPivot = new THREE.Group();
  handPivot.position.set(0, 0, 0.04);
  clockGroup.add(handPivot);

  const handMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.044, c.radius * 0.78, 0.025),
    new THREE.MeshBasicMaterial({ color: 0xf7dfab, toneMapped: false })
  );
  handMesh.position.y = c.radius * 0.32;
  handPivot.add(handMesh);

  const capMesh = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 12), brassMat);
  capMesh.position.z = 0.05;
  clockGroup.add(capMesh);

  let boostTween = null;

  function setBulbSpeed(speed, animate = true) {
    baseSpeed = Math.max(0, Math.min(4, Number(speed) || 0));
    if (isReducedMotion()) {
      chaseTimeline.timeScale(0);
      return;
    }
    if (animate) {
      gsap.to(chaseTimeline, { timeScale: baseSpeed, duration: 0.35, ease: 'power2.out' });
    } else {
      chaseTimeline.timeScale(baseSpeed);
    }
  }

  function boostBulbs(duration = 3.6) {
    if (isReducedMotion()) return;
    if (boostTween) boostTween.kill();
    const peak = Math.max(2.6, baseSpeed * 3.0);
    boostTween = gsap.timeline();
    boostTween
      .to(chaseTimeline, { timeScale: peak, duration: 0.35, ease: 'power2.out' }, 0)
      .to(bulbState, { boost: 0.85, duration: 0.35, ease: 'power2.out', onUpdate: updateBulbs }, 0)
      .to(chaseTimeline, { timeScale: baseSpeed, duration: 0.85, ease: 'power2.inOut' }, duration)
      .to(bulbState, { boost: 0, duration: 0.85, ease: 'power2.inOut', onUpdate: updateBulbs }, duration);
  }

  function update(sel, { animate = true } = {}) {
    latestSel = sel;
    redrawFace();
    const p = sel ? Math.max(0, Math.min(1, sel.progress)) : 0;
    const targetRot = -p * Math.PI * 2;
    if (!animate || isReducedMotion()) {
      handPivot.rotation.z = targetRot;
    } else {
      gsap.to(handPivot.rotation, { z: targetRot, duration: 0.72, ease: 'power2.out' });
    }
  }

  function setTheme(themeId) {
    currentTheme = getTheme(themeId);
    redrawFace();
  }

  return { group, update, setTheme, setBulbSpeed, boostBulbs };
}
