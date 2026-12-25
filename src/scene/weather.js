import * as THREE from 'three';
import gsap from 'gsap';
import { getTheme } from './themes.js';
import { setHaze } from './haze.js';

const isReducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const isMobile = () => window.innerWidth <= 760;

const MOON_RADIUS = 1.48;

function createSoftDotTexture() {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(248, 244, 255, 1.0)');
  g.addColorStop(0.5, 'rgba(230, 224, 248, 0.55)');
  g.addColorStop(1.0, 'rgba(230, 224, 248, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createWeather(scene, town) {
  const group = new THREE.Group();
  group.name = 'PearlescentSkyAndWeather';
  scene.add(group);

  // Nocturnal Pearlescent & Architectural Soft-Shadow Lighting Rig
  const ambientLight = new THREE.AmbientLight(0x465270, 0.62);
  const hemiLight = new THREE.HemisphereLight(0xb2c8e8, 0x1e2030, 0.72);
  const moonLight = new THREE.DirectionalLight(0xf6f8ff, 1.05);
  moonLight.position.set(-14, 22, 14);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(1024, 1024);
  moonLight.shadow.camera.near = 2;
  moonLight.shadow.camera.far = 65;
  moonLight.shadow.camera.left = -24;
  moonLight.shadow.camera.right = 20;
  moonLight.shadow.camera.top = 18;
  moonLight.shadow.camera.bottom = -18;
  moonLight.shadow.bias = -0.0006;
  moonLight.shadow.normalBias = 0.03;
  // Subtle cool-rose fill from opposite side so beveled architectural edges stay razor clear
  const fillLight = new THREE.DirectionalLight(0xe8d0de, 0.42);
  fillLight.position.set(14, 8, 14);
  scene.add(ambientLight, hemiLight, moonLight, fillLight);

  // Custom GLSL Iridescent Nocturnal Sky Dome (with gentle opalescent aurora band)
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(0x080c17) },
    uMidColor: { value: new THREE.Color(0x13192b) },
    uHorizonColor: { value: new THREE.Color(0x23243b) },
    uAuraColorA: { value: new THREE.Color(0x476b74) },
    uAuraColorB: { value: new THREE.Color(0x694664) },
    uTime: { value: 0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uAuraColorA;
      uniform vec3 uAuraColorB;
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        col = mix(col, uTopColor, smoothstep(0.24, 0.85, h));

        // Subtle opalescent pearl atmospheric shimmer across mid-sky
        float wave = sin(dir.x * 4.5 + uTime * 0.14) * cos(dir.z * 3.0 - uTime * 0.09);
        float band = smoothstep(0.06, 0.26, h) * (1.0 - smoothstep(0.26, 0.62, h));
        vec3 aura = mix(uAuraColorA, uAuraColorB, 0.5 + 0.5 * wave);
        col += aura * band * 0.24;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(98, 28, 18), skyMat);
  group.add(skyDome);

  // Mother-of-Pearl Moon + Opalescent Halo, drawn as one shape: a disc with a
  // soft, antialiased limb and a glow that starts at that limb, so there is no
  // ring where a disc mesh met a halo sprite.
  const moonGroup = new THREE.Group();
  const moonColor = new THREE.Color(0xfbf7ff);
  const moonMat = new THREE.ShaderMaterial({
    uniforms: {
      uMoon: { value: moonColor },
      uAuraA: skyUniforms.uAuraColorA,
      uAuraB: skyUniforms.uAuraColorB,
    },
    transparent: true,
    depthWrite: false,
    fog: false,
    // Premultiplied: the disc covers the stars behind it, the glow adds light.
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `
      varying vec2 vP;
      void main() {
        vP = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uMoon;
      uniform vec3 uAuraA;
      uniform vec3 uAuraB;
      varying vec2 vP;
      const float R = ${MOON_RADIUS.toFixed(2)};
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        float r = length(vP);
        float aa = fwidth(r) * 1.25;
        float disc = 1.0 - smoothstep(R - aa, R + aa, r);
        // A sphere, not a sticker: darker toward the limb, faint maria.
        float mu = sqrt(max(0.0, 1.0 - r * r / (R * R)));
        vec2 q = vP / R;
        float maria = noise(q * 2.3 + 4.0) * 0.65 + noise(q * 5.1 - 2.0) * 0.35;
        vec3 face = uMoon * (1.05 + 0.3 * mu) * (1.0 - 0.08 * smoothstep(0.45, 0.8, maria));
        // Glow from the limb outward, warm-white into the theme's aura colours.
        float x = max(r - R, 0.0) / R;
        // The aura colours are dim sky colours: keep their hue, at the moon's brightness.
        const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);
        vec3 aura = mix(uAuraA, uAuraB, smoothstep(0.4, 1.8, x));
        aura *= dot(uMoon, LUM) / max(dot(aura, LUM), 1e-3);
        vec3 tint = mix(uMoon, aura, 0.3 * smoothstep(0.2, 1.6, x));
        float glow = (0.3 * exp(-x * 2.6) + 0.2 * exp(-x * 0.75)) * (1.0 - smoothstep(1.1, 2.5, x));
        gl_FragColor = vec4(face * disc + tint * glow * (1.0 - disc), disc);
      }
    `,
  });
  const moonGlowSize = MOON_RADIUS * 7.1;
  moonGroup.add(new THREE.Mesh(new THREE.PlaneGeometry(moonGlowSize, moonGlowSize), moonMat));
  group.add(moonGroup);

  // Tinted Pearlescent Starfield
  const starCount = isMobile() ? 220 : 420;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starTints = [
    new THREE.Color(0xf8f4ff),
    new THREE.Color(0xf5e2bc),
    new THREE.Color(0xc8f0ec),
    new THREE.Color(0xf0cbe0),
  ];
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44;
    const r = 76 + Math.random() * 10;
    starPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    starPositions[i * 3 + 1] = Math.cos(phi) * r + 4;
    starPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    const c = starTints[i % starTints.length];
    starColors[i * 3] = c.r;
    starColors[i * 3 + 1] = c.g;
    starColors[i * 3 + 2] = c.b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const softDotTex = createSoftDotTexture();
  const starMat = new THREE.PointsMaterial({
    size: 0.44,
    map: softDotTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    fog: false,
  });
  group.add(new THREE.Points(starGeo, starMat));

  // Weather Systems (Rain, Snow, Iridescent Petals/Leaves)
  const mobileScale = isMobile() ? 0.5 : 1.0;

  const RAIN_MAX = Math.round(420 * mobileScale);
  const rainMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.018, 0.55, 0.018),
    new THREE.MeshBasicMaterial({ color: 0xcbe4eb, transparent: true, opacity: 0.45, depthWrite: false }),
    RAIN_MAX
  );
  rainMesh.visible = false;
  rainMesh.frustumCulled = false;
  group.add(rainMesh);
  const rainData = Array.from({ length: RAIN_MAX }, () => ({
    x: (Math.random() - 0.5) * 42,
    y: Math.random() * 17,
    z: -6 + Math.random() * 20,
    speed: 13 + Math.random() * 7,
  }));

  const SNOW_MAX = Math.round(360 * mobileScale);
  const snowPositions = new Float32Array(SNOW_MAX * 3);
  const snowData = Array.from({ length: SNOW_MAX }, (_, i) => {
    const x = (Math.random() - 0.5) * 42;
    const y = Math.random() * 16;
    const z = -6 + Math.random() * 20;
    snowPositions[i * 3] = x;
    snowPositions[i * 3 + 1] = y;
    snowPositions[i * 3 + 2] = z;
    return { baseX: x, y, z, speed: 1.0 + Math.random() * 1.25, phase: Math.random() * Math.PI * 2, sway: 0.45 + Math.random() * 0.75 };
  });
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({ size: 0.24, map: softDotTex, color: 0xf4f0fb, transparent: true, opacity: 0.82, depthWrite: false })
  );
  snowPoints.visible = false;
  snowPoints.frustumCulled = false;
  group.add(snowPoints);

  // Drifting petals and leaves: point sprites cut to a petal by a distance
  // function, every one moved, spun and tumbled in the vertex shader (after
  // xhonibora.com's sparks), so the CPU only advances two numbers a frame.
  const LEAF_MAX = Math.round(140 * mobileScale);
  const leafSeed = new Float32Array(LEAF_MAX * 4);
  const leafMotion = new Float32Array(LEAF_MAX * 4);
  for (let i = 0; i < LEAF_MAX; i++) {
    leafSeed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    leafMotion.set(
      [0.75 + Math.random() * 0.85, 0.85 + Math.random() * 1.1, 1.5 + Math.random() * 2.5, Math.random() * Math.PI * 2],
      i * 4
    );
  }
  const leafGeo = new THREE.BufferGeometry();
  // Positions are worked out in the shader; this only gives the draw its count.
  leafGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LEAF_MAX * 3), 3));
  leafGeo.setAttribute('aSeed', new THREE.BufferAttribute(leafSeed, 4));
  leafGeo.setAttribute('aMotion', new THREE.BufferAttribute(leafMotion, 4));
  const leafUniforms = {
    uTime: { value: 0 },
    uFall: { value: 0 },
    uScale: { value: 400 },
    uSize: { value: 0.21 },
    uColors: { value: [0xead4a4, 0xe3b9cc, 0xa8dfd9, 0xc9bff0].map((c) => new THREE.Color(c)) },
  };
  const leafMat = new THREE.ShaderMaterial({
    uniforms: leafUniforms,
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexShader: `
      uniform float uTime;
      uniform float uFall;
      uniform float uScale;
      uniform float uSize;
      uniform vec3 uColors[4];
      attribute vec4 aSeed;   // start offset, x, z, colour
      attribute vec4 aMotion; // fall speed, drift speed, spin, phase
      varying vec3 vColor;
      varying float vAngle;
      varying float vFlip;
      float hash(float n) { return fract(sin(n) * 43758.5453); }
      void main() {
        float id = float(gl_VertexID);
        // Each petal falls from its own height to the street, then starts again
        // somewhere new: the cycle number picks the new place.
        float top = 11.0 + hash(id * 1.31) * 4.0;
        float span = top - 0.1;
        float t = uFall * aMotion.x / span + aSeed.x;
        float cycle = floor(t);
        float f = t - cycle;
        float x0 = -21.0 + hash(cycle * 7.13 + id * 1.7 + aSeed.y * 13.0) * 34.0;
        float z = -4.0 + hash(cycle * 3.71 + id * 2.9 + aSeed.z * 17.0) * 17.0;
        float x = x0 + f * span * aMotion.y / aMotion.x + sin(uTime * 1.8 + aMotion.w) * 0.44;
        x = mod(x + 21.0, 43.0) - 21.0;
        vec4 mv = modelViewMatrix * vec4(x, top - f * span, z, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * uScale * projectionMatrix[1][1] / max(-mv.z, 0.1);
        vColor = uColors[int(aSeed.w * 3.999)];
        vAngle = aMotion.w + uTime * aMotion.z;
        vFlip = cos(aMotion.w * 1.3 + uTime * aMotion.z * 0.75);
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAngle;
      varying float vFlip;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        p.y = -p.y;
        float c = cos(vAngle), s = sin(vAngle);
        vec2 q = mat2(c, -s, s, c) * p;
        // Tumbling: seen edge-on the petal thins to a sliver.
        float flip = max(abs(vFlip), 0.18);
        q.x /= flip;
        // An oval, narrow at the base, with a notch at the tip.
        float w = mix(0.3, 0.52, smoothstep(-0.85, 0.35, q.y));
        float d = length(vec2(q.x / w, q.y / 0.86)) - 1.0;
        float notch = length((q - vec2(0.0, 0.98)) * vec2(1.0, 0.8)) - 0.2;
        d = max(d, -notch * 2.4);
        float aa = fwidth(d) * 1.2;
        float a = 1.0 - smoothstep(-aa, aa, d);
        if (a < 0.01) discard;
        // Paler at the tip, deeper at the base, brighter while it faces you.
        float shade = mix(0.8, 1.05, smoothstep(-0.8, 0.7, q.y)) * (0.74 + 0.26 * flip);
        gl_FragColor = vec4(vColor * shade, a * 0.88);
      }
    `,
  });
  const leafPoints = new THREE.Points(leafGeo, leafMat);
  leafPoints.visible = false;
  leafPoints.frustumCulled = false;
  const drawSize = new THREE.Vector2();
  leafPoints.onBeforeRender = (renderer) => {
    leafUniforms.uScale.value = renderer.getDrawingBufferSize(drawSize).y * 0.5;
  };
  group.add(leafPoints);

  const skyState = { t: 0.45 };
  const fogState = { density: 0.019 };
  const weatherState = { type: 'clear', intensity: 0.55, wetness: 0 };

  // Dusk Opal -> Midnight Pearl -> Dawn Nacre
  const cDuskTop = new THREE.Color(0x1b1834);
  const cDuskMid = new THREE.Color(0x302644);
  const cDuskHor = new THREE.Color(0x5b3f52);

  const cMidTop = new THREE.Color(0x080c17);
  const cMidMid = new THREE.Color(0x101627);
  const cMidHor = new THREE.Color(0x1f2238);

  const cDawnTop = new THREE.Color(0x162436);
  const cDawnMid = new THREE.Color(0x243848);
  const cDawnHor = new THREE.Color(0x475563);

  const tmpTop = new THREE.Color();
  const tmpMid = new THREE.Color();
  const tmpHor = new THREE.Color();

  function applyTimeOfNight() {
    const t = Math.max(0, Math.min(1, skyState.t));
    if (t <= 0.5) {
      const k = t * 2;
      tmpTop.lerpColors(cDuskTop, cMidTop, k);
      tmpMid.lerpColors(cDuskMid, cMidMid, k);
      tmpHor.lerpColors(cDuskHor, cMidHor, k);
    } else {
      const k = (t - 0.5) * 2;
      tmpTop.lerpColors(cMidTop, cDawnTop, k);
      tmpMid.lerpColors(cMidMid, cDawnMid, k);
      tmpHor.lerpColors(cMidHor, cDawnHor, k);
    }

    skyUniforms.uTopColor.value.copy(tmpTop);
    skyUniforms.uMidColor.value.copy(tmpMid);
    skyUniforms.uHorizonColor.value.copy(tmpHor);
    scene.background.copy(tmpMid);
    if (scene.fog) scene.fog.color.copy(tmpHor).lerp(tmpMid, 0.55);

    const arcAngle = Math.PI * (0.2 + t * 0.6);
    const mx = -Math.cos(arcAngle) * 18 - 1.2;
    const my = 9.6 + Math.sin(arcAngle) * 6.2;
    const mz = -34;
    moonGroup.position.set(mx, my, mz);
    moonGroup.lookAt(0, 3, 10);
    // Keep soft shadow key light consistently front-left elevated so architectural facades cast clean, soft relief shadows
    moonLight.position.set(-12 + (t - 0.5) * 14, 20 + Math.sin(arcAngle) * 4, 15);

    const midnightFactor = 1 - Math.abs(t - 0.5) * 2;
    starMat.opacity = 0.25 + midnightFactor * 0.7;
    const twilight = 1 - midnightFactor;
    ambientLight.intensity = 0.48 + twilight * 0.38;
    hemiLight.intensity = 0.55 + twilight * 0.42;
    moonLight.intensity = 0.72 + midnightFactor * 0.3;
  }

  function setTimeOfNight(value, animate = true) {
    const v = Math.max(0, Math.min(1, Number(value) || 0));
    gsap.to(skyState, {
      t: v,
      duration: animate && !isReducedMotion() ? 0.55 : 0,
      ease: 'power2.out',
      onUpdate: applyTimeOfNight,
      onComplete: skyChanged,
    });
  }

  // ---- the sky as reflections see it (environment.js) ----------------------------
  let skyListener = null;
  function skyChanged() {
    skyListener?.();
  }
  const moonDir = new THREE.Vector3();
  /** The haze takes the sky's colours in the direction you look (haze.js). */
  function updateHaze() {
    moonGroup.getWorldPosition(moonDir).normalize();
    setHaze({
      horizon: skyUniforms.uHorizonColor.value,
      mid: skyUniforms.uMidColor.value,
      top: skyUniforms.uTopColor.value,
      moon: moonColor,
      moonDir,
    });
  }
  function getSkyLook() {
    moonGroup.getWorldPosition(moonDir).normalize();
    return {
      sky: {
        top: skyUniforms.uTopColor.value,
        mid: skyUniforms.uMidColor.value,
        horizon: skyUniforms.uHorizonColor.value,
        auraA: skyUniforms.uAuraColorA.value,
        auraB: skyUniforms.uAuraColorB.value,
        moon: moonColor,
      },
      moonDir,
    };
  }

  function setFog(value, animate = true) {
    const v = Math.max(0, Math.min(1, Number(value) || 0));
    gsap.to(fogState, {
      density: 0.004 + v * 0.038,
      duration: animate && !isReducedMotion() ? 0.45 : 0,
      ease: 'power2.out',
      onUpdate: () => {
        if (scene.fog) scene.fog.density = fogState.density;
      },
    });
  }

  function setWeather(type, intensity, animate = true) {
    weatherState.type = type || 'clear';
    const targetInt = Math.max(0.1, Math.min(1, Number(intensity) || 0.55));
    const targetWet = weatherState.type === 'rain' ? 0.45 + targetInt * 0.55 : 0;

    rainMesh.visible = weatherState.type === 'rain';
    snowPoints.visible = weatherState.type === 'snow';
    leafPoints.visible = weatherState.type === 'leaves';

    gsap.to(weatherState, {
      intensity: targetInt,
      wetness: targetWet,
      duration: animate && !isReducedMotion() ? 0.55 : 0,
      ease: 'power2.out',
      onUpdate: () => {
        town.setWetRoad(weatherState.wetness);
        rainMesh.count = Math.max(12, Math.round(RAIN_MAX * weatherState.intensity));
        leafGeo.setDrawRange(0, Math.max(8, Math.round(LEAF_MAX * weatherState.intensity)));
        snowGeo.setDrawRange(0, Math.max(16, Math.round(SNOW_MAX * weatherState.intensity)));
      },
    });
  }

  applyTimeOfNight();

  const dummy = new THREE.Object3D();
  let clockAcc = 0;

  function tick(dt) {
    clockAcc += dt;
    if (!isReducedMotion()) {
      skyUniforms.uTime.value = clockAcc;
    }
    const speedScale = 0.6 + weatherState.intensity * 0.9;
    const activeMotion = !isReducedMotion();

    if (rainMesh.visible) {
      const count = rainMesh.count;
      for (let i = 0; i < count; i++) {
        const p = rainData[i];
        if (activeMotion) {
          p.y -= p.speed * speedScale * dt;
          p.x -= 1.35 * speedScale * dt;
          if (p.y < 0) {
            p.y = 15 + Math.random() * 3;
            p.x = (Math.random() - 0.5) * 42;
          }
        }
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, 0, -0.11);
        dummy.scale.set(1, 0.75 + weatherState.intensity * 0.5, 1);
        dummy.updateMatrix();
        rainMesh.setMatrixAt(i, dummy.matrix);
      }
      rainMesh.instanceMatrix.needsUpdate = true;
    }

    if (snowPoints.visible) {
      const count = Math.max(16, Math.round(SNOW_MAX * weatherState.intensity));
      for (let i = 0; i < count; i++) {
        const p = snowData[i];
        if (activeMotion) {
          p.y -= p.speed * speedScale * dt;
          if (p.y < 0.05) {
            p.y = 15 + Math.random() * 2;
            p.baseX = (Math.random() - 0.5) * 42;
          }
        }
        snowPositions[i * 3] = p.baseX + Math.sin(clockAcc * 1.1 + p.phase) * p.sway;
        snowPositions[i * 3 + 1] = p.y;
        snowPositions[i * 3 + 2] = p.z;
      }
      snowGeo.attributes.position.needsUpdate = true;
    }

    if (leafPoints.visible && activeMotion) {
      leafUniforms.uTime.value = clockAcc;
      leafUniforms.uFall.value += speedScale * dt;
    }
    updateHaze();
  }

  function setTheme(themeId, animate = true) {
    const theme = getTheme(themeId);
    const s = theme.sky;
    cDuskTop.setHex(s.dusk[0]);
    cDuskMid.setHex(s.dusk[1]);
    cDuskHor.setHex(s.dusk[2]);
    cMidTop.setHex(s.mid[0]);
    cMidMid.setHex(s.mid[1]);
    cMidHor.setHex(s.mid[2]);
    cDawnTop.setHex(s.dawn[0]);
    cDawnMid.setHex(s.dawn[1]);
    cDawnHor.setHex(s.dawn[2]);

    const aA = new THREE.Color(s.auraA);
    const aB = new THREE.Color(s.auraB);
    const mc = new THREE.Color(s.moonColor);
    const dur = animate && !isReducedMotion() ? 0.55 : 0;

    if (dur === 0) {
      skyUniforms.uAuraColorA.value.copy(aA);
      skyUniforms.uAuraColorB.value.copy(aB);
      moonColor.copy(mc);
      moonGroup.scale.setScalar(s.moonScale);
      applyTimeOfNight();
      skyChanged();
    } else {
      gsap.to(skyUniforms.uAuraColorA.value, { r: aA.r, g: aA.g, b: aA.b, duration: dur });
      gsap.to(skyUniforms.uAuraColorB.value, { r: aB.r, g: aB.g, b: aB.b, duration: dur });
      gsap.to(moonColor, { r: mc.r, g: mc.g, b: mc.b, duration: dur, onComplete: skyChanged });
      gsap.to(moonGroup.scale, { x: s.moonScale, y: s.moonScale, z: s.moonScale, duration: dur, ease: 'power2.out' });
      applyTimeOfNight();
    }

    // Update drifting leaf / petal / festive-confetti particle colors
    leafUniforms.uColors.value.forEach((c, i) => c.setHex(theme.leaves[i % theme.leaves.length]));
  }

  return {
    group,
    setTimeOfNight,
    setFog,
    setWeather,
    setTheme,
    tick,
    getSkyLook,
    /** fn() runs when the sky has settled on new colours. */
    onSkyChange: (fn) => (skyListener = fn),
  };
}
