import * as THREE from 'three';
import gsap from 'gsap';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TOWN_METRICS } from './town.js';
import {
  PEARL_PALETTE,
  motherOfPearlMat,
  obsidianPearlMat,
  champagneBrassMat,
  opalGlassMat,
  acetateGlazeMat,
  createAcetateSheenTexture,
  createContactShadowTexture,
} from './materials.js';
import { getTheme } from './themes.js';
import { clock } from '../ui/format.js';

const isReducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function createSleepZTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f4f0f9';
  ctx.font = 'italic 44px "EB Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('z', 34, 60);
  ctx.font = 'italic 30px "EB Garamond", Georgia, serif';
  ctx.fillStyle = '#ead4a4';
  ctx.fillText('z', 66, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createIrisTexture(hexColor = 0x8fe2da) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const base = new THREE.Color(hexColor);
  const r = Math.round(base.r * 255);
  const g = Math.round(base.g * 255);
  const b = Math.round(base.b * 255);

  const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 60);
  grad.addColorStop(0.0, '#0a0c12');
  grad.addColorStop(0.28, '#141822');
  grad.addColorStop(0.36, `rgb(${Math.min(255, r + 40)}, ${Math.min(255, g + 40)}, ${Math.min(255, b + 40)})`);
  grad.addColorStop(0.76, `rgb(${r}, ${g}, ${b})`);
  grad.addColorStop(1.0, `rgb(${Math.round(r * 0.35)}, ${Math.round(g * 0.35)}, ${Math.round(b * 0.35)})`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 62, 0, Math.PI * 2);
  ctx.fill();

  // Radial fibrous iris striations
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20);
    ctx.lineTo(cx + Math.cos(a) * 56, cy + Math.sin(a) * 56);
    ctx.stroke();
  }

  // Catchlight glint
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.arc(cx - 14, cy - 15, 7, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createTicketPrintTexture(theme) {
  const w = 256;
  const h = 320;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const c = new THREE.Color(theme.character.ticketColor);
  ctx.fillStyle = `rgb(${Math.round(c.r * 215)}, ${Math.round(c.g * 215)}, ${Math.round(c.b * 215)})`;
  ctx.fillRect(0, 0, w, h);

  // Archival matte border + perforated stub rule
  ctx.strokeStyle = 'rgba(20, 22, 32, 0.65)';
  ctx.lineWidth = 5;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(26, 232);
  ctx.lineTo(w - 26, 232);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#181a24';
  ctx.textAlign = 'center';
  ctx.font = '600 22px "EB Garamond", Georgia, serif';
  ctx.fillText('ADMIT ONE', w / 2, 62);
  ctx.font = 'italic 18px "EB Garamond", Georgia, serif';
  ctx.fillText('NO. 042 · ROW A', w / 2, 274);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildPartyHat(matPearl, matBrass) {
  const hat = new THREE.Group();
  const coneMat = motherOfPearlMat(PEARL_PALETTE.rosePearl, { iridescence: 1.0, clearcoat: 1.0 });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.145, 0.32, 16), coneMat);
  cone.position.y = 0.16;
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.02, 8, 18), matBrass);
  brim.rotation.x = Math.PI / 2;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), matPearl);
  pom.position.y = 0.33;
  hat.add(cone, brim, pom);
  hat.visible = false;
  return hat;
}

/**
 * Realistic Stylized Miniature 3D Gentleman (Bartholomew):
 * Anatomically proportioned head (jaw, nose bridge, brow, ears, glistening eyes),
 * tailored multi-piece coat/waistcoat, articulated shoulders/elbows/hips/knees/oxfords,
 * plus live holiday wardrobe layers (Christmas fur-trimmed Santa coat, Halloween cape & top hat,
 * Sakura indigo silk lapel blossom)!
 */
function buildBartholomew3D(shadowTex) {
  const root = new THREE.Group();
  root.name = 'BartholomewRealistic3D';

  // Realistic collector-porcelain skin + velvet cloth + brass materials
  const matSkin = new THREE.MeshPhysicalMaterial({
    color: 0xf4e3d7,
    roughness: 0.42,
    metalness: 0.0,
    clearcoat: 0.25,
    clearcoatRoughness: 0.35,
    sheen: 0.35,
    sheenColor: new THREE.Color(0xffdfd4),
  });
  const matCoat = new THREE.MeshPhysicalMaterial({
    color: 0x151b2c,
    roughness: 0.56,
    metalness: 0.05,
    sheen: 0.85,
    sheenRoughness: 0.48,
    sheenColor: new THREE.Color(0x9da7cf),
    iridescence: 0.38,
    clearcoat: 0.18,
  });
  const matVest = motherOfPearlMat(0xf1ebf7, { roughness: 0.32, clearcoat: 0.45 });
  const matCollar = new THREE.MeshStandardMaterial({ color: 0xfbf9f6, roughness: 0.55 });
  const matHat = new THREE.MeshPhysicalMaterial({
    color: 0x161c2d,
    roughness: 0.48,
    sheen: 0.8,
    clearcoat: 0.22,
  });
  const matHatBand = champagneBrassMat(PEARL_PALETTE.champagne);
  const matBrass = champagneBrassMat(PEARL_PALETTE.champagne);
  const matHair = new THREE.MeshStandardMaterial({ color: 0x262120, roughness: 0.52 });
  const matLeather = new THREE.MeshPhysicalMaterial({ color: 0x121014, roughness: 0.22, clearcoat: 0.85 });
  const matFur = new THREE.MeshStandardMaterial({ color: 0xf7f4ee, roughness: 0.92 });
  const matCapeLining = new THREE.MeshStandardMaterial({ color: 0x6b1426, roughness: 0.65, side: THREE.DoubleSide });

  // Grounded contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.72),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.75, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  root.add(shadow);

  const body = new THREE.Group();
  root.add(body);

  // ---- Articulated Realistic Legs (Hip -> Thigh -> Knee -> Calf -> Oxford Dress Shoe) ----
  function makeArticulatedLeg(x) {
    const hip = new THREE.Group();
    hip.position.set(x, 0.66, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.32, 12), matCoat);
    thigh.position.y = -0.16;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.32, 0);
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.044, 0.3, 12), matCoat);
    calf.position.y = -0.15;
    // Sculpted Oxford dress shoe with heel & polished toe cap
    const shoeMain = new THREE.Mesh(new RoundedBoxGeometry(0.095, 0.065, 0.19, 2, 0.025), matLeather);
    shoeMain.position.set(0, -0.31, 0.042);
    const heel = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.032, 0.065), matLeather);
    heel.position.set(0, -0.335, -0.02);
    knee.add(calf, shoeMain, heel);
    hip.add(knee);

    body.add(hip);
    return { hip, knee };
  }
  const leftLeg = makeArticulatedLeg(-0.095);
  const rightLeg = makeArticulatedLeg(0.095);

  // ---- Tailored Torso (Structured Shoulders, Tapered Waist, Waistcoat, Lapels, Coattails) ----
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.165, 0.14, 16), matCoat);
  pelvis.position.y = 0.7;
  body.add(pelvis);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.142, 0.44, 18), matCoat);
  chest.scale.set(1.06, 1, 0.78);
  chest.position.y = 0.99;
  body.add(chest);

  // Broad sculpted shoulder caps
  const shGeo = new THREE.SphereGeometry(0.095, 14, 12);
  const shL = new THREE.Mesh(shGeo, matCoat);
  shL.position.set(-0.21, 1.15, 0);
  const shR = shL.clone();
  shR.position.x = 0.21;
  body.add(shL, shR);

  // Tailored double-breasted waistcoat front + 4 individual brass buttons
  const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.125, 0.36, 14), matVest);
  vest.scale.set(0.95, 1, 0.78);
  vest.position.set(0, 0.96, 0.062);
  body.add(vest);

  for (const by of [0.85, 0.92, 0.99, 1.06]) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), matBrass);
    btn.position.set(0, by, 0.172);
    body.add(btn);
  }

  // Notched tailcoat lapels
  const lapelL = new THREE.Mesh(new RoundedBoxGeometry(0.065, 0.28, 0.035, 2, 0.01), matCoat);
  lapelL.position.set(-0.105, 1.04, 0.145);
  lapelL.rotation.z = -0.22;
  const lapelR = lapelL.clone();
  lapelR.position.x = 0.105;
  lapelR.rotation.z = 0.22;
  body.add(lapelL, lapelR);

  // Split tailored coattails in back
  const tailGeo = new RoundedBoxGeometry(0.14, 0.36, 0.04, 2, 0.015);
  const tailL = new THREE.Mesh(tailGeo, matCoat);
  tailL.position.set(-0.08, 0.58, -0.11);
  tailL.rotation.x = 0.14;
  const tailR = tailL.clone();
  tailR.position.x = 0.08;
  body.add(tailL, tailR);

  // Crisp Starched Wing Collar + Silk Bow Tie
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.12, 12), matSkin);
  neck.position.y = 1.24;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.09, 0.065, 14), matCollar);
  collar.position.y = 1.22;
  const bowL = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.09, 8), matBrass);
  bowL.rotation.z = -Math.PI / 2;
  bowL.position.set(-0.042, 1.19, 0.11);
  const bowR = bowL.clone();
  bowR.rotation.z = Math.PI / 2;
  bowR.position.x = 0.042;
  const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), matBrass);
  bowKnot.position.set(0, 1.19, 0.115);
  body.add(neck, collar, bowL, bowR, bowKnot);

  // Swinging Brass Pocket Watch & Chain
  const watchPivot = new THREE.Group();
  watchPivot.position.set(0.06, 0.94, 0.175);
  const watchChain = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.007, 6, 14, Math.PI), matBrass);
  watchChain.rotation.z = Math.PI;
  watchChain.position.y = -0.025;
  const watchDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.016, 14), matBrass);
  watchDisc.rotation.x = Math.PI / 2;
  watchDisc.position.set(0.05, -0.05, 0.008);
  watchPivot.add(watchChain, watchDisc);
  body.add(watchPivot);

  // ---- Holiday Wardrobe Add-On Layers (toggle per theme!) ----
  // 1) Christmas plush ivory faux-fur collar, cuffs & coat hem
  const christmasFur = new THREE.Group();
  const furCollar = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.042, 10, 20), matFur);
  furCollar.rotation.x = Math.PI / 2;
  furCollar.position.set(0, 1.19, 0.01);
  const furHem = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.042, 10, 22), matFur);
  furHem.rotation.x = Math.PI / 2;
  furHem.position.set(0, 0.65, 0);
  christmasFur.add(furCollar, furHem);
  christmasFur.visible = false;
  body.add(christmasFur);

  // 2) Halloween sweeping Victorian Inverness cloak with crimson lining & high collar
  const halloweenCape = new THREE.Group();
  const capeOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.36, 0.78, 16, 1, true, Math.PI * 0.25, Math.PI * 1.5),
    matCoat
  );
  capeOuter.position.set(0, 0.84, -0.04);
  const capeInner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.172, 0.35, 0.77, 16, 1, true, Math.PI * 0.25, Math.PI * 1.5),
    matCapeLining
  );
  capeInner.position.set(0, 0.84, -0.04);
  const highCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.11, 0.16, 14, 1, true, Math.PI * 0.4, Math.PI * 1.2),
    matCapeLining
  );
  highCollar.position.set(0, 1.28, -0.03);
  halloweenCape.add(capeOuter, capeInner, highCollar);
  halloweenCape.visible = false;
  body.add(halloweenCape);

  // 3) Sakura silk blossom lapel pin
  const sakuraPin = new THREE.Group();
  const pinMat = motherOfPearlMat(0xffbdd6);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), pinMat);
    petal.scale.set(1.2, 0.8, 0.45);
    petal.position.set(-0.11 + Math.cos(a) * 0.025, 1.07 + Math.sin(a) * 0.025, 0.172);
    sakuraPin.add(petal);
  }
  sakuraPin.visible = false;
  body.add(sakuraPin);

  // 4) Fontaine (Neuvillette x Arlecchino) Judge Mantlet, Ruffled Jabot, Crimson Brooch & Hydro Trim!
  const fontaineRegalia = new THREE.Group();
  const hydroCyanMat = new THREE.MeshBasicMaterial({ color: 0x4ad8ff, toneMapped: false });
  const arleCrimsonMat = new THREE.MeshPhysicalMaterial({ color: 0xd11e30, roughness: 0.22, clearcoat: 0.9 });
  const mantletMat = new THREE.MeshPhysicalMaterial({ color: 0x153166, roughness: 0.45, sheen: 0.9, side: THREE.DoubleSide });
  // Flowing Neuvillette royal-blue scalloped shoulder mantlet
  const mantlet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.34, 0.34, 24, 1, true, Math.PI * 0.18, Math.PI * 1.64),
    mantletMat
  );
  mantlet.position.set(0, 1.07, -0.02);
  // Glowing Hydro-cyan trim along mantlet hem
  const hydroTrim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.012, 8, 24, Math.PI * 1.5), hydroCyanMat);
  hydroTrim.rotation.x = Math.PI / 2;
  hydroTrim.rotation.z = Math.PI * 0.75;
  hydroTrim.position.set(0, 0.91, -0.02);
  // Crisp white ruffled jabot + Arlecchino crimson-diamond jewel at collar
  const jabot = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.18, 14), matCollar);
  jabot.rotation.x = Math.PI;
  jabot.position.set(0, 1.11, 0.15);
  const crimsonGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), arleCrimsonMat);
  crimsonGem.scale.set(0.8, 1.3, 0.55);
  crimsonGem.position.set(0, 1.18, 0.165);
  // Gilded Fontaine shoulder epaulettes
  for (const sx of [-0.21, 0.21]) {
    const ep = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.03, 0.11, 2, 0.01), matBrass);
    ep.position.set(sx, 1.21, 0);
    fontaineRegalia.add(ep);
  }
  fontaineRegalia.add(mantlet, hydroTrim, jabot, crimsonGem);
  fontaineRegalia.visible = false;
  body.add(fontaineRegalia);

  // 5) Stardew Valley Farmer Suspenders & Red Kerchief!
  const stardewFarmer = new THREE.Group();
  const denimMat = new THREE.MeshStandardMaterial({ color: 0x355887, roughness: 0.72 });
  const kerchiefMat = new THREE.MeshStandardMaterial({ color: 0xc93a32, roughness: 0.65 });
  for (const sx of [-0.078, 0.078]) {
    const strap = new THREE.Mesh(new RoundedBoxGeometry(0.036, 0.34, 0.025, 2, 0.008), denimMat);
    strap.position.set(sx, 0.98, 0.16);
    const buckle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 10), matBrass);
    buckle.rotation.x = Math.PI / 2;
    buckle.position.set(sx, 0.87, 0.175);
    stardewFarmer.add(strap, buckle);
  }
  const kerchief = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.16, 4), kerchiefMat);
  kerchief.rotation.x = Math.PI;
  kerchief.rotation.y = Math.PI / 4;
  kerchief.position.set(0, 1.13, 0.145);
  stardewFarmer.add(kerchief);
  stardewFarmer.visible = false;
  body.add(stardewFarmer);

  // ---- Articulated Arms (Shoulder -> Upper Arm -> Elbow -> Forearm -> Cuff -> Hand) ----
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.22, 1.14, 0);
  const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.25, 10), matCoat);
  lUpper.position.set(-0.02, -0.125, 0);
  const lFore = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.038, 0.24, 10), matCoat);
  lFore.position.set(-0.03, -0.35, 0.02);
  const lCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 10), matCollar);
  lCuff.position.set(-0.03, -0.47, 0.025);
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), matSkin);
  lHand.scale.set(0.9, 1.1, 0.85);
  lHand.position.set(-0.03, -0.51, 0.03);
  leftArmPivot.add(lUpper, lFore, lCuff, lHand);
  body.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.22, 1.14, 0);
  const rUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.25, 10), matCoat);
  rUpper.position.set(0.02, -0.125, 0);
  const rFore = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.038, 0.24, 10), matCoat);
  rFore.position.set(0.03, -0.35, 0.035);
  rFore.rotation.x = -0.18;
  const rCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 10), matCollar);
  rCuff.position.set(0.035, -0.46, 0.06);
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), matSkin);
  rHand.position.set(0.04, -0.5, 0.075);
  rightArmPivot.add(rUpper, rFore, rCuff, rHand);

  // Sculpted Brass Crook Walking Cane (with optional Neuvillette glowing Hydro cane gem!)
  const caneGroup = new THREE.Group();
  caneGroup.position.set(0.05, -0.49, 0.09);
  const caneShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.012, 0.66, 8), matBrass);
  caneShaft.position.y = -0.3;
  const caneCrook = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.015, 8, 14, Math.PI), matBrass);
  caneCrook.position.set(0.045, 0.03, 0);
  const caneHydroGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.034, 0), hydroCyanMat);
  caneHydroGem.scale.set(0.75, 1.35, 0.75);
  caneHydroGem.position.set(0.045, 0.02, 0);
  caneHydroGem.visible = false;
  caneGroup.add(caneShaft, caneCrook, caneHydroGem);
  rightArmPivot.add(caneGroup);
  body.add(rightArmPivot);

  // ---- Anatomically Sculpted Realistic Head ----
  const head = new THREE.Group();
  head.position.set(0, 1.43, 0);
  body.add(head);

  // Cranium + subtly tapered jawline/chin
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.155, 22, 18), matSkin);
  cranium.scale.set(0.92, 1.06, 0.96);
  cranium.position.y = 0.02;
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.122, 18, 14), matSkin);
  jaw.scale.set(0.86, 0.88, 0.92);
  jaw.position.set(0, -0.065, 0.015);
  head.add(cranium, jaw);

  // Sculpted nose bridge & ears
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.062, 8), matSkin);
  nose.rotation.x = Math.PI * 0.38;
  nose.position.set(0, -0.008, 0.148);
  const earGeo = new THREE.SphereGeometry(0.032, 10, 8);
  const earL = new THREE.Mesh(earGeo, matSkin);
  earL.scale.set(0.55, 1.15, 0.8);
  earL.position.set(-0.142, 0, -0.01);
  const earR = earL.clone();
  earR.position.x = 0.142;
  head.add(nose, earL, earR);

  // Neatly trimmed hair around temples/back
  const hairBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.158, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.6),
    matHair
  );
  hairBack.scale.set(0.94, 0.98, 0.98);
  hairBack.position.set(0, 0.035, -0.012);
  head.add(hairBack);

  // Expressive Realistic Eyes (sclera + dark iris + eyebrows)
  const scleraMat = new THREE.MeshPhysicalMaterial({ color: 0xfbfbfb, roughness: 0.08, clearcoat: 1.0 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x10131c, roughness: 0.1 });
  for (const ex of [-0.052, 0.052]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), scleraMat);
    sclera.position.set(ex, 0.02, 0.126);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), pupilMat);
    pupil.position.set(ex, 0.02, 0.144);
    const brow = new THREE.Mesh(new RoundedBoxGeometry(0.048, 0.011, 0.014, 1, 0.004), matHair);
    brow.position.set(ex, 0.056, 0.138);
    brow.rotation.z = ex < 0 ? 0.08 : -0.08;
    head.add(sclera, pupil, brow);
  }

  // Gleaming Brass Monocle + Iridescent Glass Lens
  const monocleRim = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.007, 8, 20), matBrass);
  monocleRim.position.set(0.054, 0.02, 0.155);
  const monocleGlass = new THREE.Mesh(
    new THREE.CircleGeometry(0.042, 16),
    opalGlassMat({ emissive: new THREE.Color(0xb8f0e8), emissiveIntensity: 0.35, transparent: true, opacity: 0.45 })
  );
  monocleGlass.position.set(0.054, 0.02, 0.153);
  head.add(monocleRim, monocleGlass);

  // Sculpted Curled Handlebar Mustache
  const stacheL = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.012, 8, 12, Math.PI * 1.18), matHair);
  stacheL.position.set(-0.036, -0.048, 0.135);
  stacheL.rotation.z = Math.PI * 0.92;
  const stacheR = stacheL.clone();
  stacheR.position.x = 0.036;
  stacheR.rotation.z = Math.PI * 0.08;
  stacheR.rotation.y = Math.PI;
  head.add(stacheL, stacheR);

  // ---- Hat Pivot (Standard Bowler + Holiday Hat Add-Ons!) ----
  const hatPivot = new THREE.Group();
  hatPivot.position.set(0, 0.135, 0);

  const bowlerDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.156, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    matHat
  );
  // Tall Victorian Top-Hat crown for Halloween!
  const topHatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.132, 0.26, 20), matHat);
  topHatCrown.position.y = 0.13;
  topHatCrown.visible = false;

  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.158, 0.038, 22), matHatBand);
  hatBand.position.y = 0.022;
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.215, 0.02, 24), matHat);
  hatBrim.position.y = 0.002;

  // Christmas holly & scarlet berries tucked in hat band
  const hollyGroup = new THREE.Group();
  const hollyLeafMat = new THREE.MeshStandardMaterial({ color: 0x165e32, roughness: 0.45 });
  const berryMat = new THREE.MeshPhysicalMaterial({ color: 0xd92130, roughness: 0.15, clearcoat: 1.0 });
  const leaf1 = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), hollyLeafMat);
  leaf1.scale.set(1.5, 0.65, 0.35);
  leaf1.position.set(-0.14, 0.055, 0.11);
  leaf1.rotation.z = 0.45;
  const leaf2 = leaf1.clone();
  leaf2.position.set(-0.11, 0.075, 0.125);
  leaf2.rotation.z = -0.35;
  const berry1 = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), berryMat);
  berry1.position.set(-0.135, 0.05, 0.138);
  const berry2 = berry1.clone();
  berry2.position.set(-0.115, 0.042, 0.145);
  hollyGroup.add(leaf1, leaf2, berry1, berry2);
  hollyGroup.visible = false;

  // Wide woven golden straw brim for Stardew Farmer!
  const strawBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.022, 28), matHat);
  strawBrim.position.y = 0.002;
  strawBrim.visible = false;

  hatPivot.add(bowlerDome, topHatCrown, hatBand, hatBrim, strawBrim, hollyGroup);
  head.add(hatPivot);

  // Enable clean soft shadow casting across Bartholomew's meshes
  root.traverse((obj) => {
    if (obj.isMesh && obj !== shadow) {
      obj.castShadow = true;
    }
  });

  return {
    root,
    body,
    head,
    hatPivot,
    leftLeg,
    rightLeg,
    leftArmPivot,
    rightArmPivot,
    watchPivot,
    monocleGlass,
    materials: { matCoat, matVest, matHat, matHatBand, matBrass },
    wardrobe: {
      christmasFur,
      halloweenCape,
      sakuraPin,
      fontaineRegalia,
      stardewFarmer,
      strawBrim,
      caneHydroGem,
      bowlerDome,
      topHatCrown,
      hatBrim,
      hollyGroup,
    },
  };
}

/**
 * Build the 4 Realistic Detailed 3D Friends (with theme-matched materials & blinking Watcher!)
 */
function buildFriends3D(shadowTex, acetateSheenTex) {
  const matPearl = motherOfPearlMat(PEARL_PALETTE.nacre);
  const matBrass = champagneBrassMat(PEARL_PALETTE.champagne);
  const matDark = obsidianPearlMat(0x0d101b, { roughness: 0.14, clearcoat: 1.0 });
  const matLeather = new THREE.MeshPhysicalMaterial({ color: 0x16141d, roughness: 0.25, clearcoat: 0.85 });

  function wrapFriend(name, innerGroup, hatY) {
    const root = new THREE.Group();
    root.name = name;
    root.visible = false;

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.56),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.68, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.01;
    root.add(shadow);

    // Sculpted miniature boots with brass gaiters
    for (const fx of [-0.085, 0.085]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.019, 0.2, 10), matBrass);
      leg.position.set(fx, 0.125, 0);
      const boot = new THREE.Mesh(new RoundedBoxGeometry(0.068, 0.048, 0.125, 2, 0.018), matLeather);
      boot.position.set(fx, 0.028, 0.026);
      innerGroup.add(leg, boot);
    }

    const partyHat = buildPartyHat(matPearl, matBrass);
    partyHat.position.y = hatY;
    innerGroup.add(partyHat);

    root.add(innerGroup);
    return {
      name,
      root,
      body: innerGroup,
      partyHat,
      hopTween: null,
      setPartyHat(on) {
        partyHat.visible = Boolean(on);
      },
    };
  }

  // 1. Drip: High-subdivision Translucent Blown-Glass Crystal Droplet + Glowing Core
  const dripBody = new THREE.Group();
  const dripPts = [];
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    const y = t * 0.66;
    const r = Math.sin(Math.pow(t, 0.64) * Math.PI) * 0.235 * (1 - t * 0.22);
    dripPts.push(new THREE.Vector2(Math.max(0.001, r), y));
  }
  const dripOuterMat = new THREE.MeshPhysicalMaterial({
    color: 0x9fe4de,
    roughness: 0.06,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    iridescence: 1.0,
    iridescenceIOR: 1.45,
    transparent: true,
    opacity: 0.86,
  });
  const dripCoreMat = new THREE.MeshBasicMaterial({ color: 0xc2f7f0, toneMapped: false });
  const dropMesh = new THREE.Mesh(new THREE.LatheGeometry(dripPts, 28), dripOuterMat);
  dropMesh.position.y = 0.19;
  const dropCore = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), dripCoreMat);
  dropCore.position.y = 0.42;
  const scleraMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, clearcoat: 1.0 });
  for (const ex of [-0.068, 0.068]) {
    const sc = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), scleraMat);
    sc.position.set(ex, 0.45, 0.195);
    const pu = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), matDark);
    pu.position.set(ex, 0.45, 0.22);
    dripBody.add(sc, pu);
  }
  // Junimo forest-spirit sprout stem + tiny leaf on top of Drip for Stardew mode!
  const junimoSprout = new THREE.Group();
  const stemMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.014, 0.14, 8),
    new THREE.MeshStandardMaterial({ color: 0x3b7a2c, roughness: 0.6 })
  );
  stemMesh.position.set(0, 0.88, 0);
  const sproutLeaf = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x7be05c, roughness: 0.45 })
  );
  sproutLeaf.scale.set(1.4, 0.45, 0.8);
  sproutLeaf.position.set(0.06, 0.94, 0);
  sproutLeaf.rotation.z = 0.35;
  junimoSprout.add(stemMesh, sproutLeaf);
  junimoSprout.visible = false;
  dripBody.add(dropMesh, dropCore, junimoSprout);

  // 2. Reel: Realistic Dual-Flange Machined 35mm Cinema Film Reel with Wound Celluloid Spool
  const reelBody = new THREE.Group();
  const reelMetalMat = champagneBrassMat(PEARL_PALETTE.champagne);
  const filmSpoolMat = new THREE.MeshPhysicalMaterial({ color: 0x16141a, roughness: 0.18, clearcoat: 0.95 });
  const flangeF = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.028, 28), reelMetalMat);
  flangeF.rotation.x = Math.PI / 2;
  flangeF.position.set(0, 0.49, 0.065);
  const flangeB = flangeF.clone();
  flangeB.position.z = -0.065;
  const filmSpool = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.11, 24), filmSpoolMat);
  filmSpool.rotation.x = Math.PI / 2;
  filmSpool.position.y = 0.49;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.158, 20), matPearl);
  hub.rotation.x = Math.PI / 2;
  hub.position.y = 0.49;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.034, 12), matDark);
    hole.rotation.x = Math.PI / 2;
    hole.position.set(Math.cos(a) * 0.195, 0.49 + Math.sin(a) * 0.195, 0.066);
    reelBody.add(hole);
  }
  for (const ex of [-0.046, 0.046]) {
    const sc = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 10), scleraMat);
    sc.position.set(ex, 0.51, 0.08);
    const pu = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), matDark);
    pu.position.set(ex, 0.51, 0.1);
    reelBody.add(sc, pu);
  }
  reelBody.add(flangeF, flangeB, filmSpool, hub);

  // 3. Ticket: Layered Archival Matte Paper Ticket + Glossy Transparent Acetate Glaze Overlay!
  const ticketBody = new THREE.Group();
  const ticketPrintMat = new THREE.MeshStandardMaterial({
    map: createTicketPrintTexture(getTheme('pearlescent')),
    roughness: 0.9, // tactile matte stock underneath!
  });
  const ticketCore = new THREE.Mesh(new RoundedBoxGeometry(0.45, 0.54, 0.08, 2, 0.02), matBrass);
  ticketCore.position.y = 0.48;
  const ticketFront = new THREE.Mesh(new THREE.PlaneGeometry(0.41, 0.5), ticketPrintMat);
  ticketFront.position.set(0, 0.48, 0.044);
  // Crisp transparent glossy acetate overlay hovering 0.014 units off the ticket print!
  const ticketGlaze = new THREE.Mesh(new THREE.PlaneGeometry(0.43, 0.52), acetateGlazeMat({ opacity: 0.25 }));
  ticketGlaze.position.set(0, 0.48, 0.058);
  const ticketSheen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.43, 0.52),
    new THREE.MeshBasicMaterial({ map: acetateSheenTex, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  ticketSheen.position.set(0, 0.48, 0.061);
  for (const ex of [-0.058, 0.058]) {
    const sc = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), scleraMat);
    sc.position.set(ex, 0.51, 0.052);
    const pu = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), matDark);
    pu.position.set(ex, 0.51, 0.072);
    ticketBody.add(sc, pu);
  }
  ticketBody.add(ticketCore, ticketFront, ticketGlaze, ticketSheen);

  // 4. The Watcher: Ornate Miniature Brass & Porcelain Blinking Ocular Automaton!
  const watcherBody = new THREE.Group();
  const eyeOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 24, 20),
    new THREE.MeshPhysicalMaterial({ color: 0xf8f5fb, roughness: 0.08, clearcoat: 1.0 })
  );
  eyeOrb.position.y = 0.48;
  const irisMat = new THREE.MeshBasicMaterial({ map: createIrisTexture(0x8fe2da) });
  const irisMesh = new THREE.Mesh(new THREE.CircleGeometry(0.14, 24), irisMat);
  irisMesh.position.set(0, 0.48, 0.236);
  const corneaLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.45),
    acetateGlazeMat({ opacity: 0.3, iridescence: 0.9 })
  );
  corneaLens.rotation.x = Math.PI / 2;
  corneaLens.position.set(0, 0.48, 0.14);

  // Articulated brass mechanical eyelids that blink!
  const upperLid = new THREE.Mesh(
    new THREE.SphereGeometry(0.256, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.46),
    matBrass
  );
  upperLid.position.y = 0.48;
  upperLid.rotation.x = -0.78;
  const lowerLid = new THREE.Mesh(
    new THREE.SphereGeometry(0.254, 20, 12, 0, Math.PI * 2, Math.PI * 0.54, Math.PI * 0.46),
    matBrass
  );
  lowerLid.position.y = 0.48;
  lowerLid.rotation.x = 0.65;
  watcherBody.add(eyeOrb, irisMesh, corneaLens, upperLid, lowerLid);

  const friendsObj = {
    drip: wrapFriend('drip', dripBody, 0.8),
    reel: wrapFriend('reel', reelBody, 0.77),
    ticket: wrapFriend('ticket', ticketBody, 0.75),
    watcher: wrapFriend('watcher', watcherBody, 0.73),
  };
  for (const f of Object.values(friendsObj)) {
    f.body.traverse((obj) => {
      if (obj.isMesh) obj.castShadow = true;
    });
  }

  return {
    friends: friendsObj,
    handles: {
      dripOuterMat,
      dripCoreMat,
      junimoSprout,
      reelMetalMat,
      ticketPrintMat,
      irisMat,
      upperLid,
    },
  };
}

export function createCharacters(scene, camera) {
  const group = new THREE.Group();
  group.name = 'RealisticCharacters3D';
  scene.add(group);

  const shadowTex = createContactShadowTexture();
  const acetateSheenTex = createAcetateSheenTexture();

  const barth = buildBartholomew3D(shadowTex);
  const SIDEWALK_Y = TOWN_METRICS.sidewalkY;
  const START_X = TOWN_METRICS.startX + 0.4;
  const DOOR_X = TOWN_METRICS.doorX;
  const WALK_Z = TOWN_METRICS.walkZ;

  barth.root.position.set(START_X, SIDEWALK_Y, WALK_Z);
  group.add(barth.root);

  const { friends, handles: friendHandles } = buildFriends3D(shadowTex, acetateSheenTex);
  for (const f of Object.values(friends)) group.add(f.root);

  const sleepZMat = new THREE.SpriteMaterial({
    map: createSleepZTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const sleepZSprite = new THREE.Sprite(sleepZMat);
  sleepZSprite.scale.set(0.62, 0.62, 1);
  sleepZSprite.visible = false;
  group.add(sleepZSprite);

  const bubbleEl = document.getElementById('speech-bubble');
  let bubbleVisible = false;
  let bubbleTween = null;
  const projVec = new THREE.Vector3();

  function showSpeech(text, { bravo = false, duration = 2.6 } = {}) {
    if (!bubbleEl) return;
    if (bubbleTween) bubbleTween.kill();
    bubbleEl.textContent = text;
    bubbleEl.classList.toggle('is-bravo', bravo);
    bubbleVisible = true;

    if (isReducedMotion()) {
      bubbleEl.style.opacity = '1';
      bubbleTween = gsap.delayedCall(duration, () => {
        bubbleEl.style.opacity = '0';
        bubbleVisible = false;
      });
      return;
    }

    bubbleTween = gsap.timeline({ onComplete: () => (bubbleVisible = false) });
    bubbleTween
      .fromTo(bubbleEl, { opacity: 0, scale: 0.78 }, { opacity: 1, scale: 1, duration: 0.25, ease: 'back.out(2)' })
      .to(bubbleEl, { opacity: 0, duration: 0.35, ease: 'power1.in' }, `+=${duration}`);
  }

  function updateSpeechProjection() {
    if (!bubbleEl || !bubbleVisible) return;
    projVec.copy(barth.root.position);
    projVec.y += 1.98;
    projVec.project(camera);

    if (projVec.z < -1 || projVec.z > 1) {
      bubbleEl.style.visibility = 'hidden';
      return;
    }
    bubbleEl.style.visibility = 'visible';
    const canvas = document.getElementById('scene-canvas');
    const w = canvas ? canvas.clientWidth : window.innerWidth;
    const h = canvas ? canvas.clientHeight : window.innerHeight;
    bubbleEl.style.left = `${((projVec.x * 0.5 + 0.5) * w).toFixed(1)}px`;
    bubbleEl.style.top = `${((-projVec.y * 0.5 + 0.5) * h).toFixed(1)}px`;
  }

  let mode = 'idle';
  let walkTween = null;
  let sleepZTween = null;
  let tipTween = null;
  let animClock = 0;

  function stopSleepZ() {
    if (sleepZTween) {
      sleepZTween.kill();
      sleepZTween = null;
    }
    sleepZSprite.visible = false;
    sleepZMat.opacity = 0;
  }

  function startSleepZ() {
    stopSleepZ();
    sleepZSprite.visible = true;
    const bx = TOWN_METRICS.benchPos.x + 0.25;
    const by = TOWN_METRICS.benchPos.y + 1.65;
    const bz = TOWN_METRICS.benchPos.z + 0.24;
    if (isReducedMotion()) {
      sleepZSprite.position.set(bx, by + 0.25, bz);
      sleepZMat.opacity = 0.8;
      return;
    }
    sleepZTween = gsap.timeline({ repeat: -1 });
    sleepZTween
      .set(sleepZSprite.position, { x: bx, y: by, z: bz })
      .set(sleepZMat, { opacity: 0 })
      .to(sleepZMat, { opacity: 0.92, duration: 0.45 }, 0)
      .to(sleepZSprite.position, { x: bx + 0.35, y: by + 0.85, duration: 2.2, ease: 'sine.out' }, 0)
      .to(sleepZMat, { opacity: 0, duration: 0.7 }, 1.5);
  }

  function stopFriendHops() {
    for (const f of Object.values(friends)) {
      if (f.hopTween) {
        f.hopTween.kill();
        f.hopTween = null;
      }
      f.body.position.y = 0;
    }
  }

  function hideFriends(immediate = false) {
    stopFriendHops();
    for (const f of Object.values(friends)) {
      if (immediate || isReducedMotion()) {
        f.root.visible = false;
        f.root.scale.setScalar(1);
      } else if (f.root.visible) {
        gsap.to(f.root.scale, {
          x: 0.01,
          y: 0.01,
          z: 0.01,
          duration: 0.26,
          ease: 'power2.in',
          onComplete: () => {
            f.root.visible = false;
            f.root.scale.setScalar(1);
          },
        });
      }
    }
  }

  function startGentleHop(friend, amp = 0.14, dur = 0.46, delay = 0) {
    if (friend.hopTween) friend.hopTween.kill();
    if (isReducedMotion()) {
      friend.body.position.y = 0;
      return;
    }
    friend.hopTween = gsap.to(friend.body.position, {
      y: amp,
      duration: dur,
      delay,
      repeat: -1,
      yoyo: true,
      ease: 'sine.out',
    });
  }

  function showFriendsStandingQuietly({ includeWatcher = false } = {}) {
    stopFriendHops();
    const layout = [
      { key: 'drip', x: DOOR_X - 1.72, z: WALK_Z - 0.15, delay: 0 },
      { key: 'reel', x: DOOR_X - 0.92, z: WALK_Z - 0.26, delay: 0.14 },
      { key: 'ticket', x: DOOR_X + 1.02, z: WALK_Z - 0.2, delay: 0.26 },
    ];
    if (includeWatcher) {
      layout.push({ key: 'watcher', x: DOOR_X + 1.88, z: WALK_Z - 0.12, delay: 0.36 });
    } else {
      friends.watcher.root.visible = false;
    }
    for (const item of layout) {
      const f = friends[item.key];
      f.setPartyHat(false);
      f.root.visible = true;
      f.root.scale.setScalar(1);
      f.root.position.set(item.x, SIDEWALK_Y, item.z);
      f.root.rotation.y = 0;
      startGentleHop(f, 0.1, 0.56, item.delay);
    }
  }

  function hopFriendsOutOfDoors({ includeWatcher = false, partyHats = true } = {}) {
    stopFriendHops();
    const doorOriginZ = TOWN_METRICS.facadeZ - 0.1;
    const spots = [
      { key: 'drip', x: DOOR_X - 1.82, z: WALK_Z - 0.1 },
      { key: 'reel', x: DOOR_X - 0.96, z: WALK_Z - 0.22 },
      { key: 'ticket', x: DOOR_X + 1.02, z: WALK_Z - 0.18 },
    ];
    if (includeWatcher) {
      spots.push({ key: 'watcher', x: DOOR_X + 1.92, z: WALK_Z - 0.08 });
    } else {
      friends.watcher.root.visible = false;
    }

    spots.forEach((spot, idx) => {
      const f = friends[spot.key];
      f.setPartyHat(partyHats);
      f.root.visible = true;
      f.root.rotation.y = 0;
      if (isReducedMotion()) {
        f.root.scale.setScalar(1);
        f.root.position.set(spot.x, SIDEWALK_Y, spot.z);
        return;
      }
      f.root.position.set(DOOR_X, SIDEWALK_Y, doorOriginZ);
      f.root.scale.setScalar(0.15);
      const tl = gsap.timeline({
        delay: 0.18 + idx * 0.14,
        onComplete: () => startGentleHop(f, 0.18, 0.4, idx * 0.08),
      });
      tl.to(f.root.scale, { x: 1, y: 1, z: 1, duration: 0.28, ease: 'back.out(1.8)' }, 0)
        .to(f.root.position, { x: spot.x, z: spot.z, duration: 0.72, ease: 'power2.out' }, 0)
        .to(
          f.body.position,
          {
            keyframes: [
              { y: 0.5, duration: 0.22, ease: 'power2.out' },
              { y: 0, duration: 0.18, ease: 'bounce.out' },
              { y: 0.32, duration: 0.16, ease: 'power2.out' },
              { y: 0, duration: 0.16, ease: 'bounce.out' },
            ],
          },
          0
        );
    });
  }

  function formDayLineup() {
    if (walkTween) walkTween.kill();
    stopSleepZ();
    mode = 'celebrate';
    const dur = isReducedMotion() ? 0 : 0.65;
    gsap.to(barth.root.position, { x: DOOR_X, y: SIDEWALK_Y, z: WALK_Z + 0.08, duration: dur, ease: 'power2.out' });
    gsap.to(barth.root.rotation, { y: 0, duration: dur * 0.5 });

    const lineup = [
      { key: 'drip', x: DOOR_X - 2.08, z: WALK_Z },
      { key: 'reel', x: DOOR_X - 1.04, z: WALK_Z + 0.02 },
      { key: 'ticket', x: DOOR_X + 1.04, z: WALK_Z + 0.02 },
      { key: 'watcher', x: DOOR_X + 2.08, z: WALK_Z },
    ];
    lineup.forEach((item, idx) => {
      const f = friends[item.key];
      f.setPartyHat(true);
      if (!f.root.visible) {
        f.root.visible = true;
        f.root.position.set(DOOR_X, SIDEWALK_Y, TOWN_METRICS.facadeZ - 0.05);
        f.root.scale.setScalar(0.2);
      }
      if (f.hopTween) f.hopTween.kill();
      gsap.to(f.root.scale, { x: 1, y: 1, z: 1, duration: dur * 0.5 });
      gsap.to(f.root.position, {
        x: item.x,
        y: SIDEWALK_Y,
        z: item.z,
        duration: dur,
        delay: isReducedMotion() ? 0 : idx * 0.08,
        ease: 'power2.out',
        onComplete: () => startGentleHop(f, 0.22, 0.38, idx * 0.1),
      });
    });
  }

  function startHatTipping(duration = 3.2) {
    if (tipTween) tipTween.kill();
    mode = 'celebrate';
    gsap.to(barth.root.rotation, { y: 0, duration: 0.25 });
    if (isReducedMotion()) {
      barth.hatPivot.position.y = 0.28;
      barth.hatPivot.rotation.z = 0.24;
      return;
    }
    const repeats = Math.max(4, Math.round(duration / 0.42));
    tipTween = gsap.timeline({
      repeat: repeats,
      onComplete: () => {
        gsap.to(barth.hatPivot.position, { y: 0.135, duration: 0.2 });
        gsap.to(barth.hatPivot.rotation, { z: 0, x: 0, duration: 0.2 });
        gsap.to(barth.leftArmPivot.rotation, { z: 0, duration: 0.2 });
        mode = 'idle';
      },
    });
    tipTween
      .to(barth.leftArmPivot.rotation, { z: -2.45, duration: 0.16, ease: 'power2.out' }, 0)
      .to(barth.hatPivot.position, { y: 0.33, duration: 0.18, ease: 'power2.out' }, 0.04)
      .to(barth.hatPivot.rotation, { z: 0.3, x: -0.14, duration: 0.18 }, 0.04)
      .to(barth.body.position, { y: 0.1, duration: 0.18, yoyo: true, repeat: 1 }, 0)
      .to(barth.hatPivot.position, { y: 0.135, duration: 0.18, ease: 'power2.in' }, 0.24)
      .to(barth.hatPivot.rotation, { z: 0, x: 0, duration: 0.18 }, 0.24)
      .to(barth.leftArmPivot.rotation, { z: -1.65, duration: 0.18 }, 0.24);
  }

  function resetPosture() {
    barth.body.position.y = 0;
    barth.body.rotation.set(0, 0, 0);
    barth.head.rotation.set(0, 0, 0);
    barth.hatPivot.position.y = 0.135;
    barth.hatPivot.rotation.set(0, 0, 0);
    barth.leftLeg.hip.rotation.set(0, 0, 0);
    barth.leftLeg.knee.rotation.set(0, 0, 0);
    barth.rightLeg.hip.rotation.set(0, 0, 0);
    barth.rightLeg.knee.rotation.set(0, 0, 0);
    barth.leftArmPivot.rotation.set(0, 0, 0);
    barth.rightArmPivot.rotation.set(0, 0, 0);
  }

  // Texture caches so switching themes NEVER allocates canvases or triggers shader recompiles!
  const ticketTexCache = new Map();
  const irisTexCache = new Map();

  function setTheme(themeId) {
    const theme = getTheme(themeId);
    const ch = theme.character;
    const m = barth.materials;
    const w = barth.wardrobe;

    m.matCoat.color.setHex(ch.coat);
    m.matVest.color.setHex(ch.vest);
    m.matHat.color.setHex(ch.hat);
    m.matHatBand.color.setHex(ch.hatBand);
    m.matBrass.color.setHex(theme.architecture.brass);
    barth.monocleGlass.material.emissive.setHex(ch.monocleGlow);

    // Toggle theme-specific holiday garments
    w.christmasFur.visible = theme.id === 'christmas';
    w.hollyGroup.visible = theme.id === 'christmas';
    w.halloweenCape.visible = theme.id === 'halloween';
    w.topHatCrown.visible = theme.id === 'halloween';
    w.bowlerDome.visible = theme.id !== 'halloween';
    w.hatBrim.visible = theme.id !== 'stardew';
    w.strawBrim.visible = theme.id === 'stardew';
    w.sakuraPin.visible = theme.id === 'sakura';
    w.fontaineRegalia.visible = theme.id === 'fontaine' || theme.id === 'stormwind';
    w.caneHydroGem.visible = theme.id === 'fontaine' || theme.id === 'stormwind';
    w.stardewFarmer.visible = theme.id === 'stardew';

    // Update friends' themed finishes using cached textures (zero needsUpdate recompile!)
    friendHandles.dripOuterMat.color.setHex(ch.dripColor);
    friendHandles.dripCoreMat.color.setHex(ch.dripColor);
    friendHandles.junimoSprout.visible = theme.id === 'stardew';
    friendHandles.reelMetalMat.color.setHex(ch.reelColor);

    if (!ticketTexCache.has(theme.id)) {
      ticketTexCache.set(theme.id, createTicketPrintTexture(theme));
    }
    friendHandles.ticketPrintMat.map = ticketTexCache.get(theme.id);

    if (!irisTexCache.has(theme.id)) {
      irisTexCache.set(theme.id, createIrisTexture(ch.watcherIris));
    }
    friendHandles.irisMat.map = irisTexCache.get(theme.id);
  }

  function update(sel, day, { animate = true, lastAction = null, celebrating = false } = {}) {
    if (tipTween && !celebrating) {
      tipTween.kill();
      tipTween = null;
    }

    if (!day || day.totalCount === 0 || !sel) {
      if (walkTween) walkTween.kill();
      mode = 'sleep';
      resetPosture();
      barth.root.position.set(
        TOWN_METRICS.benchPos.x,
        TOWN_METRICS.benchPos.y + 0.04,
        TOWN_METRICS.benchPos.z + 0.14
      );
      barth.root.rotation.y = 0;
      barth.leftLeg.hip.rotation.x = -1.3;
      barth.leftLeg.knee.rotation.x = 1.25;
      barth.rightLeg.hip.rotation.x = -1.3;
      barth.rightLeg.knee.rotation.x = 1.25;
      barth.hatPivot.position.y = 0.07;
      barth.hatPivot.rotation.x = 0.36;
      startSleepZ();
      hideFriends(true);
      return;
    }

    stopSleepZ();

    const targetX = START_X + (DOOR_X - START_X) * Math.max(0, Math.min(1, sel.progress));
    const dx = targetX - barth.root.position.x;

    if (lastAction && lastAction.type === 'deduct') {
      if (sel.done) showSpeech('Bravo!', { bravo: true, duration: 3.0 });
      else if (lastAction.sec > 0) showSpeech(`−${clock(lastAction.sec)}`, { bravo: false, duration: 2.4 });
    }

    if (!celebrating) {
      if (day.allDone) showFriendsStandingQuietly({ includeWatcher: true });
      else if (sel.done) showFriendsStandingQuietly({ includeWatcher: false });
      else hideFriends(!animate);
    }

    if (walkTween) {
      walkTween.kill();
      walkTween = null;
    }

    if (!animate || isReducedMotion() || Math.abs(dx) < 0.06) {
      resetPosture();
      barth.root.position.set(targetX, SIDEWALK_Y, WALK_Z);
      barth.root.rotation.y = 0;
      if (!celebrating) mode = 'idle';
      return;
    }

    resetPosture();
    mode = 'walk';
    gsap.to(barth.root.rotation, { y: dx >= 0 ? 0.62 : -0.62, duration: 0.22 });

    const walkDuration = Math.max(0.48, Math.min(2.6, Math.abs(dx) * 0.28));
    walkTween = gsap.to(barth.root.position, {
      x: targetX,
      y: SIDEWALK_Y,
      z: WALK_Z,
      duration: walkDuration,
      ease: 'power1.inOut',
      onComplete: () => {
        walkTween = null;
        resetPosture();
        gsap.to(barth.root.rotation, { y: 0, duration: 0.28, ease: 'power2.out' });
        if (mode === 'walk') mode = 'idle';
      },
    });
  }

  function tick(dt) {
    animClock += dt;

    if (!isReducedMotion()) {
      if (mode === 'walk') {
        const stride = animClock * 9.8;
        const s = Math.sin(stride);
        barth.body.position.y = Math.abs(s) * 0.065;
        barth.body.rotation.y = s * 0.09; // subtle natural torso counter-twist
        barth.leftLeg.hip.rotation.x = s * 0.56;
        barth.leftLeg.knee.rotation.x = Math.max(0, -s) * 0.52;
        barth.rightLeg.hip.rotation.x = -s * 0.56;
        barth.rightLeg.knee.rotation.x = Math.max(0, s) * 0.52;
        barth.rightArmPivot.rotation.x = -s * 0.36;
        barth.leftArmPivot.rotation.x = s * 0.34;
        barth.watchPivot.rotation.z = s * 0.2;
      } else if (mode === 'idle') {
        barth.body.position.y = Math.sin(animClock * 2.0) * 0.016;
        barth.head.rotation.y = Math.sin(animClock * 0.75) * 0.08;
        barth.watchPivot.rotation.z = Math.sin(animClock * 1.9) * 0.14;
        barth.rightArmPivot.rotation.x = Math.sin(animClock * 1.4) * 0.05;
        const glintWave = Math.max(0, Math.sin(animClock * 1.5 - 1.2) - 0.85) * 8;
        barth.monocleGlass.material.emissiveIntensity = 0.3 + glintWave * 1.6;
      } else if (mode === 'sleep') {
        barth.body.position.y = Math.sin(animClock * 1.3) * 0.015;
      }

      // Watcher periodic mechanical blink!
      const blinkCycle = animClock % 4.2;
      const blink = blinkCycle > 4.02 ? Math.sin(((blinkCycle - 4.02) / 0.18) * Math.PI) : 0;
      friendHandles.upperLid.rotation.x = -0.78 + blink * 0.82;
    }

    updateSpeechProjection();
  }

  return {
    group,
    update,
    tick,
    setTheme,
    showSpeech,
    hopFriendsOutOfDoors,
    formDayLineup,
    startHatTipping,
    hideFriends,
    getBartholomewPosition: () => barth.root.position,
  };
}
