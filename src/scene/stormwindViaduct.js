import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import gsap from 'gsap';
import { clock } from '../ui/format.js';
import { createLampSource } from './lampLight.js';
import { mergeStatic } from './mergeStatic.js';

const isReducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const LAMP_COUNT = 10;

function kelvinToHex(k) {
  const t = Math.max(0, Math.min(1, (k - 2200) / (5000 - 2200)));
  const c = new THREE.Color().setRGB(
    1.0,
    0.72 + t * 0.24,
    0.36 + t * 0.62
  );
  return c;
}

function makeGlowSpriteTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 245, 215, 0.95)');
  g.addColorStop(0.28, 'rgba(255, 204, 128, 0.55)');
  g.addColorStop(0.62, 'rgba(255, 174, 88, 0.14)');
  g.addColorStop(1, 'rgba(255, 160, 70, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Watch Town V4 Vertical Slice #1 — Blender 5.3 Stormwind Canal Viaduct
 * Loads Draco-compressed stormwind_viaduct.glb + rigged jaina_hero.glb and
 * wires every Watch Town mechanic (10 progress lamps, live marquee countdown,
 * rotating clock hand, door celebration, and Jaina's skeletal walk/cast/celebrate clips)
 * directly onto the named Blender anchor empties.
 *
 * onModel(root) is called with each model once it has loaded and joined the scene.
 */
export function createStormwindViaduct(scene, { onModel } = {}) {
  const group = new THREE.Group();
  group.name = 'StormwindViaductV4';
  group.visible = false;
  scene.add(group);

  // Subtle warm golden-hour key light + cool canal shadow fill (avoids double-lighting washout with weather.js!)
  const viaductSun = new THREE.DirectionalLight(0xffb566, 0.72);
  viaductSun.position.set(-20, 18, 15);
  viaductSun.castShadow = true;
  viaductSun.shadow.mapSize.set(2048, 2048);
  viaductSun.shadow.camera.near = 2;
  viaductSun.shadow.camera.far = 90;
  const d = 28;
  viaductSun.shadow.camera.left = -d;
  viaductSun.shadow.camera.right = d;
  viaductSun.shadow.camera.top = d;
  viaductSun.shadow.camera.bottom = -d;
  viaductSun.shadow.bias = -0.0005;
  group.add(viaductSun);

  const viaductHemi = new THREE.HemisphereLight(0xf2c994, 0x162942, 0.22);
  group.add(viaductHemi);

  // Marquee Dynamic Canvas Texture (mounted onto ANCHOR_MARQUEE)
  const marqueeCanvas = document.createElement('canvas');
  marqueeCanvas.width = 1024;
  marqueeCanvas.height = 256;
  const mCtx = marqueeCanvas.getContext('2d');
  const marqueeTex = new THREE.CanvasTexture(marqueeCanvas);
  marqueeTex.colorSpace = THREE.SRGBColorSpace;
  marqueeTex.anisotropy = 4;

  const marqueeMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.55, 1.24),
    new THREE.MeshBasicMaterial({ map: marqueeTex, toneMapped: false })
  );
  marqueeMesh.position.set(6.75, 3.85, 0);
  marqueeMesh.rotation.y = -Math.PI / 2;
  group.add(marqueeMesh);

  // Chasing Golden Marquee Bulbs around the Viaduct Picture House Marquee
  const bulbCount = 34;
  const bulbMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.055, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    bulbCount
  );
  const bulbDummy = new THREE.Object3D();
  const bulbPositions = [];
  const bw = 5.65;
  const bh = 1.32;
  for (let i = 0; i < 14; i++) bulbPositions.push([0, bh / 2, -bw / 2 + (i / 13) * bw]);
  for (let i = 1; i <= 3; i++) bulbPositions.push([0, bh / 2 - (i / 4) * bh, bw / 2]);
  for (let i = 0; i < 14; i++) bulbPositions.push([0, -bh / 2, bw / 2 - (i / 13) * bw]);
  for (let i = 1; i <= 3; i++) bulbPositions.push([0, -bh / 2 + (i / 4) * bh, -bw / 2]);
  const bulbBasePos = new THREE.Vector3(6.74, 3.85, 0);
  bulbPositions.forEach(([ox, oy, oz], i) => {
    bulbDummy.position.set(bulbBasePos.x + ox, bulbBasePos.y + oy, bulbBasePos.z + oz);
    bulbDummy.updateMatrix();
    bulbMesh.setMatrixAt(i, bulbDummy.matrix);
  });
  bulbMesh.instanceMatrix.needsUpdate = true;
  group.add(bulbMesh);

  const bulbState = { phase: 0, speed: 1.0 };
  const tmpColor = new THREE.Color();
  function updateBulbs() {
    for (let i = 0; i < bulbCount; i++) {
      const dist = ((i - bulbState.phase) % bulbCount + bulbCount) % bulbCount;
      const wave = 0.45 + 0.55 * Math.pow(Math.max(0, Math.cos((dist / bulbCount) * Math.PI * 6)), 2);
      tmpColor.setRGB(1.0 * wave + 0.35, 0.82 * wave + 0.25, 0.46 * wave + 0.12);
      bulbMesh.setColorAt(i, tmpColor);
    }
    if (bulbMesh.instanceColor) bulbMesh.instanceColor.needsUpdate = true;
  }
  const chaseTl = gsap.timeline({ repeat: -1 });
  chaseTl.to(bulbState, { phase: bulbCount, duration: 8.5, ease: 'none', onUpdate: updateBulbs });
  if (isReducedMotion()) chaseTl.pause();
  updateBulbs();

  // Golden Clock Face + Rotating Progress Hand (mounted onto ANCHOR_CLOCK_HAND)
  const clockGroup = new THREE.Group();
  clockGroup.position.set(7.2, 9.67, 0);
  clockGroup.rotation.y = -Math.PI / 2;
  group.add(clockGroup);

  const handPivot = new THREE.Group();
  handPivot.position.z = 0.08;
  clockGroup.add(handPivot);
  const handBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.68, 0.04),
    new THREE.MeshBasicMaterial({ color: 0xffe4a0, toneMapped: false })
  );
  handBar.position.y = 0.26;
  handPivot.add(handBar);

  // State synced even before GLBs finish streaming
  let active = false;
  let loaded = false;
  let loading = false;
  let latestSel = null;
  let latestDay = null;
  let latestProgress = 0;
  let latestEmpty = false;
  let envBrightness = 1.0;
  let envWarmth = 2950;

  // Loaded Blender References
  const lampRecords = [];
  const walkPoints = [];
  let arcaneRing = null;
  const canalBoats = [];
  let doorLeft = null;
  let doorRight = null;
  let jainaRoot = null;
  let mixer = null;
  const actions = new Map();
  let currentAction = null;
  let walkTween = null;
  let jainaPos = new THREE.Vector3(-4.0, 0.0, 0.0);

  const glowTex = makeGlowSpriteTexture();

  function drawMarquee(sel) {
    const w = marqueeCanvas.width;
    const h = marqueeCanvas.height;
    const grad = mCtx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#10203c');
    grad.addColorStop(0.5, '#172c52');
    grad.addColorStop(1, '#0d1a33');
    mCtx.fillStyle = grad;
    mCtx.fillRect(0, 0, w, h);

    mCtx.strokeStyle = '#e8c05a';
    mCtx.lineWidth = 6;
    mCtx.strokeRect(14, 14, w - 28, h - 28);
    mCtx.strokeStyle = 'rgba(122, 224, 255, 0.55)';
    mCtx.lineWidth = 2;
    mCtx.strokeRect(24, 24, w - 48, h - 48);

    mCtx.textAlign = 'center';
    mCtx.textBaseline = 'middle';

    if (!sel) {
      mCtx.fillStyle = '#e8c05a';
      mCtx.font = 'italic 44px "EB Garamond", Georgia, serif';
      mCtx.fillText('STORMWIND STUDY', w / 2, h * 0.42);
      mCtx.fillStyle = '#d8e6ff';
      mCtx.font = '500 28px "EB Garamond", Georgia, serif';
      mCtx.fillText('ADD A VIDEO TO BEGIN', w / 2, h * 0.70);
      marqueeTex.needsUpdate = true;
      return;
    }

    const title = String(sel.title || 'UNTITLED').toUpperCase().slice(0, 34);
    mCtx.fillStyle = '#d8e9ff';
    mCtx.font = '500 32px "EB Garamond", Georgia, serif';
    mCtx.fillText(title.split('').join('\u200A'), w / 2, h * 0.30);

    if (sel.done) {
      mCtx.fillStyle = '#ffd978';
      mCtx.font = '600 94px "EB Garamond", Georgia, serif';
      mCtx.fillText('BRAVO', w / 2, h * 0.67);
    } else {
      mCtx.fillStyle = '#fff6e0';
      mCtx.font = '600 88px "EB Garamond", Georgia, serif';
      mCtx.fillText(clock(sel.left), w / 2, h * 0.67);
    }
    marqueeTex.needsUpdate = true;
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => drawMarquee(latestSel));
  }
  drawMarquee(null);

  function applyLampVisual(rec) {
    const lvl = Math.max(0, rec.proxy.level) * envBrightness;
    const col = kelvinToHex(envWarmth);
    if (rec.coreMat) {
      rec.coreMat.emissive.copy(col);
      rec.coreMat.emissiveIntensity = 0.06 + lvl * 0.85;
    }
    if (rec.light) {
      rec.light.color.copy(col);
      rec.light.intensity = lvl * 2.1;
      rec.light.visible = active && lvl > 0.02;
    }
    if (rec.sprite) {
      rec.sprite.material.color.copy(col);
      rec.sprite.material.opacity = Math.min(0.42, lvl * 0.34);
      rec.sprite.visible = rec.sprite.material.opacity > 0.002;
    }
  }

  function setProgress(p, { animate = true, empty = false } = {}) {
    latestProgress = Math.max(0, Math.min(1, Number(p) || 0));
    latestEmpty = Boolean(empty);
    if (lampRecords.length === 0) return;

    const targets = new Array(LAMP_COUNT).fill(0);
    if (latestEmpty) {
      targets[LAMP_COUNT - 1] = 0.3;
    } else {
      const lit = latestProgress * LAMP_COUNT;
      const full = Math.floor(lit);
      const frac = lit - full;
      for (let i = 0; i < LAMP_COUNT; i++) {
        targets[i] = i < full ? 1.0 : i === full ? frac : 0.0;
      }
    }

    lampRecords.forEach((rec, i) => {
      const tgt = targets[i] ?? 0;
      if (!animate || isReducedMotion()) {
        rec.proxy.level = tgt;
        applyLampVisual(rec);
      } else {
        gsap.to(rec.proxy, {
          level: tgt,
          duration: 0.48,
          delay: i * 0.035,
          ease: 'power2.out',
          onUpdate: () => applyLampVisual(rec),
        });
      }
    });
  }

  function playClip(name, { loop = true, fade = 0.25 } = {}) {
    if (!mixer || !actions.has(name)) return;
    const next = actions.get(name);
    if (currentAction === next && loop) return;
    next.reset();
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    next.fadeIn(fade);
    next.play();
    if (currentAction && currentAction !== next) {
      currentAction.fadeOut(fade);
    }
    currentAction = next;
  }

  function getWalkPointAt(p) {
    const clamped = Math.max(0, Math.min(1, Number(p) || 0));
    if (walkPoints.length >= 2) {
      const f = clamped * (walkPoints.length - 1);
      const i0 = Math.floor(f);
      const i1 = Math.min(walkPoints.length - 1, i0 + 1);
      return new THREE.Vector3().lerpVectors(walkPoints[i0], walkPoints[i1], f - i0);
    }
    return new THREE.Vector3(-12.6 + clamped * 19.2, 0.0, 0.0);
  }

  function syncJaina(sel, day, { animate = true, lastAction = null } = {}) {
    latestSel = sel;
    latestDay = day;
    if (!jainaRoot) return;

    const empty = !day || day.totalCount === 0;
    const p = sel ? Math.max(0, Math.min(1, sel.progress)) : 0;
    const target = getWalkPointAt(empty ? 0.88 : p);

    if (walkTween) {
      walkTween.kill();
      walkTween = null;
    }

    if (empty) {
      jainaRoot.position.copy(target);
      jainaRoot.rotation.y = Math.PI / 2;
      jainaPos.copy(target);
      playClip('Sleep', { loop: true, fade: 0.35 });
      return;
    }

    const dist = jainaRoot.position.distanceTo(target);
    if (!animate || isReducedMotion() || dist < 0.08) {
      jainaRoot.position.copy(target);
      jainaRoot.rotation.y = Math.PI / 2; // Facing +X toward Picture House
      jainaPos.copy(target);
      if (sel?.done) playClip('Celebrate', { loop: true, fade: 0.25 });
      else if (lastAction?.type === 'deduct') {
        playClip('Deduct', { loop: false, fade: 0.15 });
        gsap.delayedCall(1.25, () => {
          if (active && !latestEmpty && !latestSel?.done) playClip('Idle', { loop: true, fade: 0.3 });
        });
      } else {
        playClip('Idle', { loop: true, fade: 0.25 });
      }
      return;
    }

    // Turn Jaina toward travel direction (+X right or -X undo left)
    const dirX = target.x - jainaRoot.position.x;
    jainaRoot.rotation.y = dirX >= 0 ? Math.PI / 2 : -Math.PI / 2;
    playClip('Walk', { loop: true, fade: 0.18 });

    const dur = Math.max(0.65, Math.min(2.6, dist * 0.28));
    walkTween = gsap.to(jainaRoot.position, {
      x: target.x,
      y: target.y,
      z: target.z,
      duration: dur,
      ease: 'power1.inOut',
      onUpdate: () => jainaPos.copy(jainaRoot.position),
      onComplete: () => {
        jainaRoot.rotation.y = Math.PI / 2;
        if (sel?.done) {
          playClip('Celebrate', { loop: true, fade: 0.25 });
        } else if (lastAction?.type === 'deduct') {
          playClip('Deduct', { loop: false, fade: 0.15 });
          gsap.delayedCall(1.2, () => {
            if (active && !latestEmpty && !latestSel?.done) playClip('Idle', { loop: true, fade: 0.3 });
          });
        } else {
          playClip('Idle', { loop: true, fade: 0.28 });
        }
      },
    });
  }

  function loadAssets() {
    if (loaded || loading) return;
    loading = true;

    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('./draco/');
    loader.setDRACOLoader(draco);

    // 1. Load Stormwind Canal Viaduct Environment (.glb)
    loader.load(
      './models/stormwind_viaduct.glb',
      (gltf) => {
        const root = gltf.scene;
        // Procedural Blender Mix/AO nodes export as white fallback in glTF — restore exact rich Arcaves Bridge PBR palette!
        const PROCEDURAL_PALETTE = {
          SW_Foliage_Amber:   { color: 0xa64e16, roughness: 0.82, metalness: 0.0 },
          SW_Foliage_Cypress: { color: 0x1a3820, roughness: 0.85, metalness: 0.0 },
          SW_Ivy_Vine:        { color: 0x224a20, roughness: 0.80, metalness: 0.0 },
          SW_Awning_Ochre:    { color: 0xb06e26, roughness: 0.90, metalness: 0.0 },
          SW_Awning_Crimson:  { color: 0x751a20, roughness: 0.90, metalness: 0.0 },
          SW_Statue_Marble:   { color: 0x948b7d, roughness: 0.72, metalness: 0.04 },
          SW_Canal_Water:     { color: 0x0b4257, roughness: 0.14, metalness: 0.12 },
          SW_Timber_Oak:      { color: 0x4f2e18, roughness: 0.80, metalness: 0.0 },
          SW_Gold_Trim:       { color: 0xb88628, roughness: 0.36, metalness: 0.82 },
          SW_Wrought_Iron:    { color: 0x191d24, roughness: 0.48, metalness: 0.78 },
          SW_Window_Amber:    { color: 0xe6b96a, emissive: 0xd99238, emissiveIntensity: 0.55, roughness: 0.25 },
          SW_Lantern_Core:    { color: 0xffd28a, emissive: 0xffb347, emissiveIntensity: 0.65, roughness: 0.2 },
          SW_Arcane_Cyan:     { color: 0x48c9e8, emissive: 0x2cb4db, emissiveIntensity: 0.85, roughness: 0.18 },
        };

        root.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            if (obj.material) {
              obj.material.envMapIntensity = 0.28;
              if (obj.material.emissiveIntensity > 0.9) {
                obj.material.emissiveIntensity = 0.7;
              }
              const spec = PROCEDURAL_PALETTE[obj.material.name];
              if (spec) {
                if (spec.color != null) obj.material.color.setHex(spec.color);
                if (spec.roughness != null) obj.material.roughness = spec.roughness;
                if (spec.metalness != null) obj.material.metalness = spec.metalness;
                if (spec.emissive != null && obj.material.emissive) {
                  obj.material.emissive.setHex(spec.emissive);
                  obj.material.emissiveIntensity = spec.emissiveIntensity ?? 0.6;
                }
              }
            }
          }
          if (obj.name === 'MageTower_ArcaneRing') arcaneRing = obj;
          if (obj.name.startsWith('Canal_Boat_')) canalBoats.push({ obj, baseY: obj.position.y, idx: canalBoats.length });
          if (obj.name === 'Theater_Door_Left') doorLeft = obj;
          if (obj.name === 'Theater_Door_Right') doorRight = obj;
        });

        group.add(root);
        root.updateMatrixWorld(true);

        // Snap dynamic marquee & clock to exact Blender anchors
        const mAnc = root.getObjectByName('ANCHOR_MARQUEE');
        if (mAnc) {
          const wp = new THREE.Vector3();
          mAnc.getWorldPosition(wp);
          marqueeMesh.position.copy(wp);
          marqueeMesh.position.x -= 0.04;
          bulbBasePos.copy(marqueeMesh.position);
          bulbPositions.forEach(([ox, oy, oz], i) => {
            bulbDummy.position.set(bulbBasePos.x + ox, bulbBasePos.y + oy, bulbBasePos.z + oz);
            bulbDummy.updateMatrix();
            bulbMesh.setMatrixAt(i, bulbDummy.matrix);
          });
          bulbMesh.instanceMatrix.needsUpdate = true;
        }

        const cAnc = root.getObjectByName('ANCHOR_CLOCK_HAND');
        if (cAnc) {
          const cp = new THREE.Vector3();
          cAnc.getWorldPosition(cp);
          clockGroup.position.copy(cp);
          clockGroup.position.x -= 0.05;
        }

        // Bind WALK_SPLINE_00..10 waypoints
        walkPoints.length = 0;
        for (let i = 0; i <= 10; i++) {
          const e = root.getObjectByName(`WALK_SPLINE_${String(i).padStart(2, '0')}`);
          if (e) {
            const p = new THREE.Vector3();
            e.getWorldPosition(p);
            walkPoints.push(p);
          }
        }

        // Bind LAMP_00..09 progress lanterns + their light (lampLight.js) + Additive Glow Sprites
        lampRecords.length = 0;
        for (let i = 0; i < LAMP_COUNT; i++) {
          const idxStr = String(i).padStart(2, '0');
          const anc = root.getObjectByName(`LAMP_${idxStr}`);
          const core = root.getObjectByName(`Lamp_Core_${idxStr}`);
          let coreMat = null;
          if (core && core.isMesh && core.material) {
            core.material = core.material.clone();
            coreMat = core.material;
          }
          const pos = new THREE.Vector3(-11.8 + i * 2.0, 2.78, i % 2 === 0 ? -1.9 : 1.9);
          if (anc) anc.getWorldPosition(pos);

          const light = createLampSource(0xffcf82, 9.5, 2.0);
          light.position.copy(pos);
          light.visible = false;
          group.add(light);

          const sprite = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: glowTex,
              color: 0xffd28a,
              transparent: true,
              opacity: 0,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          sprite.position.copy(pos);
          sprite.scale.set(1.65, 1.65, 1);
          group.add(sprite);

          lampRecords.push({ proxy: { level: 0 }, coreMat, light, sprite });
        }

        // Some 400 pieces share a few dozen materials: one draw per material
        // (and per shadow) for everything that never moves.
        mergeStatic(root, { deep: true, keep: [arcaneRing, doorLeft, doorRight, ...canalBoats.map((b) => b.obj)] });

        setProgress(latestProgress, { animate: false, empty: latestEmpty });
        loaded = true;
        onModel?.(root);
      },
      undefined,
      (err) => {
        console.warn('Stormwind Viaduct GLB load warning:', err);
      }
    );

    // 2. Load Rigged Jaina Proudmoore + Mini Water Elemental (.glb)
    loader.load(
      './models/jaina_hero.glb',
      (gltf) => {
        jainaRoot = gltf.scene;
        jainaRoot.scale.setScalar(1.08);
        jainaRoot.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            if (o.material) {
              o.material.envMapIntensity = 0.35;
              // Prevent Jaina's frost crystal & Water Elemental from triggering blinding white bloom glare!
              if (o.material.emissiveIntensity > 0.75) {
                o.material.emissiveIntensity = 0.72;
              }
            }
          }
        });
        group.add(jainaRoot);
        onModel?.(jainaRoot);

        mixer = new THREE.AnimationMixer(jainaRoot);
        for (const clip of gltf.animations) {
          actions.set(clip.name, mixer.clipAction(clip));
        }
        syncJaina(latestSel, latestDay, { animate: false });
      },
      undefined,
      (err) => {
        console.warn('Jaina Hero GLB load warning:', err);
      }
    );
  }

  function setActive(isStormwind) {
    active = Boolean(isStormwind);
    group.visible = active;
    if (active) {
      loadAssets();
      lampRecords.forEach(applyLampVisual);
    } else {
      lampRecords.forEach((r) => {
        if (r.light) r.light.visible = false;
      });
    }
  }

  function updateMarquee(sel, { animate = true } = {}) {
    latestSel = sel;
    drawMarquee(sel);
    const p = sel ? Math.max(0, Math.min(1, sel.progress)) : 0;
    const targetRot = -p * Math.PI * 2;
    if (!animate || isReducedMotion()) {
      handPivot.rotation.z = targetRot;
    } else {
      gsap.to(handPivot.rotation, { z: targetRot, duration: 0.72, ease: 'power2.out' });
    }
  }

  function setDoorsOpen(open) {
    if (!doorLeft || !doorRight) return;
    const dur = isReducedMotion() ? 0 : 0.75;
    gsap.to(doorLeft.position, { z: open ? -1.35 : -0.68, duration: dur, ease: 'power2.out' });
    gsap.to(doorRight.position, { z: open ? 1.35 : 0.68, duration: dur, ease: 'power2.out' });
  }

  function setBrightness(v) {
    envBrightness = Math.max(0.25, Math.min(2.2, Number(v) || 1.0));
    lampRecords.forEach(applyLampVisual);
  }

  function setWarmth(k) {
    envWarmth = Number(k) || 2950;
    lampRecords.forEach(applyLampVisual);
  }

  function setBulbSpeed(speed) {
    const s = Math.max(0, Number(speed) || 0);
    if (isReducedMotion() || s <= 0.01) {
      chaseTl.pause();
    } else {
      if (chaseTl.paused()) chaseTl.play();
      chaseTl.timeScale(s);
    }
  }

  function runLightsTest() {
    if (lampRecords.length === 0) return;
    const tl = gsap.timeline({
      onComplete: () => setProgress(latestProgress, { animate: true, empty: latestEmpty }),
    });
    lampRecords.forEach((rec, i) => {
      tl.to(rec.proxy, { level: 0, duration: 0.14, onUpdate: () => applyLampVisual(rec) }, 0)
        .to(rec.proxy, { level: 1.25, duration: 0.18, onUpdate: () => applyLampVisual(rec) }, 0.2 + i * 0.08)
        .to(rec.proxy, { level: 0, duration: 0.2, onUpdate: () => applyLampVisual(rec) }, 1.25 + (LAMP_COUNT - 1 - i) * 0.06);
    });
  }

  function tick(dt, elapsed) {
    if (!active) return;
    if (mixer && !isReducedMotion()) mixer.update(dt);
    if (arcaneRing) arcaneRing.rotation.z = elapsed * 0.45;
    for (const b of canalBoats) {
      b.obj.position.y = b.baseY + Math.sin(elapsed * 1.4 + b.idx * 2.1) * 0.06;
    }
  }

  return {
    group,
    setActive,
    setProgress,
    setBrightness,
    setWarmth,
    setBulbSpeed,
    runLightsTest,
    updateMarquee,
    syncJaina,
    setDoorsOpen,
    getHeroPosition: () => jainaPos,
    /** The lanterns' light, for lampLight.js. */
    getLampSources: () => lampRecords.map((r) => r.light),
    tick,
  };
}
