import gsap from 'gsap';
import { createStore, selected, dayTotals } from './state/store.js';
import { createSettings } from './state/settings.js';
import { createPanel } from './ui/panel.js';
import { createLofiOverlay } from './ui/lofiOverlay.js';
import { createRenderer } from './scene/renderer.js';
import { setPearlSheen } from './scene/materials.js';
import { createTown } from './scene/town.js';
import { createLamps } from './scene/lamps.js';
import { createMarquee } from './scene/marquee.js';
import { createCharacters } from './scene/characters.js';
import { createWeather } from './scene/weather.js';
import { createCelebrate } from './scene/celebrate.js';
import { createCameraController } from './scene/camera.js';
import { createStormwindWorld } from './scene/stormwindLofi.js';

const isReducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const store = createStore();
const settings = createSettings();
const lofiOverlay = createLofiOverlay();

const canvas = document.getElementById('scene-canvas');
const fallbackEl = document.getElementById('webgl-fallback');
const themeVeilEl = document.getElementById('theme-veil');
const engine = createRenderer(canvas);

let town = null;
let lamps = null;
let marquee = null;
let characters = null;
let weather = null;
let celebrate = null;
let cameraCtrl = null;
let stormwindWorld = null;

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
  celebrate = createCelebrate({
    scene,
    town,
    marquee,
    characters,
    getStateSnapshot: getStoreSnapshot,
  });
  cameraCtrl = createCameraController(camera, canvas, () =>
    characters.getBartholomewPosition()
  );
  stormwindWorld = createStormwindWorld(scene);

  engine.onTick((dt, elapsed) => {
    cameraCtrl.tick(dt);
    town.tick(elapsed);
    stormwindWorld.tick(elapsed);
    weather.tick(dt);
    characters.tick(dt);
    celebrate.tick(dt);
  });

  engine.setPanelOffset(380);
  // Pre-compile all theme shader programs once at startup so switching themes has zero GPU stall
  engine.precompileGroups([
    ...town.getThemeGroups(),
    stormwindWorld.exteriorGroup,
  ]);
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
    onLightsTest: () => lamps?.runLightsTest(),
    onPreviewCelebration: (kind) => {
      if (!celebrate) return;
      if (kind === 'day') celebrate.playDayCelebration({ preview: true });
      else celebrate.playVideoCelebration({ preview: true });
    },
    onScreenshot: takeScreenshot,
    onResetEnvironment: () => applySettings(settings.get(), null, true),
  },
});

let veilTimer = null;

function applySettings(s, changedKeys = null, animate = true) {
  const all = !changedKeys;
  const has = (k) => all || changedKeys.includes(k);

  // Keep 2.5D Lofi Study overlay synced even if WebGL fallback is active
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
      // Quick, silky 160ms frosted veil fade so theme/view switches feel seamless
      themeVeilEl.classList.add('is-switching');
      if (veilTimer) clearTimeout(veilTimer);
      veilTimer = setTimeout(() => {
        themeVeilEl.classList.remove('is-switching');
      }, 170);
    }
    if (has('theme')) {
      town.setTheme(s.theme, animate);
      weather.setTheme(s.theme, animate);
      marquee.setTheme(s.theme);
      characters.setTheme(s.theme);
      celebrate.setTheme(s.theme);
    }
    stormwindWorld.setState(s.theme === 'stormwind');
  }

  if (has('timeOfNight')) weather.setTimeOfNight(s.timeOfNight, animate);
  if (has('fog')) weather.setFog(s.fog, animate);
  if (has('lampBrightness')) lamps.setBrightness(s.lampBrightness, animate);
  if (has('lampWarmth')) lamps.setWarmth(s.lampWarmth, animate);
  if (has('bulbSpeed')) marquee.setBulbSpeed(s.bulbSpeed, animate);

  if (has('bloom')) {
    gsap.to(engine.bloomPass, {
      strength: s.bloom,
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

  let celebrationTriggered = null;
  if (celebrate && animate && prevSnap) {
    celebrationTriggered = celebrate.check(prevSnap, nextSnap);
  }

  const empty = day.totalCount === 0;
  const progress = s.lampMode === 'day' ? day.progress : sel?.progress ?? 0;

  if (lamps) {
    const isSwitching =
      prevSnap &&
      (prevSnap.selectedId !== nextSnap.selectedId || prevSnap.dateKey !== nextSnap.dateKey);
    lamps.setProgress(progress, { animate, empty, pulseIfFull: !isSwitching });
  }

  lofiOverlay.setState({
    visible: s.viewMode === 'lofi',
    themeId: s.theme,
    progress,
    empty,
  });

  if (animate && state.lastAction) {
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

applySettings(settings.get(), null, false);
handleStoreChange(store.getState(), { animate: false });
