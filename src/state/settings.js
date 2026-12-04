import { THEME_IDS, getTheme } from '../scene/themes.js';

export const SETTINGS_STORAGE_KEY = 'watch-town-v2-settings-v1';

export const DEFAULT_SETTINGS = Object.freeze({
  theme: 'pearlescent',   // 'pearlescent' | 'christmas' | 'halloween' | 'sakura' | 'fontaine' | 'stardew' | 'stormwind'
  stormwindView: 'lofi',  // 'lofi' | 'town' (sub-toggle under Jaina Stormwind theme)
  timeOfNight: 0.45,
  fog: 0.36,
  lampBrightness: 1.0,
  lampWarmth: 2950,
  lampMode: 'video',
  bulbSpeed: 1.0,
  bloom: 0.38,
  pearlSheen: 1.0,
  weather: 'clear',
  weatherIntensity: 0.55,
  autoOrbit: 0.0,
  cameraPreset: 'street',
});

function getUrlOverrides() {
  try {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('theme');
    const v = params.get('view');
    return {
      theme: t && THEME_IDS.includes(t) ? t : null,
      view: v === 'lofi' || v === 'town' ? v : null,
    };
  } catch {
    return { theme: null, view: null };
  }
}

function safeLoadSettings() {
  let merged = { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        merged = { ...merged, ...parsed };
      }
    }
  } catch {
    // Storage blocked
  }
  const { theme: urlTheme, view: urlView } = getUrlOverrides();
  if (urlView) merged.stormwindView = urlView;
  if (urlTheme) {
    const t = getTheme(urlTheme);
    merged.theme = t.id;
    merged.weather = t.defaultWeather;
    merged.lampWarmth = t.defaultWarmth;
    if (t.id === 'stormwind') {
      merged.cameraPreset = merged.stormwindView === 'town' ? 'street' : 'lofi';
    } else if (t.defaultCamera) {
      merged.cameraPreset = t.defaultCamera;
    }
    if (t.defaultFog != null) merged.fog = t.defaultFog;
  }
  if (!THEME_IDS.includes(merged.theme)) merged.theme = 'pearlescent';
  return merged;
}

function safeSaveSettings(values) {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(values));
  } catch {
    // Ignore storage block
  }
}

export function createSettings() {
  let values = safeLoadSettings();
  const listeners = new Set();

  function emit(changedKeys) {
    safeSaveSettings(values);
    const snapshot = { ...values };
    for (const fn of listeners) fn(snapshot, changedKeys);
  }

  return {
    get() {
      return { ...values };
    },
    on(event, fn) {
      if (event !== 'change') return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    set(key, value) {
      if (!(key in DEFAULT_SETTINGS)) return;
      if (values[key] === value) return;
      values[key] = value;
      emit([key]);
    },
    update(partial) {
      const changed = [];
      for (const [k, v] of Object.entries(partial)) {
        if (k in DEFAULT_SETTINGS && values[k] !== v) {
          values[k] = v;
          changed.push(k);
        }
      }
      if (changed.length > 0) emit(changed);
    },
    reset() {
      const changed = [];
      for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
        if (values[k] !== v) {
          values[k] = v;
          changed.push(k);
        }
      }
      if (changed.length > 0) emit(changed);
      return { ...values };
    },
  };
}
