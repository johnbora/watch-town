import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TOWN_METRICS } from './town.js';
import { celToonMat, addAnimeInkEdges } from './materials.js';

function createAllianceBannerTexture() {
  const w = 256;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#15346b';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#e5be5c';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(26, 26, w - 52, h - 52);

  const cx = w / 2;
  const cy = h * 0.48;
  ctx.strokeStyle = '#e8c468';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.stroke();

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
  ctx.fillStyle = '#15346b';
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f2d27a';
  ctx.lineWidth = 4;
  ctx.stroke();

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

/**
 * Cel-Shaded 3D Stormwind City Exterior (Mage Quarter, Wizard's Sanctum Turret,
 * Royal-Blue Conical Roofs, Alliance Banners, Stone Canal & Arched Bridge).
 * Viewed both through Jaina's painterly Lofi Study window AND directly in Town mode!
 */
export function createStormwindWorld(scene) {
  const tx = TOWN_METRICS.theaterX;
  const fz = TOWN_METRICS.facadeZ;

  const bannerTex = createAllianceBannerTexture();

  // Crisp 4-band painterly Cel/Toon materials matching Blizzard's Jaina Lofi palette!
  const stoneMat = celToonMat(0xe8e4da);
  const stoneDarkMat = celToonMat(0xc8c3b8);
  const blueRoofMat = celToonMat(0x285cad);
  const redRoofMat = celToonMat(0xb0483e);
  const goldMat = celToonMat(0xedc561);
  const bannerMat = new THREE.MeshToonMaterial({
    map: bannerTex,
    gradientMap: stoneMat.gradientMap,
    side: THREE.DoubleSide,
  });
  const canalWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x38b4e6,
    emissive: 0x165e88,
    emissiveIntensity: 0.35,
    roughness: 0.1,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.9,
  });
  const arcaneGlowMat = new THREE.MeshBasicMaterial({ color: 0x6ce4ff, toneMapped: false });

  const exteriorGroup = new THREE.Group();
  exteriorGroup.name = 'StormwindExterior';
  exteriorGroup.visible = false;
  scene.add(exteriorGroup);

  // 1. Stormwind Royal-Blue Steep Roof + Cathedral Belfry crowning Theater (set cleanly behind front parapet)
  const theaterBlueRoof = new THREE.Mesh(new THREE.ConeGeometry(6.3, 3.4, 4), blueRoofMat);
  theaterBlueRoof.rotation.y = Math.PI / 4;
  theaterBlueRoof.scale.set(1.06, 1.0, 0.82);
  theaterBlueRoof.position.set(tx, 9.35, fz - 4.1);
  const belfry = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 2.4, 8), stoneMat);
  belfry.position.set(tx, 11.2, fz - 4.1);
  const belfrySpire = new THREE.Mesh(new THREE.ConeGeometry(1.18, 2.6, 8), blueRoofMat);
  belfrySpire.position.set(tx, 13.6, fz - 4.1);
  const belfryTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), goldMat);
  belfryTip.position.set(tx, 15.0, fz - 4.1);
  exteriorGroup.add(theaterBlueRoof, belfry, belfrySpire, belfryTip);

  // Alliance Lion Banners on Theater Pilasters
  for (const bx of [tx - 4.3, tx - 3.05, tx + 3.05, tx + 4.3]) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 1.95), bannerMat);
    b.position.set(bx, 5.45, fz + 0.25);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.68, 8), goldMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(bx, 6.45, fz + 0.26);
    exteriorGroup.add(b, rod);
  }

  // 2. Iconic Stormwind White-Stone Wizard's Sanctum Turret with Conical Royal-Blue Roof
  const towerX = -4.2;
  const towerZ = -5.6;
  const towerShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.9, 8.8, 20), stoneMat);
  towerShaft.position.set(towerX, 4.6, towerZ);
  const towerParapet = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 1.85, 0.95, 20), stoneMat);
  towerParapet.position.set(towerX, 9.25, towerZ);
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
  const arcaneRing = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.06, 8, 32), arcaneGlowMat);
  arcaneRing.rotation.x = Math.PI / 2.4;
  arcaneRing.position.set(towerX, 10.6, towerZ);
  exteriorGroup.add(towerShaft, towerParapet, towerRoof, towerFinial, arcaneRing);

  // Neighbor Roofs (Blue & Terracotta Trade/Mage Quarters)
  for (const nr of [
    { x: -5.0, y: 5.55, w: 4.1, h: 2.1, mat: redRoofMat, z: fz - 2.95 },
    { x: 9.95, y: 9.6, w: 4.3, h: 2.5, mat: blueRoofMat, z: fz - 3.2 },
    { x: -10.35, y: 7.7, w: 3.9, h: 2.2, mat: blueRoofMat, z: fz - 2.95 },
    { x: -14.95, y: 6.3, w: 3.3, h: 1.9, mat: redRoofMat, z: fz - 2.8 },
  ]) {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(nr.w, nr.h, 4), nr.mat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(nr.x, nr.y, nr.z);
    exteriorGroup.add(roof);
  }

  // Distant Elwynn Mountain Peak & Sunlit Stormwind Clouds
  const peak = new THREE.Mesh(new THREE.ConeGeometry(5.8, 14.0, 6), celToonMat(0x95abc4));
  peak.position.set(-0.2, 6.4, -24);
  peak.userData.skipInkEdge = true;
  exteriorGroup.add(peak);

  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xfbf6ea, transparent: true, opacity: 0.88, fog: false });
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
    puff.userData.skipInkEdge = true;
    cloudGroup.add(puff);
  }
  exteriorGroup.add(cloudGroup);

  // 3. Stormwind Stone-Lined Canal & Arched White-Stone Canal Bridge
  const canalZ = 5.4;
  const canalWater = new THREE.Mesh(new THREE.PlaneGeometry(46, 3.6), canalWaterMat);
  canalWater.rotation.x = -Math.PI / 2;
  canalWater.position.set(0, 0.03, canalZ);
  canalWater.userData.skipInkEdge = true;
  const bankNear = new THREE.Mesh(new RoundedBoxGeometry(46, 0.42, 0.45, 2, 0.04), stoneMat);
  bankNear.position.set(0, 0.21, canalZ - 1.9);
  const bankFar = bankNear.clone();
  bankFar.position.z = canalZ + 1.9;
  exteriorGroup.add(canalWater, bankNear, bankFar);

  const bridgeX = tx;
  const bridgeArch = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.32, 10, 24, Math.PI), stoneMat);
  bridgeArch.rotation.y = Math.PI / 2;
  bridgeArch.scale.set(1.0, 0.55, 1.0);
  bridgeArch.position.set(bridgeX - 1.5, 0.15, canalZ);
  const bridgeArch2 = bridgeArch.clone();
  bridgeArch2.position.x = bridgeX + 1.5;
  const bridgeDeck = new THREE.Mesh(new RoundedBoxGeometry(3.4, 0.22, 4.4, 2, 0.04), stoneDarkMat);
  bridgeDeck.position.set(bridgeX, 0.65, canalZ);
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

  // Add subtle anime hand-inked architectural edges + soft shadows across Stormwind
  exteriorGroup.traverse((obj) => {
    if (obj.isMesh && !obj.userData.skipInkEdge) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  addAnimeInkEdges(exteriorGroup, { color: 0x26354d, threshold: 26, opacity: 0.36 });

  function setState(isStormwind) {
    exteriorGroup.visible = Boolean(isStormwind);
  }

  function tick(elapsed) {
    if (exteriorGroup.visible) {
      arcaneRing.rotation.z = elapsed * 0.55;
      cloudGroup.position.x = Math.sin(elapsed * 0.08) * 1.6;
    }
  }

  return {
    exteriorGroup,
    setState,
    tick,
  };
}
