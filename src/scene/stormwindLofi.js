import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TOWN_METRICS } from './town.js';
import { motherOfPearlMat, champagneBrassMat } from './materials.js';

function createAllianceBannerTexture() {
  const w = 256;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Deep Stormwind Alliance royal blue cloth
  ctx.fillStyle = '#15346b';
  ctx.fillRect(0, 0, w, h);

  // Gold woven border trim
  ctx.strokeStyle = '#e5be5c';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(26, 26, w - 52, h - 52);

  // Stylized golden Alliance Lion Crest medallion
  const cx = w / 2;
  const cy = h * 0.48;
  ctx.strokeStyle = '#e8c468';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.stroke();

  // Mane spikes
  ctx.fillStyle = '#e5be5c';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 68, cy + Math.sin(a) * 68);
    ctx.lineTo(cx + Math.cos(a - 0.16) * 46, cy + Math.sin(a - 0.16) * 46);
    ctx.lineTo(cx + Math.cos(a + 0.16) * 46, cy + Math.sin(a + 0.16) * 46);
    ctx.closePath();
    ctx.fill();
  }
  // Inner shield face
  ctx.fillStyle = '#15346b';
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f2d27a';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Bold heraldic lion brows, nose & crown
  ctx.fillStyle = '#f2d27a';
  ctx.beginPath();
  ctx.moveTo(cx - 20, cy - 10);
  ctx.lineTo(cx - 5, cy - 4);
  ctx.lineTo(cx - 18, cy + 2);
  ctx.moveTo(cx + 20, cy - 10);
  ctx.lineTo(cx + 5, cy - 4);
  ctx.lineTo(cx + 18, cy + 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx, cy - 2);
  ctx.lineTo(cx - 9, cy + 16);
  ctx.lineTo(cx + 9, cy + 16);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createParchmentPageTexture() {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ebd7ad';
  ctx.fillRect(0, 0, w, h);

  // Subtle parchment shading toward spine
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0.0, 'rgba(90, 62, 32, 0.25)');
  g.addColorStop(0.15, 'rgba(90, 62, 32, 0.0)');
  g.addColorStop(0.85, 'rgba(90, 62, 32, 0.0)');
  g.addColorStop(1.0, 'rgba(90, 62, 32, 0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Handwritten arcane script lines
  ctx.strokeStyle = 'rgba(72, 48, 28, 0.62)';
  ctx.lineWidth = 2;
  for (let y = 34; y < h - 28; y += 18) {
    ctx.beginPath();
    ctx.moveTo(26, y);
    for (let x = 36; x < w - 26; x += 18) {
      ctx.lineTo(x, y + Math.sin(x * 0.35 + y) * 3.2);
    }
    ctx.stroke();
  }

  // Arcane rune glyph glow on page corner
  ctx.strokeStyle = '#38c8ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w * 0.72, h * 0.72, 22, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRuneSpineTexture() {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#262b4d';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#4ee0ff';
  ctx.lineWidth = 6;
  ctx.shadowColor = '#4ee0ff';
  ctx.shadowBlur = 14;

  // Glowing Kirin Tor frost rune strokes
  ctx.beginPath();
  ctx.moveTo(64, 40);
  ctx.lineTo(94, 88);
  ctx.lineTo(64, 136);
  ctx.lineTo(34, 88);
  ctx.closePath();
  ctx.moveTo(64, 146);
  ctx.lineTo(64, 218);
  ctx.moveTo(38, 178);
  ctx.lineTo(90, 178);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createStormwindWorld(scene) {
  const tx = TOWN_METRICS.theaterX;
  const fz = TOWN_METRICS.facadeZ;

  const bannerTex = createAllianceBannerTexture();
  const pageTex = createParchmentPageTexture();
  const spineTex = createRuneSpineTexture();

  // Shared Stormwind Architectural Materials
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe3dfd5, roughness: 0.72 });
  const stoneDarkMat = new THREE.MeshStandardMaterial({ color: 0xc2bdb2, roughness: 0.78 });
  const blueRoofMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d4d96,
    roughness: 0.36,
    metalness: 0.12,
    clearcoat: 0.42,
  });
  const redRoofMat = new THREE.MeshStandardMaterial({ color: 0x9c3f36, roughness: 0.68 });
  const goldMat = champagneBrassMat(0xe8c05a);
  const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.6, side: THREE.DoubleSide });
  const canalWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x2da6db,
    emissive: 0x104c73,
    emissiveIntensity: 0.4,
    roughness: 0.08,
    clearcoat: 1.0,
    iridescence: 0.55,
    transparent: true,
    opacity: 0.9,
  });
  const arcaneGlowMat = new THREE.MeshBasicMaterial({ color: 0x6ce4ff, toneMapped: false });
  const frostCrystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x6ee4ff,
    emissive: 0x269be0,
    emissiveIntensity: 1.25,
    roughness: 0.08,
    clearcoat: 1.0,
    toneMapped: false,
  });

  // =========================================================================
  // PART 1: STORMWIND CITY EXTERIOR (Visible in BOTH Lofi Window & Town View!)
  // =========================================================================
  const exteriorGroup = new THREE.Group();
  exteriorGroup.name = 'StormwindExterior';
  exteriorGroup.visible = false;
  scene.add(exteriorGroup);

  // 1A. Iconic Stormwind Royal-Blue Steep Roof + Cathedral Belfry crowning Theater!
  const theaterBlueRoof = new THREE.Mesh(new THREE.ConeGeometry(6.5, 3.2, 4), blueRoofMat);
  theaterBlueRoof.rotation.y = Math.PI / 4;
  theaterBlueRoof.scale.set(1.08, 1.0, 0.86);
  theaterBlueRoof.position.set(tx, 8.65, fz - 3.5);
  const belfry = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 2.4, 8), stoneMat);
  belfry.position.set(tx, 10.6, fz - 3.5);
  const belfrySpire = new THREE.Mesh(new THREE.ConeGeometry(1.18, 2.6, 8), blueRoofMat);
  belfrySpire.position.set(tx, 13.0, fz - 3.5);
  const belfryTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), goldMat);
  belfryTip.position.set(tx, 14.4, fz - 3.5);
  exteriorGroup.add(theaterBlueRoof, belfry, belfrySpire, belfryTip);

  // Alliance Lion Banners draped along the Theater Pilasters
  for (const bx of [tx - 4.3, tx - 3.05, tx + 3.05, tx + 4.3]) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 1.95), bannerMat);
    b.position.set(bx, 5.45, fz + 0.25);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.68, 8), goldMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(bx, 6.45, fz + 0.26);
    exteriorGroup.add(b, rod);
  }

  // 1B. Iconic Stormwind White-Stone Turret with Blue Conical Roof (Wizard's Sanctum Mage Tower!)
  // Positioned cleanly in the left-midground so it frames perfectly inside Jaina's Lofi window!
  const towerX = -4.2;
  const towerZ = -5.6;
  const towerShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.9, 8.8, 20), stoneMat);
  towerShaft.position.set(towerX, 4.6, towerZ);
  const towerParapet = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 1.85, 0.95, 20), stoneMat);
  towerParapet.position.set(towerX, 9.25, towerZ);
  // Battlement crenels around turret top
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const crenel = new THREE.Mesh(new RoundedBoxGeometry(0.45, 0.5, 0.35, 1, 0.03), stoneMat);
    crenel.position.set(towerX + Math.cos(a) * 1.9, 9.85, towerZ + Math.sin(a) * 1.9);
    crenel.rotation.y = -a;
    exteriorGroup.add(crenel);
  }
  const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(2.15, 3.2, 20), blueRoofMat);
  towerRoof.position.set(towerX, 11.45, towerZ);
  const towerFinial = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), goldMat);
  towerFinial.position.set(towerX, 13.15, towerZ);
  // Swirling Kirin Tor arcane portal ring around Mage Tower!
  const arcaneRing = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.06, 8, 32), arcaneGlowMat);
  arcaneRing.rotation.x = Math.PI / 2.4;
  arcaneRing.position.set(towerX, 10.6, towerZ);
  exteriorGroup.add(towerShaft, towerParapet, towerRoof, towerFinial, arcaneRing);

  // Blue & Terracotta Medieval Roofs on Neighbor Buildings (Trade & Mage Quarters)
  const neighborRoofs = [
    { x: -5.0, y: 5.55, w: 4.1, h: 2.1, mat: redRoofMat, z: fz - 2.95 },
    { x: 9.95, y: 9.6, w: 4.3, h: 2.5, mat: blueRoofMat, z: fz - 3.2 },
    { x: -10.35, y: 7.7, w: 3.9, h: 2.2, mat: blueRoofMat, z: fz - 2.95 },
    { x: -14.95, y: 6.3, w: 3.3, h: 1.9, mat: redRoofMat, z: fz - 2.8 },
  ];
  for (const nr of neighborRoofs) {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(nr.w, nr.h, 4), nr.mat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(nr.x, nr.y, nr.z);
    exteriorGroup.add(roof);
  }

  // Distant Stormwind Cathedral Spires & Elwynn Mountain Peak Silhouette (visible out Jaina's window!)
  const peakMat = new THREE.MeshStandardMaterial({ color: 0x8ea4be, roughness: 0.9 });
  const peak = new THREE.Mesh(new THREE.ConeGeometry(5.5, 13.5, 6), peakMat);
  peak.position.set(-0.2, 6.2, -24);
  exteriorGroup.add(peak);

  // Soft sunlit cumulus clouds drifting above Stormwind
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xfaf5e8, transparent: true, opacity: 0.85, fog: false });
  const cloudGroup = new THREE.Group();
  for (const [cx, cy, cz, cs] of [
    [-7.5, 13.5, -26, 2.8],
    [-4.8, 14.5, -26, 3.4],
    [4.2, 13.2, -26, 3.0],
    [7.5, 12.6, -26, 2.4],
  ]) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(cs, 16, 12), cloudMat);
    puff.scale.set(1.5, 0.72, 0.6);
    puff.position.set(cx, cy, cz);
    cloudGroup.add(puff);
  }
  exteriorGroup.add(cloudGroup);

  // 1C. Stormwind Stone-Lined Canal & Arched White-Stone Canal Bridge (Foreground Town View!)
  const canalZ = 5.4;
  const canalWater = new THREE.Mesh(new THREE.PlaneGeometry(46, 3.6), canalWaterMat);
  canalWater.rotation.x = -Math.PI / 2;
  canalWater.position.set(0, 0.03, canalZ);
  // Carved stone canal walls on both banks
  const bankNear = new THREE.Mesh(new RoundedBoxGeometry(46, 0.42, 0.45, 2, 0.04), stoneMat);
  bankNear.position.set(0, 0.21, canalZ - 1.9);
  const bankFar = bankNear.clone();
  bankFar.position.z = canalZ + 1.9;
  exteriorGroup.add(canalWater, bankNear, bankFar);

  // Arching White-Stone Stormwind Canal Bridge right in front of the Theater!
  const bridgeX = tx;
  const bridgeArch = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.32, 10, 24, Math.PI),
    stoneMat
  );
  bridgeArch.rotation.y = Math.PI / 2;
  bridgeArch.scale.set(1.0, 0.55, 1.0);
  bridgeArch.position.set(bridgeX - 1.5, 0.15, canalZ);
  const bridgeArch2 = bridgeArch.clone();
  bridgeArch2.position.x = bridgeX + 1.5;
  const bridgeDeck = new THREE.Mesh(new RoundedBoxGeometry(3.4, 0.22, 4.4, 2, 0.04), stoneDarkMat);
  bridgeDeck.position.set(bridgeX, 0.65, canalZ);
  // Golden bridge bollards
  for (const bx of [-1.55, 1.55]) {
    for (const bz of [-1.95, 1.95]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.85, 10), stoneMat);
      post.position.set(bridgeX + bx, 0.95, canalZ + bz);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), goldMat);
      orb.position.set(bridgeX + bx, 1.44, canalZ + bz);
      exteriorGroup.add(post, orb);
    }
  }
  exteriorGroup.add(bridgeArch, bridgeArch2, bridgeDeck);

  // =========================================================================
  // PART 2: JAINA LOFI STUDY INTERIOR (Framing the open window onto Stormwind!)
  // =========================================================================
  const lofiGroup = new THREE.Group();
  lofiGroup.name = 'JainaLofiStudy';
  lofiGroup.visible = false;
  scene.add(lofiGroup);

  // Warm cozy oak wood & stone interior palette (matte-satin finishes so bloom never washes out!)
  const oakMat = new THREE.MeshStandardMaterial({ color: 0x694227, roughness: 0.78 });
  const oakDarkMat = new THREE.MeshStandardMaterial({ color: 0x3d2516, roughness: 0.84 });
  const roomStoneMat = new THREE.MeshStandardMaterial({ color: 0x7b8696, roughness: 0.86 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xedc2a4, roughness: 0.56 });
  const silverHairMat = new THREE.MeshStandardMaterial({ color: 0xd8dde8, roughness: 0.48 });
  const blondeLockMat = new THREE.MeshStandardMaterial({ color: 0xd9ae46, roughness: 0.42 });
  const jainaCloakMat = new THREE.MeshStandardMaterial({ color: 0x13284f, roughness: 0.68 });
  const jainaCoatMat = new THREE.MeshStandardMaterial({ color: 0xe3e7ee, roughness: 0.62 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x3b2a22, roughness: 0.65 });

  // Balanced Cozy Study Lighting (warm amber desk light + subtle frost arcane accents — zero overexposure!)
  const deskLampLight = new THREE.PointLight(0xffc97d, 1.25, 7.0, 2);
  deskLampLight.position.set(-0.6, 5.2, 15.6);
  const arcaneBookLight = new THREE.PointLight(0x4ad8ff, 0.9, 4.5, 2);
  arcaneBookLight.position.set(-0.08, 4.55, 14.3);
  const staffGlowLight = new THREE.PointLight(0x52dcff, 1.0, 4.2, 2);
  staffGlowLight.position.set(1.68, 5.75, 14.3);
  lofiGroup.add(deskLampLight, arcaneBookLight, staffGlowLight);

  // 2A. Carved Stone Window Wall & Deep Sill (at z = 12.75) with wide opening framing live Stormwind!
  const wallZ = 12.75;
  const wallLeft = new THREE.Mesh(new RoundedBoxGeometry(3.4, 6.2, 0.85, 2, 0.05), roomStoneMat);
  wallLeft.position.set(-3.05, 5.2, wallZ);
  const wallRight = new THREE.Mesh(new RoundedBoxGeometry(3.4, 6.2, 0.85, 2, 0.05), roomStoneMat);
  wallRight.position.set(3.55, 5.2, wallZ);
  const wallTop = new THREE.Mesh(new RoundedBoxGeometry(4.2, 1.8, 0.85, 2, 0.05), roomStoneMat);
  wallTop.position.set(0.25, 7.55, wallZ);
  const wallBottom = new THREE.Mesh(new RoundedBoxGeometry(4.2, 2.8, 0.85, 2, 0.05), roomStoneMat);
  wallBottom.position.set(0.25, 2.55, wallZ);
  // Wide carved stone windowsill ledge
  const windowSill = new THREE.Mesh(new RoundedBoxGeometry(3.9, 0.22, 1.15, 2, 0.04), stoneMat);
  windowSill.position.set(0.25, 3.96, wallZ + 0.18);
  // Subtle recessed fluted window stone pillars
  for (const px of [-1.42, 1.92]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 3.1, 14), stoneMat);
    col.position.set(px, 5.45, wallZ + 0.32);
    lofiGroup.add(col);
  }
  // Cozy dark-wood side walls enclosing left & right frame edges
  const sideWallL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 6.4, 5.4), oakDarkMat);
  sideWallL.position.set(-3.2, 5.2, 15.2);
  const sideWallR = sideWallL.clone();
  sideWallR.position.x = 3.8;
  lofiGroup.add(wallLeft, wallRight, wallTop, wallBottom, windowSill, sideWallL, sideWallR);

  // 2B. Warm Oak Study Desk & Props
  const deskTop = new THREE.Mesh(new RoundedBoxGeometry(5.6, 0.16, 1.75, 2, 0.03), oakMat);
  deskTop.position.set(0.3, 3.82, 14.35);
  lofiGroup.add(deskTop);

  // Left Wall: Hanging Alliance Lion Banner + Wall Shelf with Miniature Kul Tiran Sailing Ship!
  const wallBanner = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.25), bannerMat);
  wallBanner.position.set(-2.02, 4.9, wallZ + 0.46);
  const wallBannerRod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.98, 8), goldMat);
  wallBannerRod.rotation.z = Math.PI / 2;
  wallBannerRod.position.set(-2.02, 5.54, wallZ + 0.47);
  lofiGroup.add(wallBanner, wallBannerRod);

  // Wooden shelf & miniature Kul Tiran wooden sailing ship model
  const shipShelf = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.08, 0.46, 2, 0.02), oakMat);
  shipShelf.position.set(-1.95, 5.72, wallZ + 0.62);
  const shipGroup = new THREE.Group();
  shipGroup.position.set(-1.92, 5.88, wallZ + 0.62);
  const shipHull = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.16, 0.22, 2, 0.04), oakDarkMat);
  const mast1 = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.56, 8), oakMat);
  mast1.position.set(-0.08, 0.3, 0);
  const mast2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.46, 8), oakMat);
  mast2.position.set(0.14, 0.25, 0);
  const greenSailMat = new THREE.MeshStandardMaterial({ color: 0x1e4d3a, roughness: 0.65, side: THREE.DoubleSide });
  const sail1 = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.32), greenSailMat);
  sail1.position.set(-0.08, 0.36, 0.04);
  sail1.rotation.y = 0.28;
  const sail2 = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.25), greenSailMat);
  sail2.position.set(0.14, 0.31, 0.04);
  sail2.rotation.y = 0.28;
  const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.34, 6), oakMat);
  bowsprit.rotation.z = -1.15;
  bowsprit.position.set(0.42, 0.1, 0);
  shipGroup.add(shipHull, mast1, mast2, sail1, sail2, bowsprit);
  lofiGroup.add(shipShelf, shipGroup);

  // Right Wooden Bookshelf with Leather Tomes, Cute Owl & Murloc Plushies + Potion Vial!
  const shelfX = 2.28;
  const shelfZ = 13.75;
  const shelfBack = new THREE.Mesh(new RoundedBoxGeometry(1.05, 2.75, 0.52, 2, 0.03), oakDarkMat);
  shelfBack.position.set(shelfX, 5.1, shelfZ);
  lofiGroup.add(shelfBack);
  for (const sy of [4.35, 5.15, 5.95]) {
    const plank = new THREE.Mesh(new RoundedBoxGeometry(1.12, 0.07, 0.62, 2, 0.015), oakMat);
    plank.position.set(shelfX, sy, shelfZ + 0.06);
    lofiGroup.add(plank);
  }
  // Cute Owl Plushie on top shelf with distinct ear tufts & golden beak
  const owlGroup = new THREE.Group();
  owlGroup.position.set(shelfX - 0.14, 6.18, shelfZ + 0.24);
  owlGroup.rotation.y = -0.35;
  const owlBody = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), new THREE.MeshStandardMaterial({ color: 0xc98ea6, roughness: 0.85 }));
  owlBody.scale.set(0.95, 1.15, 0.9);
  const owlEarGeo = new THREE.ConeGeometry(0.05, 0.11, 6);
  const oEarL = new THREE.Mesh(owlEarGeo, new THREE.MeshStandardMaterial({ color: 0x627ab8, roughness: 0.8 }));
  oEarL.position.set(-0.09, 0.16, 0.02);
  oEarL.rotation.z = 0.25;
  const oEarR = oEarL.clone();
  oEarR.position.x = 0.09;
  oEarR.rotation.z = -0.25;
  const owlEyeMat = new THREE.MeshBasicMaterial({ color: 0xffe482 });
  const oEyeL = new THREE.Mesh(new THREE.CircleGeometry(0.044, 12), owlEyeMat);
  oEyeL.position.set(-0.055, 0.04, 0.15);
  const oEyeR = oEyeL.clone();
  oEyeR.position.x = 0.055;
  const oBeak = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 5), goldMat);
  oBeak.rotation.x = Math.PI / 2;
  oBeak.position.set(0, -0.01, 0.16);
  owlGroup.add(owlBody, oEarL, oEarR, oEyeL, oEyeR, oBeak);

  // Cute Murloc Plushie on middle shelf with turquoise fins & big bright eyes
  const murlocGrp = new THREE.Group();
  murlocGrp.position.set(shelfX - 0.14, 5.4, shelfZ + 0.24);
  murlocGrp.rotation.y = -0.35;
  const murlocBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 16, 14),
    new THREE.MeshStandardMaterial({ color: 0x7a6ca8, roughness: 0.85 })
  );
  const murlocFin = new THREE.Mesh(
    new THREE.ConeGeometry(0.07, 0.18, 6),
    new THREE.MeshStandardMaterial({ color: 0x45a8b8, roughness: 0.75 })
  );
  murlocFin.position.set(0, 0.17, -0.02);
  const mEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff5d6 }));
  mEyeL.position.set(-0.065, 0.04, 0.145);
  const mEyeR = mEyeL.clone();
  mEyeR.position.x = 0.065;
  murlocGrp.add(murlocBody, murlocFin, mEyeL, mEyeR);

  // Glowing purple potion bottle with cork neck on lower shelf
  const potionGrp = new THREE.Group();
  potionGrp.position.set(shelfX - 0.16, 4.5, shelfZ + 0.24);
  const potionBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 16, 14),
    new THREE.MeshPhysicalMaterial({ color: 0x7a34b5, emissive: 0x4b187a, emissiveIntensity: 0.65, roughness: 0.12, clearcoat: 1.0 })
  );
  const potionNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.048, 0.12, 10), roomStoneMat);
  potionNeck.position.y = 0.13;
  const potionCork = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.06, 8), oakMat);
  potionCork.position.y = 0.2;
  potionGrp.add(potionBulb, potionNeck, potionCork);
  lofiGroup.add(owlGroup, murlocGrp, potionGrp);

  // Stacked leather books on far-left desk corner + Silver Kul Tiran Anchor Pendant!
  const bookColors = [0x4c2d24, 0x243b5e, 0x5c4228];
  bookColors.forEach((col, bi) => {
    const bk = new THREE.Mesh(
      new RoundedBoxGeometry(0.62 - bi * 0.04, 0.11, 0.44, 2, 0.015),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.72 })
    );
    bk.position.set(-1.72, 3.96 + bi * 0.115, 14.35);
    bk.rotation.y = 0.14 - bi * 0.08;
    lofiGroup.add(bk);
  });

  // Silver Kul Tiran Anchor Pendant resting on desk
  const silverMat = new THREE.MeshPhysicalMaterial({ color: 0xd9e0eb, metalness: 0.85, roughness: 0.2, clearcoat: 0.8 });
  const anchorGrp = new THREE.Group();
  anchorGrp.position.set(-0.92, 3.92, 14.78);
  anchorGrp.rotation.x = Math.PI / 2;
  anchorGrp.rotation.z = 0.35;
  const aShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 8), silverMat);
  const aCross = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 8), silverMat);
  aCross.rotation.z = Math.PI / 2;
  aCross.position.y = 0.09;
  const aFluke = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.016, 8, 16, Math.PI), silverMat);
  aFluke.rotation.z = Math.PI;
  aFluke.position.y = -0.07;
  anchorGrp.add(aShaft, aCross, aFluke);
  lofiGroup.add(anchorGrp);

  // 2C. Sculpted 3D Jaina Proudmoore Seated in Profile at the Desk!
  const jainaGroup = new THREE.Group();
  jainaGroup.position.set(1.08, 3.9, 14.42);
  jainaGroup.rotation.y = -Math.PI * 0.44; // 3/4 profile facing LEFT toward her floating spellbook & Water Elemental!
  lofiGroup.add(jainaGroup);

  // Carved High-Back Oak Mage Chair behind Jaina
  const chairBack = new THREE.Mesh(new RoundedBoxGeometry(0.68, 1.35, 0.12, 2, 0.03), oakMat);
  chairBack.position.set(0, 0.56, -0.44);
  chairBack.rotation.x = -0.1;
  jainaGroup.add(chairBack);

  // Jaina's Kul Tiran White-and-Gold Coat Torso + Deep Royal-Navy Hooded Cloak
  const jTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.92, 20), jainaCoatMat);
  jTorso.scale.set(1.0, 1.0, 0.82);
  jTorso.position.set(0, 0.44, 0);
  const jCloak = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.46, 0.96, 20, 1, false, Math.PI * 0.45, Math.PI * 1.15),
    jainaCloakMat
  );
  jCloak.position.set(0, 0.46, -0.05);
  const jHoodCollar = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.075, 10, 20), jainaCloakMat);
  jHoodCollar.rotation.x = Math.PI / 2.2;
  jHoodCollar.position.set(0, 0.92, -0.02);
  const jGoldTrim = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.02, 8, 20), goldMat);
  jGoldTrim.rotation.x = Math.PI / 2.2;
  jGoldTrim.position.set(0, 0.89, 0.02);
  // Coat brass buttons
  for (const by of [0.22, 0.34, 0.46]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), goldMat);
    b.position.set(-0.08, by, 0.24);
    jainaGroup.add(b);
  }
  jainaGroup.add(jTorso, jCloak, jHoodCollar, jGoldTrim);

  // Jaina's Arms: Right arm bent resting chin thoughtfully on gloved hand; left arm forward on desk
  const rArmUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.42, 12), jainaCoatMat);
  rArmUpper.position.set(0.18, 0.64, 0.22);
  rArmUpper.rotation.x = 0.85;
  const rForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.38, 12), jainaCoatMat);
  rForearm.position.set(0.14, 0.8, 0.34);
  rForearm.rotation.x = -0.35;
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), gloveMat);
  rHand.position.set(0.08, 0.99, 0.24);
  const rCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.045, 12), goldMat);
  rCuff.position.set(0.11, 0.94, 0.29);

  const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.052, 0.56, 12), jainaCoatMat);
  lArm.position.set(-0.18, 0.38, 0.28);
  lArm.rotation.x = 1.25;
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), gloveMat);
  lHand.position.set(-0.18, 0.14, 0.54);
  jainaGroup.add(rArmUpper, rForearm, rHand, rCuff, lArm, lHand);

  // Jaina's Sculpted Head, Silver-White Swept Hair, Signature Braid & Golden Front Lock!
  const jHeadPivot = new THREE.Group();
  jHeadPivot.position.set(0, 1.15, 0.1);
  jHeadPivot.rotation.x = 0.1;
  jainaGroup.add(jHeadPivot);

  const jHead = new THREE.Mesh(new THREE.SphereGeometry(0.215, 24, 20), skinMat);
  jHead.scale.set(0.9, 1.08, 0.98);
  const jJaw = new THREE.Mesh(new THREE.SphereGeometry(0.155, 18, 14), skinMat);
  jJaw.scale.set(0.84, 0.92, 0.95);
  jJaw.position.set(0, -0.095, 0.035);
  const jNose = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.068, 8), skinMat);
  jNose.rotation.x = Math.PI * 0.44;
  jNose.position.set(0, -0.015, 0.215);
  // Expressive eyes, eyelashes & brows cleanly visible in profile!
  const jEyeMat = new THREE.MeshStandardMaterial({ color: 0x1e2e4a, roughness: 0.2 });
  const jScleraMat = new THREE.MeshStandardMaterial({ color: 0xf8f8fa, roughness: 0.2 });
  for (const ex of [-0.072, 0.072]) {
    const sc = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), jScleraMat);
    sc.position.set(ex, 0.018, 0.175);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), jEyeMat);
    eye.position.set(ex, 0.018, 0.194);
    const brow = new THREE.Mesh(new RoundedBoxGeometry(0.055, 0.013, 0.014, 1, 0.004), blondeLockMat);
    brow.position.set(ex, 0.062, 0.182);
    jHeadPivot.add(sc, eye, brow);
  }
  const jLips = new THREE.Mesh(
    new RoundedBoxGeometry(0.056, 0.016, 0.018, 1, 0.006),
    new THREE.MeshStandardMaterial({ color: 0xc97b74, roughness: 0.45 })
  );
  jLips.position.set(0, -0.095, 0.186);

  // Swept silver-white hair crown sitting cleanly behind & atop her forehead (never covering face!)
  const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.228, 22, 18), silverHairMat);
  hairCrown.scale.set(0.96, 0.96, 1.02);
  hairCrown.position.set(0, 0.065, -0.065);
  const hairWave = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 12), silverHairMat);
  hairWave.scale.set(1.12, 0.62, 1.08);
  hairWave.position.set(0.04, 0.185, 0.01);

  // Thick sculpted white-silver braid draping gracefully over her shoulder!
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Mesh(new THREE.SphereGeometry(0.075 - i * 0.006, 12, 10), silverHairMat);
    seg.scale.set(1.0, 0.85, 1.1);
    seg.position.set(0.145 - i * 0.014, -0.04 - i * 0.105, -0.09 + i * 0.032);
    jHeadPivot.add(seg);
    if (i % 2 === 1) {
      const goldRibbon = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.012, 6, 12), blondeLockMat);
      goldRibbon.position.copy(seg.position);
      goldRibbon.rotation.x = Math.PI / 2;
      jHeadPivot.add(goldRibbon);
    }
  }

  // Signature Golden-Blonde Front Lock curving gracefully past her cheek!
  const frontLock = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.026, 8, 16, Math.PI * 0.85), blondeLockMat);
  frontLock.position.set(0.03, 0.08, 0.175);
  frontLock.rotation.y = Math.PI * 0.42;
  frontLock.rotation.z = -0.32;
  jHeadPivot.add(jHead, jJaw, jNose, jLips, hairCrown, hairWave, frontLock);

  // 2D. Iconic Frost Crystal Staff leaning behind Jaina's shoulder!
  const staffGroup = new THREE.Group();
  staffGroup.position.set(1.66, 5.15, 14.18);
  staffGroup.rotation.z = -0.18;
  staffGroup.rotation.x = 0.08;
  const staffShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.03, 1.85, 12), new THREE.MeshStandardMaterial({ color: 0x6b3a4a, roughness: 0.45 }));
  staffShaft.position.y = -0.52;
  const staffCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.055, 0.18, 12), goldMat);
  staffCollar.position.y = 0.42;
  // 3 gilded golden prongs cradling the glowing frost crystal shard!
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const prong = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.38, 6), goldMat);
    prong.position.set(Math.cos(a) * 0.12, 0.62, Math.sin(a) * 0.12);
    prong.rotation.z = -Math.cos(a) * 0.25;
    prong.rotation.x = Math.sin(a) * 0.25;
    staffGroup.add(prong);
  }
  const frostShard = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), frostCrystalMat);
  frostShard.scale.set(0.65, 1.85, 0.65);
  frostShard.position.y = 0.82;
  staffGroup.add(staffShaft, staffCollar, frostShard);
  lofiGroup.add(staffGroup);

  // 2E. Hovering Arcane Spellbook with Crisp Glowing Cyan Runes & Fluttering Pages!
  const bookGroup = new THREE.Group();
  bookGroup.position.set(-0.08, 4.26, 14.2);
  bookGroup.rotation.y = 0.34;
  bookGroup.rotation.z = -0.24;
  const bookSpine = new THREE.Mesh(
    new RoundedBoxGeometry(0.66, 0.14, 0.46, 2, 0.02),
    new THREE.MeshStandardMaterial({ map: spineTex, emissive: 0x164a66, emissiveIntensity: 0.45, roughness: 0.45 })
  );
  const pageLeft = new THREE.Mesh(
    new RoundedBoxGeometry(0.32, 0.025, 0.42, 1, 0.008),
    new THREE.MeshStandardMaterial({ map: pageTex, roughness: 0.82 })
  );
  pageLeft.position.set(-0.16, 0.11, 0);
  pageLeft.rotation.z = 0.24;
  const pageRight = pageLeft.clone();
  pageRight.position.set(0.16, 0.11, 0);
  pageRight.rotation.z = -0.24;
  bookGroup.add(bookSpine, pageLeft, pageRight);
  lofiGroup.add(bookGroup);

  // Floating cyan arcane motes rising gently from the spellbook
  const MOTE_COUNT = 14;
  const moteMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.018, 6, 6),
    arcaneGlowMat,
    MOTE_COUNT
  );
  const moteDummy = new THREE.Object3D();
  lofiGroup.add(moteMesh);

  // 2F. Little Companion: 3D Mini Water Elemental in Windowsill Stone Bowl!
  const elemBaseX = -0.82;
  const elemBaseY = 4.18;
  const elemBaseZ = 13.38;
  const elemBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.16, 18), stoneMat);
  elemBowl.position.set(elemBaseX, elemBaseY - 0.04, elemBaseZ);
  const bowlWater = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), canalWaterMat);
  bowlWater.rotation.x = -Math.PI / 2;
  bowlWater.position.set(elemBaseX, elemBaseY + 0.045, elemBaseZ);
  lofiGroup.add(elemBowl, bowlWater);

  const elementalGroup = new THREE.Group();
  elementalGroup.position.set(elemBaseX, elemBaseY + 0.36, elemBaseZ);
  elementalGroup.rotation.y = 0.38;
  const hydroBodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x35b8d9,
    emissive: 0x105d7a,
    emissiveIntensity: 0.55,
    roughness: 0.12,
    clearcoat: 1.0,
    iridescence: 0.75,
    transparent: true,
    opacity: 0.9,
  });
  const foamMat = new THREE.MeshStandardMaterial({ color: 0xeaf8fc, roughness: 0.35 });
  const violetGemMat = new THREE.MeshBasicMaterial({ color: 0xb968ff, toneMapped: false });

  // Swirling tapered water elemental torso & browed head
  const eTail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.44, 16), hydroBodyMat);
  eTail.rotation.x = Math.PI;
  eTail.position.y = -0.14;
  const eTorso = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 16), hydroBodyMat);
  eTorso.scale.set(1.1, 1.05, 0.92);
  eTorso.position.y = 0.14;
  const eHead = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 14), hydroBodyMat);
  eHead.position.set(0.04, 0.34, 0.05);
  // Foamy white wave-crest shoulders
  for (const sx of [-0.26, 0.26]) {
    const wave = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), foamMat);
    wave.scale.set(1.25, 0.82, 0.9);
    wave.position.set(sx, 0.22, 0.02);
    // Gold arcane bracer + glowing purple gemstone!
    const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.11, 12), goldMat);
    bracer.position.set(sx * 0.98, 0.06, 0.12);
    bracer.rotation.z = sx < 0 ? 0.35 : -0.35;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.044, 0), violetGemMat);
    gem.position.set(sx * 0.98, 0.06, 0.195);
    elementalGroup.add(wave, bracer, gem);
  }
  elementalGroup.add(eTail, eTorso, eHead);
  lofiGroup.add(elementalGroup);

  function setState(isStormwind, viewMode = 'lofi') {
    exteriorGroup.visible = Boolean(isStormwind);
    lofiGroup.visible = Boolean(isStormwind && viewMode === 'lofi');
  }

  function tick(elapsed) {
    if (exteriorGroup.visible) {
      arcaneRing.rotation.z = elapsed * 0.55;
      cloudGroup.position.x = Math.sin(elapsed * 0.08) * 1.6;
    }
    if (lofiGroup.visible) {
      // Gentle cozy lofi breathing & bobbing animations!
      bookGroup.position.y = 4.3 + Math.sin(elapsed * 1.8) * 0.045;
      pageLeft.rotation.z = 0.24 + Math.sin(elapsed * 2.2) * 0.035;
      pageRight.rotation.z = -0.24 - Math.sin(elapsed * 2.2) * 0.035;

      elementalGroup.position.y = elemBaseY + 0.36 + Math.sin(elapsed * 2.4 + 0.7) * 0.055;
      elementalGroup.rotation.y = 0.38 + Math.sin(elapsed * 1.1) * 0.12;

      jHeadPivot.rotation.x = 0.12 + Math.sin(elapsed * 1.15) * 0.028;
      frostShard.rotation.y = elapsed * 0.65;
      staffGlowLight.intensity = 2.2 + Math.sin(elapsed * 2.6) * 0.45;

      for (let i = 0; i < MOTE_COUNT; i++) {
        const phase = (elapsed * 0.38 + i / MOTE_COUNT) % 1;
        moteDummy.position.set(
          -0.08 + Math.sin(elapsed * 1.5 + i * 1.9) * 0.24,
          4.38 + phase * 0.85,
          14.15 + Math.cos(elapsed * 1.2 + i * 1.3) * 0.16
        );
        const s = Math.sin(phase * Math.PI);
        moteDummy.scale.setScalar(s * 1.1);
        moteDummy.updateMatrix();
        moteMesh.setMatrixAt(i, moteDummy.matrix);
      }
      moteMesh.instanceMatrix.needsUpdate = true;
    }
  }

  return {
    exteriorGroup,
    lofiGroup,
    setState,
    tick,
  };
}
