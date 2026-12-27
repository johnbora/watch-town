import gsap from 'gsap';
import { createStore, selected, dayTotals } from './state/store.js';
import { createSettings } from './state/settings.js';
import { createPanel } from './ui/panel.js';
import { mountMemoryPanel } from './ui/memoryPanel.js';
import { createMemorySync } from './state/sync.js';
import { createLofiOverlay } from './ui/lofiOverlay.js';
import { createRenderer } from './scene/renderer.js';
import { setLeanMaterials } from './scene/gfxTier.js';
import { createLampLight } from './scene/lampLight.js';
import { setPearlSheen } from './scene/materials.js';
import { createTown } from './scene/town.js';
import { createLamps } from './scene/lamps.js';
import { createMarquee } from './scene/marquee.js';
import { createCharacters } from './scene/characters.js';
import { createWeather } from './scene/weather.js';
import { createCelebrate } from './scene/celebrate.js';
import { createCameraController } from './scene/camera.js';
import { createStormwindViaduct } from './scene/stormwindViaduct.js';

const isReducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const store = createStore();
// Cloud memory: every date saved on Vercel and shared by all devices (sync.js).
const memory = createMemorySync(store);
let memoryUi = null;
const settings = createSettings();
const lofiOverlay = createLofiOverlay();

const canvas = document.getElementById('scene-canvas');
const fallbackEl = document.getElementById('webgl-fallback');
const themeVeilEl = document.getElementById('theme-veil');
const engine = createRenderer(canvas);
// Low tiers start with lean glossy materials (gfxTier.js), before anything compiles.
if (engine.ok) setLeanMaterials(!engine.getGfx().richMaterials);

let town = null;
let lamps = null;
let marquee = null;
let characters = null;
let weather = null;
let celebrate = null;
let cameraCtrl = null;
let stormwindViaduct = null;
let lampLight = null;

function getStoreSnapshot() {
  const state = store.getState();
  const sel = selected(state);
  const day = dayTotals(state);
  return {
    state,
    sel,
    day,
    dateKey: state.currentDate,
    selectedId: sel?.id ?? null,
    selectedDone: Boolean(sel?.done),
    dayAllDone: day.allDone,
    totalCount: day.totalCount,
  };
}

if (engine.ok) {
  const { scene, camera } = engine;

  town = createTown(scene);
  weather = createWeather(scene, town);
  lamps = createLamps(scene);
  marquee = createMarquee(scene, town);
  characters = createCharacters(scene, camera);
  // The street lamps and Stormwind's lanterns light the scene from the shaders,
  // and the lamps show in the wet street (lampLight.js).
  lampLight = createLampLight();
  lampLight.addWetStreaks(town.roadMat);
  town.onWetness((w) => lampLight.setWet(0.8 + w * 0.7));
  stormwindViaduct = createStormwindViaduct(scene, {
    onModel: (root) => {
      lampLight.patchAll(root);
      warmThemes(['stormwind'], root);
    },
  });
  lampLight.setSources(() =>
    settings.get().theme === 'stormwind' ? stormwindViaduct.getLampSources() : lamps.lamps.map((l) => l.light)
  );
  celebrate = createCelebrate({
    scene,
    town,
    marquee,
    characters,
    getStateSnapshot: getStoreSnapshot,
  });
  cameraCtrl = createCameraController(camera, canvas, () =>
    settings.get().theme === 'stormwind'
      ? stormwindViaduct.getHeroPosition()
      : characters.getBartholomewPosition()
  );

  engine.onTick((dt, elapsed) => {
    cameraCtrl.tick(dt);
    if (settings.get().theme === 'stormwind') {
      stormwindViaduct.tick(dt, elapsed);
    } else {
      town.tick(elapsed);
      characters.tick(dt);
    }
    weather.tick(dt);
    celebrate.tick(dt);
  });

  // Reflections follow the theme's own sky (environment.js). The pearlescent
  // theme keeps most of its studio strips; the others mostly reflect their sky.
  let warmed = false;
  const refreshReflections = () => {
    const theme = settings.get().theme;
    engine.setEnvironment({ ...weather.getSkyLook(), strips: theme === 'pearlescent' ? 0.85 : 0.45 });
    // Build every theme's shaders in the background, so switching never stalls:
    // once the reflections exist (they are part of every glossy shader), after
    // the frame that builds what is on screen first.
    if (!warmed) {
      warmed = true;
      requestAnimationFrame(() => warmThemes());
    }
  };
  weather.onSkyChange(refreshReflections);

  // After everything is built, so every lit material gets the lamp pools.
  lampLight.patchAll(scene);
  engine.onTick(() => lampLight.update(camera));

  engine.setPanelOffset(380);
  // A tier change (gfxTier.js) that drops or restores the glossy layers rebuilds those shaders.
  engine.onGfxChange((now) => {
    if (setLeanMaterials(!now.richMaterials, scene)) warmThemes();
  });
  engine.start();
} else {
  fallbackEl.hidden = false;
}

function takeScreenshot() {
  if (!engine.ok) return;
  try {
    const dataUrl = engine.capturePNG();
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `watch-town-${settings.get().theme}-${store.getState().currentDate}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch {
    // Ignore restricted canvas export
  }
}

const panelOffsetProxy = { px: 380 };
const pearlProxy = { sheen: settings.get().pearlSheen };

const panel = createPanel({
  store,
  settings,
  callbacks: {
    onLedgerRendered: (state) => memoryUi?.refreshDateNote(state.currentDate),
    onPanelToggle: (isCollapsed) => {
      lofiOverlay.setPanelCollapsed(isCollapsed);
      if (!engine.ok) return;
      const target = isCollapsed ? 0 : 380;
      gsap.to(panelOffsetProxy, {
        px: target,
        duration: isReducedMotion() ? 0 : 0.34,
        ease: 'power2.inOut',
        onUpdate: () => engine.setPanelOffset(panelOffsetProxy.px),
      });
    },
    onCameraPreset: (preset) => {
      if (settings.get().viewMode === 'town') {
        cameraCtrl?.setPreset(preset, true);
      }
    },
    onLightsTest: () => {
      if (settings.get().theme === 'stormwind') stormwindViaduct?.runLightsTest();
      else lamps?.runLightsTest();
    },
    onPreviewCelebration: (kind) => {
      if (!celebrate) return;
      if (settings.get().theme === 'stormwind') {
        stormwindViaduct?.setDoorsOpen(true);
        gsap.delayedCall(3.2, () => stormwindViaduct?.setDoorsOpen(false));
      }
      if (kind === 'day') celebrate.playDayCelebration({ preview: true });
      else celebrate.playVideoCelebration({ preview: true });
    },
    onScreenshot: takeScreenshot,
    onResetEnvironment: () => applySettings(settings.get(), null, true),
  },
});

let veilTimer = null;

/**
 * Builds shaders ahead, in the background: for each theme, shows exactly the
 * lights that theme shows (they decide which shader a material needs), asks
 * the renderer to compile everything under root, then puts visibility back.
 */
const ALL_THEMES = ['pearlescent', 'christmas', 'halloween', 'sakura', 'fontaine', 'stardew', 'stormwind'];
function warmThemes(themeIds = ALL_THEMES, root = engine.scene) {
  const props = town.getThemeGroups();
  const worlds = [town.group, lamps.group, marquee.group, characters.group, stormwindViaduct.group];
  const saved = [...worlds, ...Object.values(props)].map((o) => [o, o.visible]);
  for (const id of themeIds) {
    const viaduct = id === 'stormwind';
    for (const w of worlds) w.visible = w === stormwindViaduct.group ? viaduct : !viaduct;
    for (const [themeId, g] of Object.entries(props)) g.visible = themeId === id;
    engine.warm(root);
  }
  for (const [o, v] of saved) o.visible = v;
}

function syncWorldVisibility(themeId) {
  const isViaduct = themeId === 'stormwind';
  if (town?.group) town.group.visible = !isViaduct;
  if (lamps?.group) lamps.group.visible = !isViaduct;
  if (marquee?.group) marquee.group.visible = !isViaduct;
  if (characters?.group) characters.group.visible = !isViaduct;
  stormwindViaduct?.setActive(isViaduct);
}

function applySettings(s, changedKeys = null, animate = true) {
  const all = !changedKeys;
  const has = (k) => all || changedKeys.includes(k);

  if (has('theme') || has('viewMode') || has('lampMode')) {
    const snap = getStoreSnapshot();
    const empty = snap.day.totalCount === 0;
    const progress = s.lampMode === 'day' ? snap.day.progress : snap.sel?.progress ?? 0;
    lofiOverlay.setState({
      visible: s.viewMode === 'lofi',
      themeId: s.theme,
      progress,
      empty,
    });
  }

  if (!engine.ok) return;

  if (has('theme') || has('viewMode')) {
    if (animate && themeVeilEl && !isReducedMotion()) {
      themeVeilEl.classList.add('is-switching');
      if (veilTimer) clearTimeout(veilTimer);
      veilTimer = setTimeout(() => {
        themeVeilEl.classList.remove('is-switching');
      }, 170);
    }
    if (has('theme')) {
      cameraCtrl.setTheme(s.theme);
      syncWorldVisibility(s.theme);
      town.setTheme(s.theme, animate);
      weather.setTheme(s.theme, animate);
      marquee.setTheme(s.theme);
      characters.setTheme(s.theme);
      celebrate.setTheme(s.theme);
    }
  }

  if (has('timeOfNight')) weather.setTimeOfNight(s.timeOfNight, animate);
  if (has('fog')) weather.setFog(s.fog, animate);
  if (has('lampBrightness')) {
    lamps.setBrightness(s.lampBrightness, animate);
    stormwindViaduct.setBrightness(s.lampBrightness);
  }
  if (has('lampWarmth')) {
    lamps.setWarmth(s.lampWarmth, animate);
    stormwindViaduct.setWarmth(s.lampWarmth);
  }
  if (has('bulbSpeed')) {
    marquee.setBulbSpeed(s.bulbSpeed, animate);
    stormwindViaduct.setBulbSpeed(s.bulbSpeed);
  }

  if (has('bloom') || has('theme')) {
    const targetBloom = s.theme === 'stormwind' ? Math.min(s.bloom * 0.35, 0.16) : s.bloom;
    gsap.to(engine.bloomPass, {
      strength: targetBloom,
      duration: animate && !isReducedMotion() ? 0.35 : 0,
      ease: 'power2.out',
    });
  }

  if (has('pearlSheen')) {
    gsap.to(pearlProxy, {
      sheen: s.pearlSheen,
      duration: animate && !isReducedMotion() ? 0.4 : 0,
      ease: 'power2.out',
      onUpdate: () => setPearlSheen(pearlProxy.sheen),
    });
  }

  if (has('weather') || has('weatherIntensity')) {
    weather.setWeather(s.weather, s.weatherIntensity, animate);
  }

  if (has('autoOrbit')) cameraCtrl.setAutoOrbit(s.autoOrbit, animate);

  if (has('viewMode') || has('theme') || has('cameraPreset')) {
    if (s.viewMode === 'lofi') {
      cameraCtrl.setLofiWindowView(s.theme, animate);
    } else {
      cameraCtrl.setPreset(s.cameraPreset, animate);
    }
  }

  if (has('lampMode')) {
    const snap = getStoreSnapshot();
    const empty = snap.day.totalCount === 0;
    const progress = s.lampMode === 'day' ? snap.day.progress : snap.sel?.progress ?? 0;
    lamps.setProgress(progress, { animate, empty, pulseIfFull: false });
    stormwindViaduct.setProgress(progress, { animate, empty });
  }
}

settings.on('change', (s, changedKeys) => applySettings(s, changedKeys, true));

let prevSnap = null;

function handleStoreChange(state, { animate = true } = {}) {
  const sel = selected(state);
  const day = dayTotals(state);
  const s = settings.get();

  const nextSnap = {
    dateKey: state.currentDate,
    selectedId: sel?.id ?? null,
    selectedDone: Boolean(sel?.done),
    dayAllDone: day.allDone,
    totalCount: day.totalCount,
  };

  const isSync = state.lastAction?.type === 'sync';

  let celebrationTriggered = null;
  if (celebrate && animate && prevSnap && !isSync) {
    celebrationTriggered = celebrate.check(prevSnap, nextSnap);
  }

  const empty = day.totalCount === 0;
  const progress = s.lampMode === 'day' ? day.progress : sel?.progress ?? 0;

  if (lamps) {
    const isSwitching =
      prevSnap &&
      (prevSnap.selectedId !== nextSnap.selectedId || prevSnap.dateKey !== nextSnap.dateKey);
    lamps.setProgress(progress, { animate, empty, pulseIfFull: !isSwitching && !isSync });
  }

  if (stormwindViaduct) {
    stormwindViaduct.setProgress(progress, { animate, empty });
    stormwindViaduct.updateMarquee(sel, { animate });
    stormwindViaduct.syncJaina(sel, day, { animate, lastAction: state.lastAction });
    stormwindViaduct.setDoorsOpen(Boolean(sel?.done));
  }

  lofiOverlay.setState({
    visible: s.viewMode === 'lofi',
    themeId: s.theme,
    progress,
    empty,
  });

  if (animate && state.lastAction && !isSync) {
    lofiOverlay.react(state.lastAction, sel);
  }

  if (marquee) marquee.update(sel, { animate });
  if (characters) {
    characters.update(sel, day, {
      animate,
      lastAction: state.lastAction,
      celebrating: Boolean(celebrationTriggered),
    });
  }
  if (town && !celebrationTriggered) {
    town.setLitWindows(day.doneCount, day.allDone);
  }

  panel.render(state);
  prevSnap = nextSnap;
}

store.on('change', (state) => handleStoreChange(state, { animate: true }));

memoryUi = mountMemoryPanel(document.getElementById('memory-region'), memory, {
  announce: (text) => panel.announce(text),
  getDate: () => store.getState().currentDate,
});
memory.start();

// The old GitHub Pages address: point to the new one, until dismissed.
const movedNote = document.getElementById('moved-note');
if (movedNote && location.hostname.endsWith('github.io')) {
  const KEY = 'watch-town-moved-note-dismissed';
  let dismissed = false;
  try {
    dismissed = localStorage.getItem(KEY) === '1';
  } catch {
    /* storage blocked: show it */
  }
  movedNote.hidden = dismissed;
  movedNote.querySelector('[data-moved-dismiss]')?.addEventListener('click', () => {
    movedNote.hidden = true;
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* fine */
    }
  });
}
window.__watchTown = { store, memory, engine };

applySettings(settings.get(), null, false);
handleStoreChange(store.getState(), { animate: false });
