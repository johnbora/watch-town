import * as THREE from 'three';
import { mergeStatic } from './mergeStatic.js';
import gsap from 'gsap';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  PEARL_PALETTE,
  obsidianPearlMat,
  motherOfPearlMat,
  champagneBrassMat,
  acetateGlazeMat,
  celToonMat,
  addAnimeInkEdges,
  createStreetTextures,
  createAcetateSheenTexture,
  createContactShadowTexture,
} from './materials.js';
import { getTheme } from './themes.js';

export const TOWN_METRICS = {
  theaterX: 2.5,
  facadeZ: -2.7,
  curbZ: -0.2,
  sidewalkY: 0.2,
  walkZ: -1.12,
  startX: -14.0,
  doorX: 2.5,
  benchPos: new THREE.Vector3(-1.45, 0.2, -2.02),
};

function createPosterTexture(accentHex = '#a8dfd9') {
  const w = 256;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Rich matte archival dark-emerald / obsidian printed paper stock (echoes reference photo!)
  ctx.fillStyle = '#0f2d22';
  ctx.fillRect(0, 0, w, h);

  // Fine matte background micro-typography texture
  ctx.fillStyle = 'rgba(220, 240, 232, 0.14)';
  ctx.font = '10px Georgia, serif';
  for (let y = 22; y < h - 18; y += 16) {
    ctx.fillText('EVENING PROGRAM · WATCH TOWN · ACT I · II · III', 14, y);
  }

  // Bold editorial cream/white graphic emblem
  ctx.strokeStyle = '#f2eee6';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w / 2, 74);
  ctx.lineTo(w - 58, 192);
  ctx.lineTo(w / 2, 310);
  ctx.lineTo(58, 192);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = '#f8f5ef';
  ctx.font = 'italic 26px "EB Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Now Showing', w / 2, 198);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Holiday Props: Christmas Market (snow eaves, wreaths, Christmas tree, fairy garlands)
 */
function buildChristmasProps(tx, fz, matBrass) {
  const grp = new THREE.Group();
  grp.name = 'ChristmasProps';
  grp.visible = false;

  const snowMat = motherOfPearlMat(0xf5f8ff, { roughness: 0.28, clearcoat: 0.72, iridescence: 0.55 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x133824, roughness: 0.78 });
  const redVelvetMat = new THREE.MeshPhysicalMaterial({ color: 0xb8222e, roughness: 0.42, sheen: 0.8 });
  const warmGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe49e, toneMapped: false });
  const redOrbMat = new THREE.MeshPhysicalMaterial({ color: 0xd92b3a, roughness: 0.12, metalness: 0.45, clearcoat: 1.0 });
  const goldOrbMat = new THREE.MeshPhysicalMaterial({ color: 0xf7cf6e, roughness: 0.14, metalness: 0.82, clearcoat: 1.0 });

  // Snow-blanketed cornice caps on theater & neighbors
  const snowCaps = [
    [tx, 7.34, fz - 0.14, 9.5, 0.16, 0.68],
    [tx, 8.32, fz - 0.14, 6.2, 0.14, 0.64],
    [tx, 9.31, fz - 0.14, 3.4, 0.14, 0.62],
    [tx, 4.78, fz + 0.92, 7.7, 0.14, 2.08], // snow blanket atop marquee!
    [-5.0, 4.7, fz - 0.05, 5.8, 0.18, 0.54],
    [9.95, 8.76, fz - 0.05, 5.9, 0.18, 0.62],
    [-10.35, 6.84, fz - 0.08, 5.2, 0.16, 0.5],
  ];
  for (const [x, y, z, w, h, d] of snowCaps) {
    const cap = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.06), snowMat);
    cap.position.set(x, y, z);
    grp.add(cap);
  }

  // Evergreen wreaths with crimson bows on theater pilasters & left shop
  const wreathSpots = [
    [tx - 3.68, 5.75, fz + 0.18],
    [tx + 3.68, 5.75, fz + 0.18],
    [tx - 3.55, 2.95, fz + 0.18],
    [tx + 3.55, 2.95, fz + 0.18],
    [-5.0, 3.85, fz + 0.16],
  ];
  for (const [wx, wy, wz] of wreathSpots) {
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.095, 10, 20), pineMat);
    wreath.position.set(wx, wy, wz);
    const bow = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.12, 0.08, 2, 0.02), redVelvetMat);
    bow.position.set(wx, wy - 0.3, wz + 0.06);
    grp.add(wreath, bow);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), warmGlowMat);
      bulb.position.set(wx + Math.cos(a) * 0.32, wy + Math.sin(a) * 0.32, wz + 0.08);
      grp.add(bulb);
    }
  }

  // Tall illuminated Christmas Tree on the sidewalk left of theater
  const treeX = -2.85;
  const treeZ = -1.75;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.6, 10), new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.9 }));
  trunk.position.set(treeX, 0.5, treeZ);
  grp.add(trunk);

  const treeTiers = [
    { y: 1.35, r: 1.05, h: 1.4 },
    { y: 2.25, r: 0.84, h: 1.25 },
    { y: 3.05, r: 0.62, h: 1.1 },
    { y: 3.75, r: 0.4, h: 0.9 },
  ];
  treeTiers.forEach((tier, ti) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(tier.r, tier.h, 14), pineMat);
    cone.position.set(treeX, tier.y, treeZ);
    grp.add(cone);
    const orbCount = 6 - ti;
    for (let j = 0; j < orbCount; j++) {
      const a = (j / orbCount) * Math.PI * 2 + ti * 0.6;
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 10, 8),
        j % 3 === 0 ? warmGlowMat : j % 2 === 0 ? redOrbMat : goldOrbMat
      );
      orb.position.set(
        treeX + Math.cos(a) * (tier.r * 0.78),
        tier.y - tier.h * 0.22,
        treeZ + Math.sin(a) * (tier.r * 0.78)
      );
      grp.add(orb);
    }
  });
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), warmGlowMat);
  star.position.set(treeX, 4.35, treeZ);
  grp.add(star);

  const treeLight = new THREE.PointLight(0xffd27a, 3.2, 7.0, 2);
  treeLight.position.set(treeX, 2.8, treeZ + 0.8);
  grp.add(treeLight);

  // Draped festive fairy-light garlands between street lamps along the curb!
  const lampStartX = -14.0;
  const lampEndX = 5.8;
  for (let i = 0; i < 9; i++) {
    const x0 = lampStartX + ((lampEndX - lampStartX) * i) / 9;
    const x1 = lampStartX + ((lampEndX - lampStartX) * (i + 1)) / 9;
    for (let s = 1; s <= 5; s++) {
      const u = s / 6;
      const gx = x0 + (x1 - x0) * u;
      const sag = Math.sin(u * Math.PI) * 0.42;
      const gy = 2.65 - sag;
      const fairy = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), warmGlowMat);
      fairy.position.set(gx, gy, -0.42);
      grp.add(fairy);
    }
  }

  return grp;
}

/**
 * Holiday Props: Halloween Hollow (glowing jack-o'-lanterns, gothic roof spires, spooky lanterns)
 */
function buildHalloweenProps(tx, fz) {
  const grp = new THREE.Group();
  grp.name = 'HalloweenProps';
  grp.visible = false;

  const pumpkinMat = new THREE.MeshPhysicalMaterial({
    color: 0xd96118,
    roughness: 0.44,
    clearcoat: 0.35,
  });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x263b1e, roughness: 0.85 });
  const glowFaceMat = new THREE.MeshBasicMaterial({ color: 0xffb83d, toneMapped: false });
  const ironMat = obsidianPearlMat(0x120e1a, { metalness: 0.72, roughness: 0.32 });
  const ectoMat = new THREE.MeshBasicMaterial({ color: 0x7eff89, toneMapped: false });

  function makePumpkin(x, y, z, scale = 1.0) {
    const p = new THREE.Group();
    p.position.set(x, y, z);
    p.scale.setScalar(scale);

    // Ribbed pumpkin lobes
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), pumpkinMat);
      lobe.scale.set(0.75, 0.82, 1.0);
      lobe.rotation.y = a;
      p.add(lobe);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.045, 0.14, 7), stemMat);
    stem.position.set(0, 0.24, 0);
    stem.rotation.z = 0.22;
    p.add(stem);

    // Glowing triangular carved eyes & jagged grin
    const eyeL = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.075, 3), glowFaceMat);
    eyeL.position.set(-0.085, 0.055, 0.22);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.085;
    const grin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.04), glowFaceMat);
    grin.position.set(0, -0.06, 0.22);
    p.add(eyeL, eyeR, grin);
    grp.add(p);
  }

  // Carved glowing jack-o'-lanterns along theater steps, bench & sidewalk
  makePumpkin(tx - 2.65, 0.42, fz + 0.52, 1.05);
  makePumpkin(tx - 2.3, 0.36, fz + 0.82, 0.72);
  makePumpkin(tx + 2.65, 0.42, fz + 0.52, 1.1);
  makePumpkin(tx + 2.28, 0.36, fz + 0.85, 0.76);
  makePumpkin(-0.8, 0.85, -1.96, 0.85); // perched on sidewalk bench!
  makePumpkin(-4.5, 0.42, -1.75, 1.0);
  makePumpkin(-8.2, 0.4, -1.7, 0.92);

  // Warm pumpkin-amber bounce light at theater steps
  const pLight = new THREE.PointLight(0xff8c2b, 3.0, 7.5, 2);
  pLight.position.set(tx, 1.1, fz + 1.2);
  grp.add(pLight);

  // Gothic wrought-iron roof spires atop the stepped parapet
  const spireSpots = [
    [tx - 4.45, 7.6, fz - 0.1],
    [tx - 2.8, 8.65, fz - 0.1],
    [tx, 9.85, fz - 0.1],
    [tx + 2.8, 8.65, fz - 0.1],
    [tx + 4.45, 7.6, fz - 0.1],
  ];
  for (const [sx, sy, sz] of spireSpots) {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.25, 6), ironMat);
    spire.position.set(sx, sy, sz);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), ectoMat);
    tip.position.set(sx, sy + 0.66, sz);
    grp.add(spire, tip);
  }

  return grp;
}

/**
 * One mesh for a blossom crown: every clump is a small sphere, but its normals
 * lean toward the outside of its puff, so the crown is lit as one soft shape
 * with a bumpy edge rather than as a pile of shiny balls.
 */
function buildCrown(clumps, unit, light, deep) {
  const src = unit.attributes.position;
  const n = src.count;
  const pos = new Float32Array(clumps.length * n * 3);
  const nor = new Float32Array(clumps.length * n * 3);
  const col = new Float32Array(clumps.length * n * 3);
  const v = new THREE.Vector3();
  const out = new THREE.Vector3();
  const c = new THREE.Color();
  clumps.forEach((k, j) => {
    c.copy(light).lerp(deep, k.deep).multiplyScalar(k.shade);
    for (let i = 0; i < n; i++) {
      const o = (j * n + i) * 3;
      v.fromBufferAttribute(src, i);
      pos[o] = k.x + v.x * k.s * 1.08;
      pos[o + 1] = k.y + v.y * k.s * 0.86;
      pos[o + 2] = k.z + v.z * k.s;
      out.set(pos[o], pos[o + 1], pos[o + 2]).sub(k.center).normalize();
      v.normalize().lerp(out, 0.65).normalize();
      v.toArray(nor, o);
      c.toArray(col, o);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}

/** Small seeded random numbers, so the blossom looks the same on every visit. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Holiday Props: Sakura Hanami (blooming cherry-blossom trees & glowing paper chochin lanterns)
 */
function buildSakuraProps(tx, fz) {
  const grp = new THREE.Group();
  grp.name = 'SakuraProps';
  grp.visible = false;

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x2b1d24, roughness: 0.86 });
  // Blossom: matte, like petals; the colour lives on each clump (vertex colours).
  const blossomMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0,
    envMapIntensity: 0.35,
  });
  const clumpGeo = new THREE.IcosahedronGeometry(1, 1);
  const petalLight = new THREE.Color(0xffd4e4);
  const petalDeep = new THREE.Color(0xf59ec0);
  const lanternBodyMat = new THREE.MeshBasicMaterial({ color: 0xffd1dc, toneMapped: false });
  const lanternCapMat = new THREE.MeshStandardMaterial({ color: 0x241926, roughness: 0.5 });

  function makeSakuraTree(x, z, scale = 1.0, leanDir = 1) {
    const t = new THREE.Group();
    t.position.set(x, 0.2, z);
    t.scale.setScalar(scale);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 2.8, 10), barkMat);
    trunk.position.set(0, 1.4, 0);
    trunk.rotation.z = -0.1 * leanDir;
    t.add(trunk);

    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.13, 1.9, 8), barkMat);
    b1.position.set(0.55 * leanDir, 2.85, 0.15);
    b1.rotation.z = -0.58 * leanDir;
    const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 1.6, 8), barkMat);
    b2.position.set(-0.45 * leanDir, 2.75, -0.1);
    b2.rotation.z = 0.52 * leanDir;
    t.add(b1, b2);

    const puffs = [
      [0.0, 3.6, 0.0, 0.95],
      [0.95 * leanDir, 3.45, 0.22, 0.82],
      [-0.85 * leanDir, 3.3, -0.12, 0.78],
      [0.45 * leanDir, 4.1, -0.18, 0.72],
      [-0.3 * leanDir, 3.95, 0.28, 0.68],
      [1.35 * leanDir, 3.1, 0.1, 0.58],
    ];
    // Each puff is a cluster: a deep-pink core with small clumps over it, so the
    // crown reads as many blossoms instead of a few glossy balloons. Lower and
    // inner clumps are darker, as if shaded by the ones above. One draw per tree.
    const rand = seeded(leanDir > 0 ? 7 : 11);
    const clumps = [];
    for (const [px, py, pz, r] of puffs) {
      const center = new THREE.Vector3(px, py, pz);
      clumps.push({ x: px, y: py, z: pz, s: r * 0.86, shade: 0.6, deep: 1, center });
      const n = Math.round(56 * r);
      for (let i = 0; i < n; i++) {
        const u = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 0.8, rand() * 2 - 1).normalize();
        const reach = r * (0.7 + rand() * 0.28);
        clumps.push({
          x: px + u.x * reach * 1.15,
          y: py + u.y * reach * 0.78,
          z: pz + u.z * reach * 0.95,
          s: r * (0.15 + rand() * 0.13),
          shade: 0.7 + 0.3 * THREE.MathUtils.smoothstep(u.y, -0.7, 0.8),
          deep: rand(),
          center,
        });
      }
    }
    t.add(new THREE.Mesh(buildCrown(clumps, clumpGeo, petalLight, petalDeep), blossomMat));

    grp.add(t);
  }

  // Two blooming sakura trees arching beside the theater & left street
  makeSakuraTree(-3.0, -1.7, 1.05, 1);
  makeSakuraTree(7.55, -1.65, 0.98, -1);

  // Glowing hanging paper chochin lanterns along the marquee valance & sidewalk
  const lanternXs = [tx - 3.2, tx - 1.9, tx - 0.65, tx + 0.65, tx + 1.9, tx + 3.2];
  for (const lx of lanternXs) {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), lanternBodyMat);
    body.scale.set(0.88, 1.25, 0.88);
    body.position.set(lx, 3.08, fz + 1.82);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10), lanternCapMat);
    capTop.position.set(lx, 3.25, fz + 1.82);
    const capBot = capTop.clone();
    capBot.position.y = 2.91;
    grp.add(body, capTop, capBot);
  }

  // Under the crown rather than inside it, so it lights the blossom from below
  // and the street, instead of burning a hot spot into the nearest clumps.
  const sakuraLight = new THREE.PointLight(0xffb5ce, 2.8, 8.0, 2);
  sakuraLight.position.set(-2.5, 2.5, 0.2);
  grp.add(sakuraLight);

  return grp;
}

/**
 * Holiday / World Props: Genshin Impact — Court of Fontaine (45° Isometric Corner District)
 * Features:
 *  - Belle Époque cobalt-navy & antique-gold French mansard domes on theater & neighbors
 *  - 90° perpendicular Corner Arcade Wing + Corner Rotunda forming a true L-shaped isometric plaza
 *  - Central tiered Fountain of Lucine with glowing Hydro-cyan water rings & marble mosaic
 *  - Elevated Fontaine Aqueduct arches + cascading turquoise cliff waterfalls in background
 *  - Neuvillette sapphire & Arlecchino crimson-white court banners
 */
function buildFontaineProps(tx, fz, matBrass) {
  const grp = new THREE.Group();
  grp.name = 'FontaineDistrictProps';
  grp.visible = false;

  const limestoneMat = celToonMat(0xebe5da);
  const porcelainMat = celToonMat(0xf8f6f0);
  const mansardBlueMat = celToonMat(0x1f437d);
  const crimsonMat = celToonMat(0xd12638, { side: THREE.DoubleSide });
  const sapphireBannerMat = celToonMat(0x1f4f9e, { side: THREE.DoubleSide });
  const hydroWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x3ad4ff,
    emissive: 0x1e8ec4,
    emissiveIntensity: 0.65,
    roughness: 0.06,
    metalness: 0.1,
    clearcoat: 1.0,
    iridescence: 0.9,
    transparent: true,
    opacity: 0.86,
  });
  const hydroGlowMat = new THREE.MeshBasicMaterial({ color: 0x7beeff, toneMapped: false, transparent: true, opacity: 0.85 });
  const winGlowMat = new THREE.MeshBasicMaterial({ color: 0x82eaff, toneMapped: false });
  const warmWinMat = new THREE.MeshBasicMaterial({ color: 0xffe4a8, toneMapped: false });
  const cliffMat = new THREE.MeshStandardMaterial({ color: 0x3b5878, roughness: 0.82 });

  // 1. Grand Opera Epiclese Cobalt-Blue & Gold Mansard Dome seated flush on the theater roof!
  const domeBase = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 3.05, 0.9, 24), porcelainMat);
  domeBase.position.set(tx, 7.35, fz - 3.3);
  const mainDome = new THREE.Mesh(
    new THREE.SphereGeometry(2.75, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.54),
    mansardBlueMat
  );
  mainDome.scale.set(1.18, 1.15, 0.98);
  mainDome.position.set(tx, 7.72, fz - 3.3);
  const domeLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.56, 0.85, 12), matBrass);
  domeLantern.position.set(tx, 10.88, fz - 3.3);
  const domeSpire = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.4, 12), matBrass);
  domeSpire.position.set(tx, 11.98, fz - 3.3);
  const domeGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), hydroGlowMat);
  domeGem.position.set(tx, 12.82, fz - 3.3);
  grp.add(domeBase, mainDome, domeLantern, domeSpire, domeGem);

  // Brass ribs curving over the Opera Epiclese dome
  for (let i = 0; i < 6; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(2.78, 0.055, 8, 24, Math.PI), matBrass);
    rib.position.set(tx, 7.72, fz - 3.3);
    rib.rotation.y = (i / 6) * Math.PI;
    rib.scale.set(1.18, 1.15, 0.98);
    grp.add(rib);
  }

  // Mansard cobalt roofs crowning the left & far-left buildings
  for (const [mx, my, mw, md] of [
    [-5.0, 5.25, 5.3, 5.6],
    [-10.35, 7.45, 4.8, 5.6],
    [-14.95, 6.05, 4.1, 5.3],
  ]) {
    const mansard = new THREE.Mesh(new THREE.CylinderGeometry(mw * 0.42, mw * 0.62, 1.5, 4), mansardBlueMat);
    mansard.rotation.y = Math.PI / 4;
    mansard.position.set(mx, my, fz - md / 2);
    const crest = new THREE.Mesh(new RoundedBoxGeometry(mw * 0.62, 0.14, md * 0.62, 2, 0.02), matBrass);
    crest.position.set(mx, my + 0.78, fz - md / 2);
    grp.add(mansard, crest);
  }

  // Neuvillette Sapphire & Arlecchino Crimson-White Court Banners on Theater Pilasters
  const bannerXs = [
    { x: tx - 4.3, mat: crimsonMat },
    { x: tx - 3.05, mat: sapphireBannerMat },
    { x: tx + 3.05, mat: sapphireBannerMat },
    { x: tx + 4.3, mat: crimsonMat },
  ];
  for (const b of bannerXs) {
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 2.2), b.mat);
    cloth.position.set(b.x, 5.35, fz + 0.24);
    const goldRod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 8), matBrass);
    goldRod.rotation.z = Math.PI / 2;
    goldRod.position.set(b.x, 6.46, fz + 0.25);
    const trimDia = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), matBrass);
    trimDia.scale.set(0.8, 1.4, 0.2);
    trimDia.position.set(b.x, 5.55, fz + 0.26);
    grp.add(cloth, goldRod, trimDia);
  }

  // 2. 90-Degree Perpendicular Fontaine Corner Arcade Wing (x = +10.2, running along +Z!)
  // Forms a true L-shaped isometric city district around the plaza!
  const wingX = 11.4;

  // Perpendicular marble sidewalk promenade along the corner wing
  const perpWalk = new THREE.Mesh(new RoundedBoxGeometry(3.2, 0.2, 15.5, 2, 0.03), limestoneMat);
  perpWalk.position.set(8.4, 0.1, 6.2);
  const perpCurb = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.06, 15.5, 2, 0.02), porcelainMat);
  perpCurb.position.set(6.88, 0.19, 6.2);
  grp.add(perpWalk, perpCurb);

  // Corner Rotunda Pavilion tying the X-street and Z-street cleanly at 90 degrees!
  const rotX = 9.8;
  const rotZ = 0.2;
  const rotBody = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.45, 7.6, 20), porcelainMat);
  rotBody.position.set(rotX, 4.0, rotZ);
  const rotCornice = new THREE.Mesh(new THREE.TorusGeometry(2.48, 0.14, 10, 24), matBrass);
  rotCornice.rotation.x = Math.PI / 2;
  rotCornice.position.set(rotX, 7.82, rotZ);
  const rotDome = new THREE.Mesh(
    new THREE.SphereGeometry(2.38, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
    mansardBlueMat
  );
  rotDome.scale.y = 1.25;
  rotDome.position.set(rotX, 7.85, rotZ);
  const rotSpire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.5, 10), matBrass);
  rotSpire.position.set(rotX, 11.4, rotZ);
  grp.add(rotBody, rotCornice, rotDome, rotSpire);

  // Two Belle Époque Perpendicular Townhouses running forward along +Z (facing -X into the plaza!)
  const cornerWings = [
    { z: 5.0, len: 5.6, h: 6.4 },
    { z: 10.6, len: 5.2, h: 5.4 },
  ];
  cornerWings.forEach((cw, wi) => {
    const body = new THREE.Mesh(new RoundedBoxGeometry(4.6, cw.h, cw.len, 2, 0.06), wi === 0 ? limestoneMat : porcelainMat);
    body.position.set(wingX, cw.h / 2 + 0.2, cw.z);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 3.0, 1.75, 4), mansardBlueMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.0, 1.0, cw.len / 4.4);
    roof.position.set(wingX, cw.h + 1.05, cw.z);
    const eaves = new THREE.Mesh(new RoundedBoxGeometry(4.9, 0.24, cw.len + 0.24, 2, 0.03), matBrass);
    eaves.position.set(wingX, cw.h + 0.26, cw.z);
    grp.add(body, roof, eaves);

    // Arched glowing Fontaine windows on the -X facade facing our isometric camera!
    for (let row = 0; row < 2; row++) {
      for (let col = -1; col <= 1; col += 2) {
        const wz = cw.z + col * 1.35;
        const wy = 2.4 + row * 2.2;
        const frame = new THREE.Mesh(new RoundedBoxGeometry(0.16, 1.35, 0.96, 2, 0.02), matBrass);
        frame.position.set(wingX - 2.32, wy, wz);
        const pane = new THREE.Mesh(
          new THREE.PlaneGeometry(0.76, 1.15),
          (row + wi) % 2 === 0 ? winGlowMat : warmWinMat
        );
        pane.rotation.y = -Math.PI / 2;
        pane.position.set(wingX - 2.41, wy, wz);
        grp.add(frame, pane);
      }
    }

    // Hanging crimson & sapphire banners on the perpendicular facade
    const wingBanner = new THREE.Mesh(
      new THREE.PlaneGeometry(0.45, 2.0),
      wi === 0 ? crimsonMat : sapphireBannerMat
    );
    wingBanner.rotation.y = -Math.PI / 2;
    wingBanner.position.set(wingX - 2.44, 4.0, cw.z);
    grp.add(wingBanner);
  });

  // 3. Central Tiered Fountain of Lucine in the Foreground Isometric Courtyard
  // Positioned cleanly clear of the theater marquee & aligned with the Fontaine roundabout centerlines!
  const fx = -4.2;
  const fzPlaza = 5.6;

  // Radial marble & brass compass mosaic inlaid under the acetate glass pavement
  const mosaicRing = new THREE.Mesh(new THREE.RingGeometry(2.45, 3.1, 32), matBrass);
  mosaicRing.rotation.x = -Math.PI / 2;
  mosaicRing.position.set(fx, 0.018, fzPlaza);
  const mosaicBase = new THREE.Mesh(new THREE.CircleGeometry(2.45, 32), porcelainMat);
  mosaicBase.rotation.x = -Math.PI / 2;
  mosaicBase.position.set(fx, 0.016, fzPlaza);
  grp.add(mosaicBase, mosaicRing);

  // Octagonal carved marble fountain rim + shimmering Hydro water pool
  const outerRim = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.35, 0.52, 8), porcelainMat);
  outerRim.position.set(fx, 0.26, fzPlaza);
  const rimTrim = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.075, 8, 8), matBrass);
  rimTrim.rotation.x = Math.PI / 2;
  rimTrim.position.set(fx, 0.52, fzPlaza);
  const poolWater = new THREE.Mesh(new THREE.CircleGeometry(2.02, 24), hydroWaterMat);
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(fx, 0.45, fzPlaza);

  // Two sculptural marble water tiers + glowing Hydro crown (proportioned cleanly below marquee height)
  const ped1 = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.56, 1.05, 16), limestoneMat);
  ped1.position.set(fx, 0.82, fzPlaza);
  const bowl1 = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 0.5, 0.28, 16), porcelainMat);
  bowl1.position.set(fx, 1.4, fzPlaza);
  const water1 = new THREE.Mesh(new THREE.CircleGeometry(1.06, 20), hydroWaterMat);
  water1.rotation.x = -Math.PI / 2;
  water1.position.set(fx, 1.55, fzPlaza);

  const ped2 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.82, 14), limestoneMat);
  ped2.position.set(fx, 1.96, fzPlaza);
  const bowl2 = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.26, 0.2, 14), matBrass);
  bowl2.position.set(fx, 2.4, fzPlaza);

  // Shimmering animated Hydro water-spire & ripple ring
  const jetSpire = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.86, 12), hydroGlowMat);
  jetSpire.position.set(fx, 2.9, fzPlaza);
  const rippleRing = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.032, 8, 28), hydroGlowMat);
  rippleRing.rotation.x = Math.PI / 2;
  rippleRing.position.set(fx, 0.49, fzPlaza);

  const fountainLight = new THREE.PointLight(0x4ad8ff, 4.0, 10.5, 2);
  fountainLight.position.set(fx, 2.2, fzPlaza);
  grp.add(outerRim, rimTrim, poolWater, ped1, bowl1, water1, ped2, bowl2, jetSpire, rippleRing, fountainLight);

  // Fontaine Roundabout Street Lane Lines aligned directly to the center of the fountain (z = 5.6, x = -4.2)
  const fontaineDashMat = new THREE.MeshStandardMaterial({
    color: 0xf4f0ea,
    roughness: 0.45,
    emissive: 0x3b6a9c,
    emissiveIntensity: 0.45,
  });
  // Horizontal boulevard centerline aligned to fzPlaza (skipping fountain compass ring)
  for (let x = -22; x <= 6.2; x += 2.4) {
    if (Math.abs(x - fx) < 3.45) continue;
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.014, 0.1), fontaineDashMat);
    dash.position.set(x, 0.014, fzPlaza);
    grp.add(dash);
  }
  // Perpendicular street centerline aligned to fx running from fountain toward the foreground
  for (let z = fzPlaza + 3.8; z <= 16.5; z += 2.4) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.014, 1.25), fontaineDashMat);
    dash.position.set(fx, 0.014, z);
    grp.add(dash);
  }

  // 4. Iconic Elevated Fontaine Aqueduct & Cascading Cliff Waterfall in Background!
  const aqZ = -13.5;
  const aqDeck = new THREE.Mesh(new RoundedBoxGeometry(44, 0.72, 2.2, 2, 0.06), limestoneMat);
  aqDeck.position.set(-2, 11.4, aqZ);
  const aqWater = new THREE.Mesh(new THREE.BoxGeometry(44, 0.24, 1.55), hydroWaterMat);
  aqWater.position.set(-2, 11.82, aqZ);
  const aqTrim = new THREE.Mesh(new THREE.BoxGeometry(44, 0.16, 2.35), matBrass);
  aqTrim.position.set(-2, 11.05, aqZ);
  grp.add(aqDeck, aqWater, aqTrim);

  // Slender tall aqueduct arches & piers
  for (let px = -20; px <= 16; px += 6) {
    const pier = new THREE.Mesh(new RoundedBoxGeometry(1.15, 11.2, 1.65, 2, 0.04), limestoneMat);
    pier.position.set(px, 5.6, aqZ);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.36, 8, 16, Math.PI), porcelainMat);
    arch.position.set(px + 3, 8.6, aqZ);
    grp.add(pier, arch);
  }

  // Towering Fontaine plateau cliff + cascading turquoise waterfall on far-left background
  const cliff = new THREE.Mesh(new RoundedBoxGeometry(10, 12.5, 6.5, 2, 0.25), cliffMat);
  cliff.position.set(-19.5, 6.25, -15.5);
  const waterfallMat = new THREE.MeshBasicMaterial({
    color: 0x62e2ff,
    transparent: true,
    opacity: 0.72,
    toneMapped: false,
  });
  const waterfall = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 12.2), waterfallMat);
  waterfall.position.set(-16.8, 6.1, -12.1);
  waterfall.rotation.y = 0.28;
  const foamRing = new THREE.Mesh(new THREE.CircleGeometry(3.8, 24), hydroGlowMat);
  foamRing.rotation.x = -Math.PI / 2;
  foamRing.position.set(-16.6, 0.06, -11.4);
  grp.add(cliff, waterfall, foamRing);

  // Add crisp Genshin-style anime ink contour edges to Fontaine architecture!
  addAnimeInkEdges(grp, { color: 0x1c2b4a, threshold: 26, opacity: 0.36 });

  return {
    group: grp,
    animate(elapsed) {
      if (!grp.visible) return;
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.6);
      rippleRing.scale.setScalar(0.88 + pulse * 0.24);
      jetSpire.scale.y = 0.92 + Math.sin(elapsed * 4.2) * 0.14;
      waterfallMat.opacity = 0.64 + Math.sin(elapsed * 3.1) * 0.12;
      domeGem.rotation.y = elapsed * 0.8;
    },
  };
}

/**
 * Stardew Valley Inspired — Pelican Valley Farm & Town (High-Fidelity Vector-Clean 3D)
 * Features:
 *  - Pitched cedar gable roofs, golden 5-pointed Junimo Star crest, classic red barn X-doors & tall Farm Silo
 *  - 90-degree corner Wooden Windmill with smoothly spinning 4-blade canvas sails
 *  - Lush foreground farm plots enclosed by split-rail fences: tilled soil rows, golden pumpkins,
 *    glowing Starfruit, wheat stalks, crimson berry bushes, Scarecrow, oak Shipping Bin, & Stone Well
 *  - Cobblestone garden stepping path & gently drifting evening golden Fireflies
 */
function buildStardewProps(tx, fz, matBrass) {
  const grp = new THREE.Group();
  grp.name = 'StardewValleyProps';
  grp.visible = false;

  // Crisp 4-band Cel/Toon Stardew Valley palette (Ghibli / illustrated game aesthetic!)
  const cedarRoofMat = celToonMat(0x75452f);
  const honeyWoodMat = celToonMat(0xd49654);
  const darkTimberMat = celToonMat(0x523422);
  const ivoryTrimMat = celToonMat(0xf8f0e2);
  const barnRedMat = celToonMat(0xb53c32);
  const stoneMat = celToonMat(0xa8a39a);
  const copperRoofMat = celToonMat(0x4a8f82);
  const soilMat = celToonMat(0x573826);
  const leafMat = celToonMat(0x4f9641);
  const brightLeafMat = celToonMat(0x72c452);
  const pumpkinMat = celToonMat(0xf08829);
  const wheatMat = celToonMat(0xf5c852);
  const berryMat = celToonMat(0xe03242);
  const starfruitMat = celToonMat(0xffd654, { emissive: 0x7d5610, emissiveIntensity: 0.35 });
  const canvasSailMat = celToonMat(0xfbf5e6, { side: THREE.DoubleSide });
  const meadowPatchMat = celToonMat(0x588a46);

  // Helper: 5-pointed star ExtrudeGeometry for Junimo Star crest & Starfruit!
  function makeStarGeometry(outerR, innerR, depth) {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = -Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2 });
  }

  // 1. Pelican Community Center Gable Roof + Golden Junimo Star Crest atop Theater!
  const gableGeo = new THREE.ConeGeometry(6.6, 2.8, 4);
  const theaterRoof = new THREE.Mesh(gableGeo, cedarRoofMat);
  theaterRoof.rotation.y = Math.PI / 4;
  theaterRoof.scale.set(1.08, 1.0, 0.86);
  theaterRoof.position.set(tx, 8.45, fz - 3.5);
  grp.add(theaterRoof);

  // Golden 5-pointed Junimo Star emblem above parapet clock
  const starCrest = new THREE.Mesh(makeStarGeometry(0.62, 0.27, 0.14), starfruitMat);
  starCrest.position.set(tx, 9.85, fz - 0.18);
  grp.add(starCrest);

  // 2. Classic Red Stardew Barn (Left Building Facade X-Brace Doors + Gable Roof) & Tall Farm Silo!
  const barnRoof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.2, 4), barnRedMat);
  barnRoof.rotation.y = Math.PI / 4;
  barnRoof.scale.set(0.95, 1.0, 1.08);
  barnRoof.position.set(-5.0, 5.65, fz - 2.95);
  grp.add(barnRoof);

  // Crisp ivory X-brace barn double-door frame on left building front
  const bDoorFrame = new THREE.Mesh(new RoundedBoxGeometry(2.2, 2.1, 0.12, 2, 0.02), ivoryTrimMat);
  bDoorFrame.position.set(-5.0, 1.25, fz + 0.04);
  const bDoorFill = new THREE.Mesh(new THREE.BoxGeometry(1.96, 1.88, 0.13), barnRedMat);
  bDoorFill.position.set(-5.0, 1.25, fz + 0.05);
  const diag1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.45, 0.15), ivoryTrimMat);
  diag1.position.set(-5.0, 1.25, fz + 0.06);
  diag1.rotation.z = 0.78;
  const diag2 = diag1.clone();
  diag2.rotation.z = -0.78;
  grp.add(bDoorFrame, bDoorFill, diag1, diag2);

  // Tall Stone & Copper Farm Silo beside the Barn
  const siloX = -8.2;
  const siloZ = -1.65;
  const siloBody = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.25, 6.2, 24), stoneMat);
  siloBody.position.set(siloX, 3.3, siloZ);
  for (const ry of [1.4, 3.1, 4.8, 6.1]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.23, 0.055, 8, 24), darkTimberMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(siloX, ry, siloZ);
    grp.add(band);
  }
  const siloCap = new THREE.Mesh(new THREE.ConeGeometry(1.38, 1.75, 24), copperRoofMat);
  siloCap.position.set(siloX, 7.25, siloZ);
  const siloFinial = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), matBrass);
  siloFinial.position.set(siloX, 8.2, siloZ);
  grp.add(siloBody, siloCap, siloFinial);

  // 3. Spinning 4-Blade Wooden Windmill at the 90° Corner (x = +10.2, z = +1.8)!
  const millX = 10.2;
  const millZ = 2.0;
  const millBase = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 2.35, 6.6, 8), ivoryTrimMat);
  millBase.position.set(millX, 3.5, millZ);
  const millDeck = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.15, 0.18, 8), honeyWoodMat);
  millDeck.position.set(millX, 3.6, millZ);
  const millRoof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.2, 8), cedarRoofMat);
  millRoof.position.set(millX, 7.85, millZ);
  const millDoor = new THREE.Mesh(new RoundedBoxGeometry(0.95, 1.7, 0.16, 2, 0.03), darkTimberMat);
  millDoor.position.set(millX - 2.1, 1.05, millZ);
  millDoor.rotation.y = Math.PI / 2;
  grp.add(millBase, millDeck, millRoof, millDoor);

  // Rotating 4-Blade Timber & Linen-Canvas Windmill Sails (facing -X toward the isometric camera!)
  const rotorPivot = new THREE.Group();
  rotorPivot.position.set(millX - 1.85, 6.0, millZ);
  rotorPivot.rotation.y = -Math.PI / 2;
  const rotorHub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.36, 14), darkTimberMat);
  rotorHub.rotation.x = Math.PI / 2;
  rotorPivot.add(rotorHub);

  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i / 4) * Math.PI * 2;
    const spar = new THREE.Mesh(new RoundedBoxGeometry(0.12, 3.3, 0.1, 1, 0.02), darkTimberMat);
    spar.position.set(0, 1.65, 0);
    const sail = new THREE.Mesh(new RoundedBoxGeometry(0.76, 2.45, 0.03, 1, 0.01), canvasSailMat);
    sail.position.set(0.42, 1.95, 0.02);
    // Crisp timber lattice ribs on sail
    for (const sy of [1.0, 1.6, 2.2, 2.8]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.045, 0.055), honeyWoodMat);
      rib.position.set(0.42, sy, 0.03);
      arm.add(rib);
    }
    arm.add(spar, sail);
    rotorPivot.add(arm);
  }
  grp.add(rotorPivot);

  // 4. Foreground Farm Meadow, Raised Crop Beds, Split-Rail Fences, Crops, Scarecrow, Shipping Bin & Well!
  // Warm green meadow lawn overlay sitting cleanly over the dark street (beneath acetate sheen)
  const meadowBase = new THREE.Mesh(new THREE.PlaneGeometry(46, 20), meadowPatchMat);
  meadowBase.rotation.x = -Math.PI / 2;
  meadowBase.position.set(-1, 0.015, 8.6);
  meadowBase.receiveShadow = true;
  grp.add(meadowBase);

  // Country cobblestone garden stepping path leading from theater doors across the farm!
  const stepStoneMat = new THREE.MeshStandardMaterial({ color: 0xcab99e, roughness: 0.78 });
  for (let sz = 0.8; sz <= 13.5; sz += 1.45) {
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.06, 8), stepStoneMat);
    stone.scale.set(1.15, 1, 0.85);
    stone.position.set(tx - 0.1 + Math.sin(sz * 0.5) * 0.25, 0.04, sz);
    stone.receiveShadow = true;
    grp.add(stone);
  }

  // Helper: Split-rail wooden fence segment between (x0,z0) and (x1,z1)
  function addFenceSegment(x0, z0, x1, z1) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const posts = Math.max(2, Math.round(len / 1.8) + 1);
    for (let i = 0; i < posts; i++) {
      const t = i / (posts - 1);
      const post = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.82, 0.14, 1, 0.02), honeyWoodMat);
      post.position.set(x0 + dx * t, 0.41, z0 + dz * t);
      grp.add(post);
    }
    for (const ry of [0.3, 0.62]) {
      const rail = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.1, len, 1, 0.015), honeyWoodMat);
      rail.position.set((x0 + x1) / 2, ry, (z0 + z1) / 2);
      rail.rotation.y = angle;
      grp.add(rail);
    }
  }

  // Left Farm Crop Plot (x = -5.6, z = 5.8, size 6.2 x 4.4)
  const plotL = new THREE.Mesh(new RoundedBoxGeometry(6.2, 0.14, 4.4, 2, 0.03), soilMat);
  plotL.position.set(-5.6, 0.08, 5.8);
  plotL.receiveShadow = true;
  grp.add(plotL);

  // Fence framing Left Crop Plot (open on right toward path)
  addFenceSegment(-9.1, 3.2, -2.0, 3.2);
  addFenceSegment(-9.1, 3.2, -9.1, 8.5);
  addFenceSegment(-9.1, 8.5, -2.0, 8.5);

  // Plant neat rows of high-fidelity Stardew Pumpkins & Glowing Starfruit in Left Plot!
  const starCropGeo = makeStarGeometry(0.22, 0.1, 0.12);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 5; c++) {
      const cx = -7.9 + c * 1.15;
      const cz = 4.5 + r * 1.3;
      // Soil furrow ridge
      const ridge = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.08, 0.55, 1, 0.02), soilMat);
      ridge.position.set(cx, 0.16, cz);
      grp.add(ridge);

      if (r === 0) {
        // Lush ribbed Stardew Pumpkins
        const pump = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), pumpkinMat);
        pump.scale.set(1.12, 0.82, 1.12);
        pump.position.set(cx, 0.38, cz);
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), leafMat);
        leaf.scale.set(1.3, 0.35, 1.1);
        leaf.position.set(cx + 0.18, 0.24, cz + 0.14);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.14, 6), darkTimberMat);
        stem.position.set(cx, 0.62, cz);
        grp.add(pump, leaf, stem);
      } else if (r === 1) {
        // Glowing Golden Stardew Starfruit!
        const baseLeaf = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.1, 0.12, 8), brightLeafMat);
        baseLeaf.position.set(cx, 0.25, cz);
        const sf = new THREE.Mesh(starCropGeo, starfruitMat);
        sf.position.set(cx, 0.52, cz - 0.06);
        grp.add(baseLeaf, sf);
      } else {
        // Golden Wheat Sheaves
        for (let k = -1; k <= 1; k++) {
          const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 0.68, 8), wheatMat);
          stalk.position.set(cx + k * 0.18, 0.48, cz + (k % 2) * 0.1);
          stalk.rotation.z = k * 0.12;
          grp.add(stalk);
        }
      }
    }
  }

  // Classic Stardew Scarecrow guarding the left crop plot!
  const scX = -2.6;
  const scZ = 3.8;
  const scPost = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.55, 8), darkTimberMat);
  scPost.position.set(scX, 0.78, scZ);
  const scCross = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.05, 8), darkTimberMat);
  scCross.rotation.z = Math.PI / 2;
  scCross.position.set(scX, 1.18, scZ);
  const scCoat = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 10), barnRedMat);
  scCoat.position.set(scX, 1.02, scZ);
  const scHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), ivoryTrimMat);
  scHead.position.set(scX, 1.52, scZ);
  const scHatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.03, 18), wheatMat);
  scHatBrim.position.set(scX, 1.66, scZ);
  const scHatTop = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.28, 16), wheatMat);
  scHatTop.position.set(scX, 1.81, scZ);
  grp.add(scPost, scCross, scCoat, scHead, scHatBrim, scHatTop);

  // Right Farm Berry & Herb Garden Plot (x = +6.4, z = 7.4) + Charming Stone Watering Well!
  const plotR = new THREE.Mesh(new RoundedBoxGeometry(4.4, 0.14, 3.8, 2, 0.03), soilMat);
  plotR.position.set(6.4, 0.08, 7.6);
  plotR.receiveShadow = true;
  grp.add(plotR);

  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const bx = 5.0 + c * 1.35;
      const bz = 6.7 + r * 1.65;
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 2), leafMat);
      bush.scale.set(1.15, 0.85, 1.15);
      bush.position.set(bx, 0.44, bz);
      grp.add(bush);
      for (let b = 0; b < 4; b++) {
        const a = (b / 4) * Math.PI * 2 + r;
        const berry = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), berryMat);
        berry.position.set(bx + Math.cos(a) * 0.34, 0.5 + (b % 2) * 0.12, bz + Math.sin(a) * 0.34);
        grp.add(berry);
      }
    }
  }

  // Stone Watering Well (cleanly spaced clear of Windmill base)
  const wx = 5.8;
  const wz = 4.5;
  const wellWall = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.94, 0.85, 16), stoneMat);
  wellWall.position.set(wx, 0.43, wz);
  const wellWater = new THREE.Mesh(
    new THREE.CircleGeometry(0.72, 16),
    new THREE.MeshPhysicalMaterial({ color: 0x3b96c4, roughness: 0.08, clearcoat: 1.0 })
  );
  wellWater.rotation.x = -Math.PI / 2;
  wellWater.position.set(wx, 0.72, wz);
  for (const px of [-0.72, 0.72]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.35, 8), darkTimberMat);
    post.position.set(wx + px, 1.4, wz);
    grp.add(post);
  }
  const wellRoof = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.9, 4), cedarRoofMat);
  wellRoof.rotation.y = Math.PI / 4;
  wellRoof.position.set(wx, 2.38, wz);
  grp.add(wellWall, wellWater, wellRoof);

  // Classic Stardew Oak Shipping Bin right beside the theater steps!
  const binX = -0.35;
  const binZ = -1.3;
  const binBody = new THREE.Mesh(new RoundedBoxGeometry(1.05, 0.68, 0.65, 2, 0.03), honeyWoodMat);
  binBody.position.set(binX, 0.54, binZ);
  const binLid = new THREE.Mesh(new RoundedBoxGeometry(1.12, 0.12, 0.72, 2, 0.02), cedarRoofMat);
  binLid.position.set(binX, 0.92, binZ);
  for (const hx of [-0.32, 0.32]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.68), darkTimberMat);
    strap.position.set(binX + hx, 0.54, binZ);
    grp.add(strap);
  }
  grp.add(binBody, binLid);

  // Softly Drifting Warm Golden Evening Fireflies over the Farm!
  const FIREFLY_COUNT = 26;
  const fireflyMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.055, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffe882, toneMapped: false }),
    FIREFLY_COUNT
  );
  const fireflies = Array.from({ length: FIREFLY_COUNT }, (_, i) => ({
    bx: -8.5 + ((i * 3.7) % 17.5),
    by: 0.75 + ((i * 0.43) % 2.1),
    bz: 2.2 + ((i * 2.3) % 8.2),
    phase: i * 1.13,
  }));
  const ffDummy = new THREE.Object3D();
  grp.add(fireflyMesh);

  // Cast soft shadows & add warm brown hand-inked Ghibli contour lines across Stardew farm!
  grp.traverse((obj) => {
    if (obj.isMesh && obj !== meadowBase && obj !== fireflyMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  meadowBase.userData.skipInkEdge = true;
  addAnimeInkEdges(grp, { color: 0x3b2619, threshold: 26, opacity: 0.38 });

  return {
    group: grp,
    animate(elapsed) {
      if (!grp.visible) return;
      rotorPivot.rotation.z = -elapsed * 0.52;
      starCrest.rotation.y = Math.sin(elapsed * 1.1) * 0.25;
      for (let i = 0; i < FIREFLY_COUNT; i++) {
        const f = fireflies[i];
        ffDummy.position.set(
          f.bx + Math.sin(elapsed * 0.9 + f.phase) * 0.45,
          f.by + Math.sin(elapsed * 1.6 + f.phase * 1.7) * 0.28,
          f.bz + Math.cos(elapsed * 0.8 + f.phase) * 0.45
        );
        const pulse = 0.55 + 0.45 * Math.sin(elapsed * 3.2 + f.phase);
        ffDummy.scale.setScalar(pulse);
        ffDummy.updateMatrix();
        fireflyMesh.setMatrixAt(i, ffDummy.matrix);
      }
      fireflyMesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export function createTown(scene) {
  const group = new THREE.Group();
  group.name = 'WatchTownWorld';
  scene.add(group);

  // Theme-mutable PBR Materials
  const matObsidian = obsidianPearlMat(PEARL_PALETTE.obsidian);
  const matObsidianPlum = obsidianPearlMat(PEARL_PALETTE.obsidianPlum, { iridescence: 0.78 });
  const matObsidianTeal = obsidianPearlMat(PEARL_PALETTE.obsidianTeal, { iridescence: 0.74 });
  const matObsidianSlate = obsidianPearlMat(PEARL_PALETTE.obsidianSlate, { iridescence: 0.65 });
  const matPearl = motherOfPearlMat(PEARL_PALETTE.nacre);
  const matPearlWarm = motherOfPearlMat(PEARL_PALETTE.nacreWarm, { iridescence: 0.88 });
  const matBrass = champagneBrassMat(PEARL_PALETTE.champagne);
  const matDarkIron = obsidianPearlMat(0x111520, { metalness: 0.68, roughness: 0.28, iridescence: 0.5 });

  // ---------- 1. Two-Layer Matte Pavement + Glossy Acetate/Glass Glaze Overlay ----------
  const { map: roadColorMap, roughnessMap, bumpMap } = createStreetTextures();
  const acetateSheenTex = createAcetateSheenTexture();

  // Bottom layer: Tactile matte printed cobblestone/pavement
  const roadMat = new THREE.MeshPhysicalMaterial({
    color: 0x161d2e,
    map: roadColorMap,
    roughness: 0.84, // deliberately matte beneath the transparent glass sheet!
    roughnessMap,
    bumpMap,
    bumpScale: 0.048,
    metalness: 0.06,
    clearcoat: 0.25,
    clearcoatRoughness: 0.4,
    iridescence: 0.35,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(76, 30), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0, 6.2);
  road.receiveShadow = true;
  group.add(road);
  // The studio strips' reflection is what turned the street milky; the lamps
  // and the marquee are what a wet street at night should show (lampLight.js).
  roadMat.envMapIntensity = 0.3;

  // Top layer: Transparent razor-glossy acetate/glass glaze hovering 0.025 units above pavement!
  // Captures the crisp editorial glass-on-matte-paper optical depth from the reference image!
  const roadGlazeMat = acetateGlazeMat({
    // A dark wet film rather than a white sheet lit by the studio strips.
    color: 0x0a0d16,
    envBase: 0.55,
    opacity: 0.24,
    roughness: 0.018,
    clearcoat: 1.0,
    clearcoatRoughness: 0.012,
  });
  const roadGlaze = new THREE.Mesh(new THREE.PlaneGeometry(66, 22), roadGlazeMat);
  roadGlaze.rotation.x = -Math.PI / 2;
  roadGlaze.position.set(0, 0.025, 5.2);
  roadGlaze.renderOrder = 2;
  group.add(roadGlaze);

  // Subtle crisp diagonal glass-sheet specular ribbon sweeping across the foreground pavement
  const sheenRibbonMat = new THREE.MeshBasicMaterial({
    map: acetateSheenTex,
    transparent: true,
    opacity: 0.08,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sheenRibbon = new THREE.Mesh(new THREE.PlaneGeometry(34, 10.5), sheenRibbonMat);
  sheenRibbon.rotation.x = -Math.PI / 2;
  sheenRibbon.position.set(-1.8, 0.032, 3.8);
  sheenRibbon.renderOrder = 3;
  group.add(sheenRibbon);

  // Glistening wet mirror glass puddles along the curb
  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: 0x141b2c,
    roughness: 0.03,
    metalness: 0.45,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    iridescence: 0.95,
    iridescenceIOR: 1.45,
    iridescenceThicknessRange: [240, 580],
    transparent: true,
    opacity: 0.72,
  });
  for (const [px, pz, sx, sz] of [
    [-11.2, 0.9, 1.5, 0.75],
    [-4.8, 1.3, 2.0, 0.85],
    [1.8, 1.0, 2.4, 0.95],
    [7.4, 1.45, 1.7, 0.7],
  ]) {
    const p = new THREE.Mesh(new THREE.CircleGeometry(1, 24), puddleMat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(px, 0.015, pz);
    p.scale.set(sx, sz, 1);
    group.add(p);
  }

  // Pearl dashed road lane markings (hidden in Fontaine mode where roundabout lane lines align to the fountain center!)
  const standardLaneLines = new THREE.Group();
  const dashMat = new THREE.MeshStandardMaterial({
    color: 0xe6e0f2,
    roughness: 0.5,
    emissive: 0x26283a,
    emissiveIntensity: 0.35,
  });
  for (let x = -22; x <= 22; x += 2.6) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.012, 0.09), dashMat);
    dash.position.set(x, 0.008, 3.35);
    standardLaneLines.add(dash);
  }
  group.add(standardLaneLines);

  // Raised beveled pearl-slate sidewalk + clear acetate glaze coat
  const sidewalkMat = obsidianPearlMat(0x1f2638, { roughness: 0.62, clearcoat: 0.3, iridescence: 0.48 });
  const sidewalk = new THREE.Mesh(new RoundedBoxGeometry(48, 0.2, 2.52, 2, 0.03), sidewalkMat);
  sidewalk.position.set(0, 0.1, -1.46);
  sidewalk.receiveShadow = true;
  group.add(sidewalk);

  // Subtle thin glossy glass-film glaze along sidewalk top
  const sidewalkGlaze = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 2.38),
    acetateGlazeMat({ opacity: 0.14, iridescence: 0.45 })
  );
  sidewalkGlaze.rotation.x = -Math.PI / 2;
  sidewalkGlaze.position.set(0, 0.206, -1.46);
  sidewalkGlaze.renderOrder = 2;
  group.add(sidewalkGlaze);

  const curbTrim = new THREE.Mesh(new RoundedBoxGeometry(48, 0.06, 0.14, 2, 0.02), matPearl);
  curbTrim.position.set(0, 0.19, -0.25);
  group.add(curbTrim);

  for (let x = -20; x <= 20; x += 2.2) {
    const joint = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.008, 2.32), matBrass);
    joint.position.set(x, 0.203, -1.48);
    group.add(joint);
  }

  // ---------- Instanced Windows Registry ----------
  const windowSpecs = [];

  function addSculptedWindowGrid(cx, baseY, z, cols, rows, dx, dy, w = 0.78, h = 1.12, priority = 0) {
    const startX = cx - ((cols - 1) * dx) / 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = startX + c * dx;
        const wy = baseY + r * dy;
        windowSpecs.push({ x: wx, y: wy, z: z + 0.025, w: w - 0.06, h: h - 0.06, priority });

        const sill = new THREE.Mesh(new RoundedBoxGeometry(w + 0.18, 0.08, 0.16, 2, 0.015), matPearl);
        sill.position.set(wx, wy - h / 2 - 0.03, z + 0.06);
        const lintel = new THREE.Mesh(new RoundedBoxGeometry(w + 0.14, 0.07, 0.12, 2, 0.015), matBrass);
        lintel.position.set(wx, wy + h / 2 + 0.03, z + 0.05);
        const vMull = new THREE.Mesh(new THREE.BoxGeometry(0.03, h, 0.04), matBrass);
        vMull.position.set(wx, wy, z + 0.045);
        const hMull = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, 0.04), matBrass);
        hMull.position.set(wx, wy, z + 0.045);
        group.add(sill, lintel, vMull, hMull);
      }
    }
  }

  // ---------- 2. The Lumina Picture House (Center Theater at x = +2.5) ----------
  const tx = TOWN_METRICS.theaterX;
  const fz = TOWN_METRICS.facadeZ;
  const theaterGroup = new THREE.Group();
  theaterGroup.name = 'LuminaPictureHouse';
  group.add(theaterGroup);

  const theaterBody = new THREE.Mesh(new RoundedBoxGeometry(9.2, 6.8, 7.0, 2, 0.06), matObsidianPlum);
  theaterBody.position.set(tx, 3.6, fz - 3.5);
  theaterGroup.add(theaterBody);

  const tiers = [
    { w: 9.4, h: 0.36, y: 7.12, mat: matPearl },
    { w: 5.9, h: 0.9, y: 7.72, mat: matObsidianSlate },
    { w: 6.1, h: 0.14, y: 8.2, mat: matBrass },
    { w: 3.1, h: 1.05, y: 8.65, mat: matObsidianPlum },
    { w: 3.3, h: 0.14, y: 9.2, mat: matPearl },
  ];
  for (const t of tiers) {
    const m = new THREE.Mesh(new RoundedBoxGeometry(t.w, t.h, 0.56, 2, 0.03), t.mat);
    m.position.set(tx, t.y, fz - 0.14);
    theaterGroup.add(m);
  }

  for (const px of [tx - 4.3, tx - 3.05, tx + 3.05, tx + 4.3]) {
    const pil = new THREE.Mesh(new RoundedBoxGeometry(0.36, 6.65, 0.28, 2, 0.04), matPearl);
    pil.position.set(px, 3.52, fz + 0.06);
    const cap = new THREE.Mesh(new RoundedBoxGeometry(0.48, 0.18, 0.36, 2, 0.02), matBrass);
    cap.position.set(px, 6.82, fz + 0.08);
    theaterGroup.add(pil, cap);
  }

  const clockPos = new THREE.Vector3(tx, 8.48, fz + 0.16);
  const clockOuter = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.09, 14, 32), matBrass);
  clockOuter.position.copy(clockPos);
  const clockPearlRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.045, 10, 32), matPearl);
  clockPearlRing.position.set(clockPos.x, clockPos.y, clockPos.z - 0.02);
  theaterGroup.add(clockOuter, clockPearlRing);

  // Three Sculpted Arched Upper Windows
  const archXs = [tx - 1.85, tx, tx + 1.85];
  const archTopPanes = [];
  const archTopGeo = new THREE.CircleGeometry(0.5, 20, 0, Math.PI);
  const archRingGeo = new THREE.TorusGeometry(0.53, 0.055, 10, 20, Math.PI);

  for (const ax of archXs) {
    const baseY = 5.15;
    const jL = new THREE.Mesh(new RoundedBoxGeometry(0.1, 1.02, 0.16, 2, 0.02), matPearl);
    jL.position.set(ax - 0.53, baseY + 0.51, fz + 0.05);
    const jR = jL.clone();
    jR.position.x = ax + 0.53;
    const sill = new THREE.Mesh(new RoundedBoxGeometry(1.26, 0.1, 0.2, 2, 0.02), matPearl);
    sill.position.set(ax, baseY - 0.04, fz + 0.07);
    const archCrown = new THREE.Mesh(archRingGeo, matPearl);
    archCrown.position.set(ax, baseY + 1.0, fz + 0.06);
    const keystone = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.18, 0.16, 2, 0.02), matBrass);
    keystone.position.set(ax, baseY + 1.54, fz + 0.08);
    const vMull = new THREE.Mesh(new THREE.BoxGeometry(0.032, 1.48, 0.05), matBrass);
    vMull.position.set(ax, baseY + 0.74, fz + 0.06);
    const hMull = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.032, 0.05), matBrass);
    hMull.position.set(ax, baseY + 0.62, fz + 0.06);
    theaterGroup.add(jL, jR, sill, archCrown, keystone, vMull, hMull);

    windowSpecs.push({ x: ax, y: baseY + 0.5, z: fz + 0.03, w: 1.0, h: 1.0, priority: 1 });
    const crownMat = new THREE.MeshBasicMaterial({ color: 0x161b2a, toneMapped: false });
    const crownMesh = new THREE.Mesh(archTopGeo, crownMat);
    crownMesh.position.set(ax, baseY + 1.0, fz + 0.03);
    theaterGroup.add(crownMesh);
    archTopPanes.push({ winIdx: windowSpecs.length - 1, mat: crownMat });
  }

  // Wide Beveled Marquee Canopy
  const marqueeWidth = 7.5;
  const marqueeHeight = 1.3;
  const marqueeDepth = 1.95;
  const marqueeY = 4.06;
  const marqueeZ = fz + marqueeDepth / 2 - 0.05;

  const marqueeBox = new THREE.Mesh(
    new RoundedBoxGeometry(marqueeWidth, marqueeHeight, marqueeDepth, 3, 0.1),
    obsidianPearlMat(0x171b2d, { iridescence: 0.9, clearcoat: 0.9 })
  );
  marqueeBox.position.set(tx, marqueeY, marqueeZ);
  theaterGroup.add(marqueeBox);

  const topRim = new THREE.Mesh(
    new RoundedBoxGeometry(marqueeWidth + 0.16, 0.11, marqueeDepth + 0.12, 2, 0.03),
    matBrass
  );
  topRim.position.set(tx, marqueeY + marqueeHeight / 2 + 0.03, marqueeZ);
  const botRim = topRim.clone();
  botRim.position.y = marqueeY - marqueeHeight / 2 - 0.03;
  theaterGroup.add(topRim, botRim);

  for (const rx of [tx - 3.35, tx + 3.35]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.95, 8), matBrass);
    rod.position.set(rx, 5.15, fz + 0.85);
    rod.rotation.x = -0.92;
    theaterGroup.add(rod);
  }

  // Scalloped Valance
  const scallopCount = 12;
  const scallopSpan = marqueeWidth - 0.26;
  const scallopR = scallopSpan / (scallopCount * 2);
  const scallopGeo = new THREE.CylinderGeometry(scallopR, scallopR, 0.08, 14, 1, false, 0, Math.PI);
  for (let i = 0; i < scallopCount; i++) {
    const sx = tx - scallopSpan / 2 + scallopR + i * scallopR * 2;
    const sc = new THREE.Mesh(scallopGeo, i % 2 === 0 ? matPearl : matPearlWarm);
    sc.rotation.x = Math.PI / 2;
    sc.rotation.z = Math.PI;
    sc.position.set(sx, marqueeY - marqueeHeight / 2 - 0.06, marqueeZ + marqueeDepth / 2 - 0.06);
    theaterGroup.add(sc);
  }

  const soffitLight = new THREE.PointLight(0xffe6c4, 2.4, 7.0, 2);
  soffitLight.position.set(tx, marqueeY - 0.85, marqueeZ + 0.1);
  theaterGroup.add(soffitLight);

  // Grand beveled marble entrance steps
  const step1 = new THREE.Mesh(new RoundedBoxGeometry(5.8, 0.14, 0.8, 2, 0.025), matPearlWarm);
  step1.position.set(tx, 0.2 + 0.07, fz + 0.38);
  const step2 = new THREE.Mesh(new RoundedBoxGeometry(5.2, 0.14, 0.44, 2, 0.025), matPearl);
  step2.position.set(tx, 0.2 + 0.21, fz + 0.2);
  theaterGroup.add(step1, step2);

  const lobbyMat = new THREE.MeshBasicMaterial({ color: 0x3b2d34 });
  const lobbyBack = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 2.4), lobbyMat);
  lobbyBack.position.set(tx, 0.48 + 1.2, fz - 0.08);
  theaterGroup.add(lobbyBack);

  // Three Hinged Glass-and-Brass Double Doors
  const doorPivots = [];
  const doorCenters = [tx - 1.48, tx, tx + 1.48];
  const doorLeafW = 0.62;
  const doorH = 2.26;
  const doorBaseY = 0.48;
  const doorGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x2c344d,
    emissive: 0x614e3a,
    emissiveIntensity: 0.45,
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    iridescence: 0.85,
  });

  for (const dcx of doorCenters) {
    const topF = new THREE.Mesh(new RoundedBoxGeometry(doorLeafW * 2 + 0.18, 0.1, 0.14, 2, 0.02), matBrass);
    topF.position.set(dcx, doorBaseY + doorH + 0.05, fz + 0.04);
    theaterGroup.add(topF);

    const makeLeaf = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(dcx + side * doorLeafW, doorBaseY, fz + 0.03);
      const dir = -side;
      const leafFrame = new THREE.Mesh(new RoundedBoxGeometry(doorLeafW - 0.02, doorH, 0.09, 2, 0.015), matObsidian);
      leafFrame.position.set(dir * (doorLeafW / 2), doorH / 2, 0);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(doorLeafW - 0.2, 1.05, 0.1), doorGlassMat);
      glass.position.set(dir * (doorLeafW / 2), 1.56, 0.005);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8), matBrass);
      handle.position.set(dir * (doorLeafW - 0.1), 1.02, 0.07);
      pivot.add(leafFrame, glass, handle);
      theaterGroup.add(pivot);
      return pivot;
    };
    doorPivots.push({ leftPivot: makeLeaf(-1), rightPivot: makeLeaf(1) });
  }

  // Poster Vitrines: Matte Archival Printed Paper behind a Razor-Glossy Acetate Glass Sheet!
  const posterMat = new THREE.MeshStandardMaterial({
    map: createPosterTexture('#a8dfd9'),
    roughness: 0.92, // rich matte printed paper underneath!
    metalness: 0.0,
  });
  const vitrineGlassMat = acetateGlazeMat({ opacity: 0.26, iridescence: 0.6 });
  const vitrineSheenMat = new THREE.MeshBasicMaterial({
    map: acetateSheenTex,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (const px of [tx - 3.55, tx + 3.55]) {
    const casing = new THREE.Mesh(new RoundedBoxGeometry(1.06, 1.62, 0.14, 2, 0.025), matBrass);
    casing.position.set(px, 1.78, fz + 0.07);
    const posterFace = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.4), posterMat);
    posterFace.position.set(px, 1.78, fz + 0.145);
    // Physically separated glossy transparent glass/acetate pane hovering in front of the matte poster!
    const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.44), vitrineGlassMat);
    glassPane.position.set(px, 1.78, fz + 0.18);
    const sheenPane = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.44), vitrineSheenMat);
    sheenPane.position.set(px, 1.78, fz + 0.184);
    theaterGroup.add(casing, posterFace, glassPane, sheenPane);
  }

  // Sidewalk Bench
  const bx = TOWN_METRICS.benchPos.x;
  const bz = TOWN_METRICS.benchPos.z;
  const benchShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 0.8),
    new THREE.MeshBasicMaterial({ map: createContactShadowTexture(), transparent: true, opacity: 0.72, depthWrite: false })
  );
  benchShadow.rotation.x = -Math.PI / 2;
  benchShadow.position.set(bx, 0.205, bz);
  group.add(benchShadow);

  const benchSeat = new THREE.Mesh(new RoundedBoxGeometry(1.62, 0.08, 0.48, 2, 0.02), matPearl);
  benchSeat.position.set(bx, 0.2 + 0.42, bz);
  const benchBack = new THREE.Mesh(new RoundedBoxGeometry(1.62, 0.36, 0.07, 2, 0.02), matPearlWarm);
  benchBack.position.set(bx, 0.2 + 0.74, bz - 0.2);
  benchBack.rotation.x = -0.15;
  group.add(benchSeat, benchBack);
  for (const lx of [-0.66, 0.66]) {
    const leg = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.42, 0.44, 2, 0.02), matDarkIron);
    leg.position.set(bx + lx, 0.2 + 0.21, bz);
    group.add(leg);
  }

  // ---------- 3. Sculpted Neighbor Buildings & Skyline ----------
  const leftX = -5.0;
  const leftW = 5.4;
  const leftH = 4.35;
  const leftBldg = new THREE.Mesh(new RoundedBoxGeometry(leftW, leftH, 5.9, 2, 0.05), matObsidianTeal);
  leftBldg.position.set(leftX, leftH / 2 + 0.2, fz - 2.95);
  const leftCornice = new THREE.Mesh(new RoundedBoxGeometry(leftW + 0.32, 0.3, 0.42, 2, 0.03), matPearl);
  leftCornice.position.set(leftX, leftH + 0.32, fz - 0.05);
  group.add(leftBldg, leftCornice);

  for (let sx = leftX - leftW / 2 + 0.38; sx < leftX + leftW / 2 - 0.15; sx += 0.48) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, leftH - 0.2, 0.07), matObsidianSlate);
    rib.position.set(sx, leftH / 2 + 0.2, fz + 0.02);
    group.add(rib);
  }
  addSculptedWindowGrid(leftX, 2.7, fz, 1, 1, 1, 1, 1.24, 1.38, 2);

  const awning = new THREE.Mesh(new RoundedBoxGeometry(2.4, 0.14, 0.9, 2, 0.03), matPearlWarm);
  awning.position.set(leftX, 1.65, fz + 0.38);
  awning.rotation.x = 0.26;
  group.add(awning);

  const rightX = 9.95;
  const rightW = 5.5;
  const rightH = 8.2;
  const rightBldg = new THREE.Mesh(new RoundedBoxGeometry(rightW, rightH, 6.4, 2, 0.06), matObsidianSlate);
  rightBldg.position.set(rightX, rightH / 2 + 0.2, fz - 3.2);
  const rightCornice = new THREE.Mesh(new RoundedBoxGeometry(rightW + 0.36, 0.38, 0.54, 2, 0.04), matPearl);
  rightCornice.position.set(rightX, rightH + 0.34, fz - 0.05);
  group.add(rightBldg, rightCornice);
  addSculptedWindowGrid(rightX, 2.8, fz, 3, 3, 1.5, 2.1, 0.78, 1.16, 2);

  const feLevels = [2.25, 4.35, 6.45];
  const feZ = fz + 0.38;
  for (const y of feLevels) {
    const deck = new THREE.Mesh(new RoundedBoxGeometry(3.6, 0.07, 0.68, 2, 0.015), matDarkIron);
    deck.position.set(rightX, y, feZ);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.04, 0.04), matBrass);
    topRail.position.set(rightX, y + 0.62, feZ + 0.32);
    group.add(deck, topRail);
    for (let bxPos = rightX - 1.72; bxPos <= rightX + 1.75; bxPos += 0.57) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.62, 6), matDarkIron);
      post.position.set(bxPos, y + 0.31, feZ + 0.32);
      group.add(post);
    }
  }
  const stair1 = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.08, 0.28), matDarkIron);
  stair1.position.set(rightX, 3.3, feZ + 0.14);
  stair1.rotation.z = 0.62;
  const stair2 = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.08, 0.28), matDarkIron);
  stair2.position.set(rightX, 5.4, feZ + 0.14);
  stair2.rotation.z = -0.62;
  group.add(stair1, stair2);

  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.82, 1.45, 14), matObsidianPlum);
  tank.position.set(10.7, rightH + 0.2 + 1.35, fz - 3.6);
  const tankCap = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.72, 14), matBrass);
  tankCap.position.set(10.7, rightH + 0.2 + 2.42, fz - 3.6);
  group.add(tank, tankCap);

  const extraBuildings = [
    { x: -10.35, w: 4.9, h: 6.5, d: 5.9, mat: matObsidian, cols: 2, rows: 3, winBaseY: 2.2, dy: 1.65 },
    { x: -14.95, w: 4.2, h: 5.2, d: 5.6, mat: matObsidianPlum, cols: 2, rows: 2, winBaseY: 2.2, dy: 1.75 },
    { x: -19.05, w: 4.0, h: 7.1, d: 5.6, mat: matObsidianTeal, cols: 2, rows: 3, winBaseY: 2.3, dy: 1.75 },
    { x: 15.35, w: 5.1, h: 5.8, d: 5.8, mat: matObsidian, cols: 2, rows: 2, winBaseY: 2.3, dy: 1.85 },
  ];
  for (const b of extraBuildings) {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(b.w, b.h, b.d, 2, 0.05), b.mat);
    mesh.position.set(b.x, b.h / 2 + 0.2, fz - b.d / 2);
    const cap = new THREE.Mesh(new RoundedBoxGeometry(b.w + 0.28, 0.3, 0.42, 2, 0.03), matPearlWarm);
    cap.position.set(b.x, b.h + 0.32, fz - 0.08);
    group.add(mesh, cap);
    addSculptedWindowGrid(b.x, b.winBaseY, fz, b.cols, b.rows, b.w * 0.42, b.dy, 0.74, 1.06, 0);
  }

  // Misty distant skyline silhouettes
  const skylineMat = new THREE.MeshLambertMaterial({ color: 0x101626 });
  for (const [sx, sh, sz, sw, sd] of [
    [-22, 11, -18, 6, 12],
    [-14, 13, -22, 5.5, 14],
    [-6, 10, -20, 6.5, 10],
    [4, 14, -24, 6, 15],
    [13, 12, -21, 5.5, 13],
    [22, 10, -19, 6, 11],
  ]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), skylineMat);
    tower.position.set(sx, sh / 2, sz);
    group.add(tower);
  }

  // ---------- 4. Holiday & World Props Groups ----------
  const christmasProps = buildChristmasProps(tx, fz, matBrass);
  const halloweenProps = buildHalloweenProps(tx, fz);
  const sakuraProps = buildSakuraProps(tx, fz);
  const fontaineProps = buildFontaineProps(tx, fz, matBrass);
  const stardewProps = buildStardewProps(tx, fz, matBrass);
  group.add(christmasProps, halloweenProps, sakuraProps, fontaineProps.group, stardewProps.group);

  // Enable clean architectural soft shadow casting on main buildings + Split-Style Ink Edges
  [theaterBody, leftBldg, rightBldg, marqueeBox].forEach((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
  });
  const sharedInkEdgeMat = new THREE.LineBasicMaterial({
    color: 0x242e42,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const sharedInkLines = [];
  for (const m of [theaterBody, leftBldg, rightBldg, marqueeBox]) {
    const ln = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 26), sharedInkEdgeMat);
    ln.visible = false;
    ln.renderOrder = 2;
    m.add(ln);
    sharedInkLines.push(ln);
  }

  // ---------- 5. Instanced Glowing Windows ----------
  const winCount = windowSpecs.length;
  const windowsInstanced = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    winCount
  );
  const dummy = new THREE.Object3D();
  const windowOrder = windowSpecs.map((_, idx) => idx);
  windowOrder.sort((a, b) => {
    const pa = windowSpecs[a].priority;
    const pb = windowSpecs[b].priority;
    if (pa !== pb) return pb - pa;
    const ha = Math.sin(a * 12.9898) * 43758.5453;
    const hb = Math.sin(b * 12.9898) * 43758.5453;
    return (ha - Math.floor(ha)) - (hb - Math.floor(hb));
  });

  const colorOff = new THREE.Color(0x161c2c);
  const colorSoft = new THREE.Color(0x8e8092);
  const colorLitA = new THREE.Color(0xe6c89c);
  const colorLitB = new THREE.Color(0xdfb4c6);
  const colorBright = new THREE.Color(0xffe6bc);

  for (let i = 0; i < winCount; i++) {
    const spec = windowSpecs[i];
    dummy.position.set(spec.x, spec.y, spec.z);
    dummy.scale.set(spec.w, spec.h, 1);
    dummy.updateMatrix();
    windowsInstanced.setMatrixAt(i, dummy.matrix);
    windowsInstanced.setColorAt(i, colorOff);
  }
  windowsInstanced.instanceMatrix.needsUpdate = true;
  if (windowsInstanced.instanceColor) windowsInstanced.instanceColor.needsUpdate = true;
  group.add(windowsInstanced);

  let lastDoneCount = 0;
  let lastAllLit = false;

  function setLitWindows(doneCount, allLit = false) {
    lastDoneCount = doneCount;
    lastAllLit = allLit;
    const litTotal = allLit ? winCount : Math.min(winCount, 4 + Math.max(0, doneCount) * 2);
    for (let rank = 0; rank < winCount; rank++) {
      const idx = windowOrder[rank];
      let chosen = colorOff;
      if (allLit) {
        chosen = rank % 3 === 0 ? colorBright : rank % 3 === 1 ? colorLitA : colorLitB;
      } else if (rank < 4) {
        chosen = colorSoft;
      } else if (rank < litTotal) {
        chosen = rank % 2 === 0 ? colorLitA : colorLitB;
      }
      windowsInstanced.setColorAt(idx, chosen);
      for (const ap of archTopPanes) {
        if (ap.winIdx === idx) ap.mat.color.copy(chosen);
      }
    }
    if (windowsInstanced.instanceColor) windowsInstanced.instanceColor.needsUpdate = true;
  }

  function tweenColor(targetColor, hex, dur) {
    const c = new THREE.Color(hex);
    if (dur <= 0) {
      targetColor.copy(c);
      return;
    }
    gsap.to(targetColor, { r: c.r, g: c.g, b: c.b, duration: dur, ease: 'power2.out' });
  }

  // Pre-cache poster textures per accent hex so theme switching never allocates canvases or recompiles shaders!
  const posterTexCache = new Map();
  posterTexCache.set('#a8dfd9', posterMat.map);

  function setTheme(themeId, animate = true) {
    const theme = getTheme(themeId);
    const dur = animate ? 0.55 : 0;
    const a = theme.architecture;

    tweenColor(matObsidianPlum.color, a.theaterBody, dur);
    tweenColor(matObsidianTeal.color, a.leftBldg, dur);
    tweenColor(matObsidianSlate.color, a.rightBldg, dur);
    tweenColor(matObsidian.color, a.extraA, dur);
    tweenColor(matPearl.color, a.trim, dur);
    tweenColor(matPearlWarm.color, a.trimWarm, dur);
    tweenColor(matBrass.color, a.brass, dur);
    tweenColor(roadMat.color, a.roadBase, dur);
    tweenColor(sidewalkMat.color, a.sidewalkBase, dur);

    // Swap cached poster texture without triggering material.needsUpdate shader recompile
    if (!posterTexCache.has(a.pavementAccent)) {
      posterTexCache.set(a.pavementAccent, createPosterTexture(a.pavementAccent));
    }
    posterMat.map = posterTexCache.get(a.pavementAccent);

    // Update window color palette and refresh
    colorOff.setHex(theme.windows.off);
    colorSoft.setHex(theme.windows.soft);
    colorLitA.setHex(theme.windows.litA);
    colorLitB.setHex(theme.windows.litB);
    colorBright.setHex(theme.windows.bright);
    setLitWindows(lastDoneCount, lastAllLit);

    // Toggle holiday / world props groups
    christmasProps.visible = theme.id === 'christmas';
    halloweenProps.visible = theme.id === 'halloween';
    sakuraProps.visible = theme.id === 'sakura';
    fontaineProps.group.visible = theme.id === 'fontaine';
    stardewProps.group.visible = theme.id === 'stardew';
    // Hide standard road lane dashes on Fontaine roundabout, Stardew meadow & Stormwind canal
    standardLaneLines.visible =
      theme.id !== 'fontaine' && theme.id !== 'stardew' && theme.id !== 'stormwind';
    // Keep glossy acetate glaze crisp on urban streets, off on Stardew grass & Stormwind canal
    sheenRibbon.visible = theme.id !== 'stardew' && theme.id !== 'stormwind';
    roadGlaze.visible = theme.id !== 'stardew' && theme.id !== 'stormwind';

    // Split Style by World: crisp ink edges & cel matte feel on game worlds, glossy PBR iridescence on Pearl/Holiday
    const isCelWorld = theme.id === 'fontaine' || theme.id === 'stardew' || theme.id === 'stormwind';
    sharedInkEdgeMat.color.setHex(theme.id === 'stardew' ? 0x3b2619 : 0x202d45);
    for (const ln of sharedInkLines) ln.visible = isCelWorld;
    matObsidianPlum.iridescence = isCelWorld ? 0.06 : 0.78;
    matObsidianTeal.iridescence = isCelWorld ? 0.06 : 0.74;
    matObsidianSlate.iridescence = isCelWorld ? 0.06 : 0.65;
    matPearl.iridescence = isCelWorld ? 0.08 : 0.92;
  }

  setLitWindows(0, false);

  function setLobbyGlow(bright) {
    lobbyMat.color.setHex(bright ? 0xf0d6ab : 0x3b2d34);
    soffitLight.intensity = bright ? 4.4 : 2.4;
  }

  let onWet = null;
  function setWetRoad(wetness) {
    const w = Math.max(0, Math.min(1, wetness));
    // Uniform-only updates (NEVER set material.needsUpdate = true inside an animation loop!)
    roadGlazeMat.opacity = 0.24 + w * 0.22;
    sheenRibbonMat.opacity = 0.08 + w * 0.14;
    onWet?.(w);
    puddleMat.opacity = 0.72 + w * 0.26;
    roadMat.roughness = 0.84 - w * 0.22;
  }

  // The street's fixed pieces (facades, cornices, sills, railings...) become
  // one draw per material. Only the town group's own pieces: the theme groups
  // and the theatre are shown, hidden and animated on their own.
  mergeStatic(group, { keep: [road, roadGlaze, sheenRibbon] });
  // The theatre too, all but its doors (they swing open in celebrations).
  mergeStatic(theaterGroup, { deep: true, keep: doorPivots.flatMap((d) => [d.leftPivot, d.rightPivot]) });

  return {
    group,
    roadMat,
    doors: doorPivots,
    marqueeMount: {
      x: tx,
      y: marqueeY,
      z: marqueeZ + marqueeDepth / 2 + 0.015,
      width: marqueeWidth,
      height: marqueeHeight,
      depth: marqueeDepth,
      centerZ: marqueeZ,
    },
    clockMount: {
      x: clockPos.x,
      y: clockPos.y,
      z: clockPos.z + 0.06,
      radius: 0.62,
    },
    setLitWindows,
    setLobbyGlow,
    setWetRoad,
    /** Called with 0–1 whenever the street gets wetter or drier. */
    onWetness: (fn) => (onWet = fn),
    setTheme,
    /** Each theme's own props, by theme id (shown one at a time). */
    getThemeGroups: () => ({
      christmas: christmasProps,
      halloween: halloweenProps,
      sakura: sakuraProps,
      fontaine: fontaineProps.group,
      stardew: stardewProps.group,
    }),
    tick(elapsed) {
      fontaineProps.animate(elapsed);
      stardewProps.animate(elapsed);
    },
  };
}
