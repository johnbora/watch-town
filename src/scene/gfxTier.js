import * as THREE from 'three';

/**
 * Graphics quality, picked per machine (after xhonibora.com's src/lib/gfx-tier.ts).
 *
 * An old laptop with a built-in graphics chip draws the full street at a few
 * frames a second. Each tier keeps the same picture and trims what costs the
 * most per pixel: how many pixels are drawn, edge smoothing, the costly
 * layers of the glossy materials (clearcoat, iridescence, sheen) and the
 * size of the glow buffers.
 *
 * The first guess comes from the graphics chip's name and the machine's core
 * count. After that the renderer watches its own frame times and steps down
 * if frames run long; the result is kept so the next visit starts right.
 *
 * Override for testing: ?gfx=high|mid|low|min in the address, or
 * localStorage['watch-town-gfx'] = 'low'.
 */

const TIERS = {
  high: { dpr: 2, maxMegapixels: 4.2, antialias: true, richMaterials: true, bloomScale: 1 },
  mid: { dpr: 1.5, maxMegapixels: 2.1, antialias: true, richMaterials: true, bloomScale: 0.75 },
  low: { dpr: 1, maxMegapixels: 0.9, antialias: true, richMaterials: false, bloomScale: 0.5 },
  // Only reached by measurement or on software drawing: fewer pixels, scaled
  // up by the browser. A slightly soft picture reads better than an uneven one.
  min: { dpr: 1, maxMegapixels: 0.55, antialias: false, richMaterials: false, bloomScale: 0.5 },
};

const ORDER = ['high', 'mid', 'low', 'min'];
const STORE_KEY = 'watch-town-gfx';

export const isTier = (v) => ORDER.includes(v);

export function settingsFor(tier) {
  return { tier, ...TIERS[tier] };
}

export function lowerTier(tier) {
  const i = ORDER.indexOf(tier);
  return i < ORDER.length - 1 ? ORDER[i + 1] : null;
}

/** The graphics chip's name from a WebGL context. Empty if the browser hides it. */
export function gpuName(gl) {
  try {
    if (!gl) return 'none';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  } catch {
    return '';
  }
}

/** First guess from the hardware, before any frame is drawn. */
export function guessTier(gpu, { cores = navigator.hardwareConcurrency || 4, memory = navigator.deviceMemory ?? 8 } = {}) {
  const g = String(gpu || '').toLowerCase();
  if (g === 'none') return 'low';
  // Software drawing: no graphics chip at all.
  if (/swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic/.test(g)) return 'min';

  let tier = 'high';
  // Older built-in Intel chips (HD 4000 to UHD 630, Iris Plus) and old phone chips.
  if (/intel.*(hd graphics|uhd graphics|iris\(tm\) graphics|iris pro|iris plus|gma)|mali-[t4]|adreno \(tm\) [2-5]\d\d|powervr|videocore/.test(g)) {
    tier = 'low';
  } else if (/intel.*iris.*xe|intel.*arc|radeon.*(vega|graphics)|mali-g|adreno/.test(g)) {
    // Newer built-in chips and phones: good, but not for the full scene.
    tier = 'mid';
  }
  if (cores <= 2 || memory <= 2) tier = 'low';
  else if ((cores <= 4 || memory <= 4) && tier === 'high') tier = 'mid';
  return tier;
}

/** The tier to start with: an override, a past measurement, or a guess. */
export function startTier(gpu) {
  try {
    const q = new URLSearchParams(location.search).get('gfx');
    if (isTier(q)) return q;
    // Kept as "tier|time". A busy moment should not hold a machine down for
    // good, so a kept tier is measured again after two weeks.
    const [kept, at] = (localStorage.getItem(STORE_KEY) || '').split('|');
    if (isTier(kept) && (!at || Date.now() - Number(at) < 14 * 864e5)) return kept;
  } catch {
    /* storage off */
  }
  return guessTier(gpu);
}

/** Keep a measured tier for the next visit (never kept from an override). */
export function rememberTier(tier) {
  try {
    if (new URLSearchParams(location.search).get('gfx')) return;
    localStorage.setItem(STORE_KEY, `${tier}|${Date.now()}`);
  } catch {
    /* storage off */
  }
}

/** Pixel ratio for a canvas of w by h CSS pixels under these settings. */
export function pixelRatioFor(s, w, h, deviceRatio = window.devicePixelRatio || 1) {
  const dpr = Math.min(deviceRatio, s.dpr);
  const cap = Math.sqrt((s.maxMegapixels * 1e6) / Math.max(1, w * h));
  return Math.max(0.5, Math.min(dpr, cap));
}

/**
 * Watches frame times and says when to step down. A frame longer than a
 * second (a hitch while a theme loads) is not counted, nor is the first
 * moment after a change; the renderer restarts counting when the tab comes
 * back. (xhonibora.com drops frames over a quarter second; the street can
 * run slower than that on a machine that badly needs the lower tiers.)
 *
 * Two things count as too slow:
 * - uneven frames: a median over the budget with a wide spread between fast
 *   and slow frames. That is the jitter you see. An even 30 frames a second
 *   (a 30 Hz screen, or a browser saving battery) is left alone.
 * - heavy frames: the renderer's own work on the main thread over heavyMs.
 */
export class FrameGovernor {
  constructor(budgetMs = 25, window = 90, heavyMs = 12) {
    this.budgetMs = budgetMs;
    this.window = window;
    this.heavyMs = heavyMs;
    this.frames = [];
    this.work = [];
    this.settledAt = 0;
    this.since = -1;
  }

  /** Restart counting, after a change, so the new setting is judged on its own. */
  reset(now) {
    this.frames.length = 0;
    this.work.length = 0;
    this.settledAt = now + 600;
    this.since = -1;
  }

  /** frameMs: time since the last frame. workMs: time this frame's own code took. True: step down. */
  push(now, frameMs, workMs) {
    if (now < this.settledAt || frameMs > 1000) return false;
    if (this.since < 0) this.since = now;
    this.frames.push(frameMs);
    this.work.push(workMs);
    // A full window, or two seconds of a very slow scene: no one should
    // wait through ninety slow frames before it improves.
    const enough = this.frames.length >= this.window || (now - this.since > 2000 && this.frames.length >= 12);
    if (!enough) return false;
    this.since = -1;
    const f = [...this.frames].sort((a, b) => a - b);
    const w = [...this.work].sort((a, b) => a - b);
    const n = f.length;
    const median = f[n >> 1];
    const spread = f[Math.floor(n * 0.9)] - f[Math.floor(n * 0.1)];
    const heavy = w[n >> 1] > this.heavyMs;
    this.frames.length = 0;
    this.work.length = 0;
    return heavy || median > 45 || (median > this.budgetMs && spread > 6);
  }
}

/**
 * Lean materials for the low tiers: physical materials drop clearcoat,
 * iridescence and sheen in the shader. Their settings stay as they are (the
 * Pearl sheen slider and the themes keep writing them), so turning lean off
 * brings the full look straight back. Installed on the prototype before any
 * material compiles, so every MeshPhysicalMaterial gets it, including ones
 * that wrap onBeforeCompile later (lampLight.js).
 */
let lean = false;
let leanInstalled = false;

export function installLeanMaterials() {
  if (leanInstalled) return;
  leanInstalled = true;
  const P = THREE.MeshPhysicalMaterial.prototype;
  P.onBeforeCompile = function (shader) {
    if (lean) shader.fragmentShader = '#undef USE_CLEARCOAT\n#undef USE_IRIDESCENCE\n#undef USE_SHEEN\n' + shader.fragmentShader;
  };
  P.customProgramCacheKey = function () {
    return lean ? 'lean' : 'rich';
  };
}

/** Switch every physical material under root to lean or full; they rebuild on their next draw. */
export function setLeanMaterials(on, root) {
  if (lean === on) return false;
  lean = on;
  root?.traverse((o) => {
    for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) {
      if (m.isMeshPhysicalMaterial) m.needsUpdate = true;
    }
  });
  return true;
}
