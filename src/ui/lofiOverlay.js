import gsap from 'gsap';
import { THEME_IDS } from '../scene/themes.js';
import { clock } from './format.js';

const REDUCED_MOTION = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const ROOM_FX = {
  pearlescent: {
    aura: 'rgba(234, 212, 164, 0.36)',
    auraSecondary: 'rgba(168, 223, 217, 0.28)',
    particles: ['#f6f2fc', '#ead4a4', '#a8dfd9', '#e3b9cc'],
    kind: 'mote',
    toastAccent: '#ead4a4',
  },
  christmas: {
    aura: 'rgba(255, 200, 118, 0.42)',
    auraSecondary: 'rgba(218, 92, 92, 0.22)',
    particles: ['#ffe3a8', '#f2ca74', '#fff5de', '#ff9d7a'],
    kind: 'ember',
    toastAccent: '#f2ca74',
  },
  halloween: {
    aura: 'rgba(244, 152, 66, 0.38)',
    auraSecondary: 'rgba(164, 108, 255, 0.30)',
    particles: ['#ffb357', '#b88aff', '#7cf0c2', '#ffd996'],
    kind: 'wisp',
    toastAccent: '#ffb357',
  },
  sakura: {
    aura: 'rgba(255, 198, 218, 0.38)',
    auraSecondary: 'rgba(255, 226, 178, 0.26)',
    particles: ['#ffd1e3', '#ffb6d0', '#fff0f6', '#ffe3b5'],
    kind: 'petal',
    toastAccent: '#ffc2d8',
  },
  fontaine: {
    aura: 'rgba(104, 208, 248, 0.36)',
    auraSecondary: 'rgba(240, 204, 122, 0.26)',
    particles: ['#7ce2ff', '#d6f4ff', '#f0cc7a', '#ff7a8a'],
    kind: 'droplet',
    toastAccent: '#86e2ff',
  },
  stardew: {
    aura: 'rgba(255, 212, 134, 0.40)',
    auraSecondary: 'rgba(148, 226, 128, 0.24)',
    particles: ['#ffe596', '#b8f294', '#fff7d6', '#ffd27a'],
    kind: 'firefly',
    toastAccent: '#ffe08a',
  },
  stormwind: {
    aura: 'rgba(116, 224, 255, 0.40)',
    auraSecondary: 'rgba(232, 192, 90, 0.26)',
    particles: ['#7ae4ff', '#d8f6ff', '#e8c05a', '#9fd4ff'],
    kind: 'arcane',
    toastAccent: '#7ce4ff',
  },
};

const PRELOADED = new Map();

function prefer4kAssets() {
  const effectiveW = (window.screen?.width || window.innerWidth || 1920) * (window.devicePixelRatio || 1);
  return effectiveW > 1920;
}

function lofiAssetUrl(id, hiRes = prefer4kAssets()) {
  return hiRes ? `./lofi/4k/${id}.webp` : `./lofi/${id}.webp`;
}

function lofiAssetSrcset(id) {
  return `./lofi/${id}.webp 1920w, ./lofi/4k/${id}.webp 3840w`;
}

/** Fetch one room's picture ahead of its click, in the size the page will show. */
function preloadLofiRoom(id) {
  if (PRELOADED.has(id) || !THEME_IDS.includes(id)) return;
  const img = new Image();
  img.decoding = 'async';
  img.sizes = '100vw';
  img.srcset = lofiAssetSrcset(id);
  img.src = lofiAssetUrl(id);
  PRELOADED.set(id, img);
}

export function createLofiOverlay() {
  const stageEl = document.getElementById('lofi-stage');
  if (!stageEl) {
    return {
      setState() {},
      setPanelCollapsed() {},
      react() {},
    };
  }

  const wrapEl = stageEl.querySelector('.lofi-room-wrap');
  const imgEl = stageEl.querySelector('.lofi-room-img');
  const auraEl = stageEl.querySelector('.lofi-progress-aura');
  const sleepVeilEl = stageEl.querySelector('.lofi-sleep-veil');
  const toastEl = stageEl.querySelector('.lofi-toast');
  const fxCanvas = stageEl.querySelector('.lofi-fx-canvas');
  const ctx = fxCanvas ? fxCanvas.getContext('2d') : null;

  let visible = false;
  let activeTheme = 'pearlescent';
  let currentProgress = 0;
  let isEmptyDay = false;
  let rafId = null;
  let lastTs = 0;
  let toastTween = null;

  // Parallax state (smoothed in animation loop or via gsap)
  const parallax = { targetX: 0, targetY: 0, x: 0, y: 0 };

  // Ambient + burst particles
  const ambient = [];
  const bursts = [];

  function spawnAmbientParticle(w, h, randomY = false) {
    const fx = ROOM_FX[activeTheme] || ROOM_FX.pearlescent;
    const color = fx.particles[Math.floor(Math.random() * fx.particles.length)];
    // Bias ambient particles mostly across lower desk, companion, and cozy room margins
    const x = Math.random() * w;
    const y = randomY ? h * (0.28 + Math.random() * 0.72) : h * (0.82 + Math.random() * 0.22);
    return {
      x,
      y,
      vx: (Math.random() - 0.5) * 14,
      vy: -(9 + Math.random() * 18),
      r: 1.5 + Math.random() * 2.8,
      alpha: 0.2 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.4,
      color,
    };
  }

  function resizeFxCanvas() {
    if (!fxCanvas) return;
    const rect = stageEl.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (fxCanvas.width !== Math.round(w * dpr) || fxCanvas.height !== Math.round(h * dpr)) {
      fxCanvas.width = Math.round(w * dpr);
      fxCanvas.height = Math.round(h * dpr);
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (ambient.length === 0) {
      for (let i = 0; i < 26; i++) {
        ambient.push(spawnAmbientParticle(w, h, true));
      }
    }
  }

  function recolorAmbient() {
    const fx = ROOM_FX[activeTheme] || ROOM_FX.pearlescent;
    for (const p of ambient) {
      p.color = fx.particles[Math.floor(Math.random() * fx.particles.length)];
    }
  }

  function spawnSparkleBurst(count = 20) {
    if (!fxCanvas || REDUCED_MOTION()) return;
    const rect = stageEl.getBoundingClientRect();
    const cx = rect.width * 0.36;
    const cy = rect.height * 0.66;
    const fx = ROOM_FX[activeTheme] || ROOM_FX.pearlescent;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const spd = 48 + Math.random() * 115;
      bursts.push({
        x: cx + (Math.random() - 0.5) * 40,
        y: cy + (Math.random() - 0.5) * 26,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 30,
        r: 2.2 + Math.random() * 3.0,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.45,
        color: fx.particles[i % fx.particles.length],
      });
    }
  }

  function drawParticle(c, p, kind, t) {
    if (kind === 'petal') {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.phase + t * p.spin);
      c.beginPath();
      c.ellipse(0, 0, p.r * 1.9, p.r * 0.95, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
      return;
    }
    if (kind === 'arcane' || kind === 'droplet') {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(Math.PI / 4);
      const s = p.r * 1.45;
      c.fillRect(-s * 0.5, -s * 0.5, s, s);
      c.restore();
      return;
    }
    c.beginPath();
    c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    c.fill();
  }

  function tick(ts) {
    if (!visible || document.hidden) {
      rafId = null;
      return;
    }
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    const t = ts * 0.001;

    // Smooth 2.5D parallax
    if (!REDUCED_MOTION() && wrapEl) {
      parallax.x += (parallax.targetX - parallax.x) * Math.min(1, dt * 6);
      parallax.y += (parallax.targetY - parallax.y) * Math.min(1, dt * 6);
      wrapEl.style.transform = `translate3d(${parallax.x.toFixed(2)}px, ${parallax.y.toFixed(2)}px, 0)`;
    }

    if (ctx && fxCanvas && !REDUCED_MOTION()) {
      const rect = stageEl.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      const fx = ROOM_FX[activeTheme] || ROOM_FX.pearlescent;
      const intensityBoost = isEmptyDay ? 0.35 : 0.65 + currentProgress * 0.55;

      // Ambient floating particles
      for (let i = 0; i < ambient.length; i++) {
        const p = ambient[i];
        p.x += (p.vx + Math.sin(t * 1.1 + p.phase) * 9) * dt;
        p.y += (fx.kind === 'petal' ? Math.abs(p.vy) * 0.65 : p.vy) * dt;

        if (fx.kind === 'petal') {
          if (p.y > h + 16 || p.x < -20 || p.x > w + 20) {
            ambient[i] = spawnAmbientParticle(w, h, false);
            ambient[i].y = -10;
          }
        } else if (p.y < h * 0.14 || p.x < -20 || p.x > w + 20) {
          ambient[i] = spawnAmbientParticle(w, h, false);
        }

        const pulse = 0.62 + 0.38 * Math.sin(t * 2.4 + p.phase);
        ctx.globalAlpha = Math.min(0.85, p.alpha * pulse * intensityBoost);
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        drawParticle(ctx, p, fx.kind, t);
      }

      // Deduction / Bravo burst particles
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          bursts.splice(i, 1);
          continue;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= 0.96;
        b.vy = b.vy * 0.96 + 24 * dt;
        const frac = 1 - b.life / b.maxLife;
        ctx.globalAlpha = frac * 0.92;
        ctx.fillStyle = b.color;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 12;
        drawParticle(ctx, b, fx.kind, t);
      }

      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }

    rafId = requestAnimationFrame(tick);
  }

  function ensureLoop() {
    if (!visible || document.hidden) return;
    if (!rafId) {
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    }
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function applyAura() {
    if (!auraEl) return;
    const fx = ROOM_FX[activeTheme] || ROOM_FX.pearlescent;
    auraEl.style.setProperty('--lofi-aura-primary', fx.aura);
    auraEl.style.setProperty('--lofi-aura-secondary', fx.auraSecondary);
    // Brightens smoothly from 0.28 at 0% to 0.95 at 100%, dims to 0.14 when empty
    const opacity = isEmptyDay ? 0.14 : 0.28 + currentProgress * 0.67;
    auraEl.style.opacity = opacity.toFixed(3);
    if (sleepVeilEl) {
      sleepVeilEl.classList.toggle('is-sleeping', isEmptyDay);
    }
  }

  // Pointer parallax on window (stage has pointer-events: none)
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!visible || REDUCED_MOTION()) return;
      const rect = stageEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
      parallax.targetX = -nx * 10;
      parallax.targetY = -ny * 6.5;
    },
    { passive: true }
  );

  window.addEventListener('resize', () => {
    if (visible) resizeFxCanvas();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
    else ensureLoop();
  });

  // A room's picture is fetched when its button is pointed at, touched or
  // focused, so the switch still feels instant and unseen rooms cost nothing.
  for (const btn of document.querySelectorAll('[data-theme-pick]')) {
    const fetchRoom = () => preloadLofiRoom(btn.dataset.themePick);
    btn.addEventListener('pointerenter', fetchRoom, { passive: true });
    btn.addEventListener('pointerdown', fetchRoom, { passive: true });
    btn.addEventListener('focus', fetchRoom);
  }

  function setState({ visible: nextVisible, themeId, progress, empty }) {
    const themeChanged = themeId && themeId !== activeTheme;
    if (themeId && ROOM_FX[themeId]) {
      activeTheme = themeId;
    }
    if (typeof progress === 'number') {
      currentProgress = Math.max(0, Math.min(1, progress));
    }
    if (typeof empty === 'boolean') {
      isEmptyDay = empty;
    }

    if (imgEl && (themeChanged || !imgEl.getAttribute('src'))) {
      imgEl.sizes = '100vw';
      imgEl.srcset = lofiAssetSrcset(activeTheme);
      imgEl.src = lofiAssetUrl(activeTheme);
      recolorAmbient();
    }

    applyAura();

    if (typeof nextVisible === 'boolean' && nextVisible !== visible) {
      visible = nextVisible;
      stageEl.hidden = !visible;
      document.documentElement.dataset.viewMode = visible ? 'lofi' : 'town';
      if (visible) {
        resizeFxCanvas();
        if (REDUCED_MOTION() && wrapEl) {
          wrapEl.style.transform = 'none';
        }
        ensureLoop();
      } else {
        stopLoop();
      }
    } else if (visible) {
      resizeFxCanvas();
      ensureLoop();
    }
  }

  function setPanelCollapsed(collapsed) {
    stageEl.classList.toggle('is-panel-collapsed', Boolean(collapsed));
    if (visible) {
      setTimeout(resizeFxCanvas, 360);
    }
  }

  function react(lastAction, sel) {
    if (!visible || !toastEl || !lastAction) return;

    let label = null;
    let isBravo = false;

    if (lastAction.type === 'deduct' && sel) {
      if (sel.done) {
        label = 'Bravo!';
        isBravo = true;
      } else if (lastAction.sec > 0) {
        label = `−${clock(lastAction.sec)}`;
      }
    } else if (lastAction.type === 'undo') {
      label = 'Restored section';
    }

    if (!label) return;

    const fx = ROOM_FX[activeTheme] || ROOM_FX.pearlescent;
    toastEl.textContent = label;
    toastEl.classList.toggle('is-bravo', isBravo);
    toastEl.style.setProperty('--toast-accent', fx.toastAccent);

    spawnSparkleBurst(isBravo ? 34 : 18);

    if (toastTween) toastTween.kill();
    if (REDUCED_MOTION()) {
      gsap.set(toastEl, { opacity: 1, y: 0, scale: 1 });
      toastTween = gsap.delayedCall(2.1, () => gsap.set(toastEl, { opacity: 0 }));
      return;
    }

    toastTween = gsap.timeline();
    toastTween
      .fromTo(
        toastEl,
        { opacity: 0, y: 12, scale: 0.86 },
        { opacity: 1, y: -4, scale: 1, duration: 0.32, ease: 'back.out(1.7)' }
      )
      .to(toastEl, { y: -12, duration: isBravo ? 2.1 : 1.5, ease: 'none' })
      .to(toastEl, { opacity: 0, y: -20, duration: 0.38, ease: 'power2.in' });
  }

  return {
    setState,
    setPanelCollapsed,
    react,
  };
}
