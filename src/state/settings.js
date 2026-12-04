import { THEME_IDS, getTheme } from '../scene/themes.js';

export const SETTINGS_STORAGE_KEY = 'watch-town-v2-settings-v1';

export const DEFAULT_SETTINGS = Object.freeze({
  theme: 'pearlescent',   // 'pearlescent' | 'christmas' | 'halloween' | 'sakura' | 'fontaine' | 'stardew' | 'stormwind'
  viewMode: 'lofi',       // 'lofi' | 'town' — universal sticky toggle across all 7 worlds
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
  let hadSavedViewMode = false;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (parsed.viewMode === 'lofi' || parsed.viewMode === 'town') {
          hadSavedViewMode = true;
        } else if (parsed.stormwindView === 'lofi' || parsed.stormwindView === 'town') {
          parsed.viewMode = parsed.stormwindView;
          hadSavedViewMode = true;
        }
        delete parsed.stormwindView;
        merged = { ...merged, ...parsed };
      }
    }
  } catch {
    // Storage blocked
  }

  const { theme: urlTheme, view: urlView } = getUrlOverrides();
  if (urlTheme) {
    const t = getTheme(urlTheme);
    merged.theme = t.id;
    merged.weather = t.defaultWeather;
    merged.lampWarmth = t.defaultWarmth;
    if (t.defaultCamera && t.defaultCamera !== 'lofi') {
      merged.cameraPreset = t.defaultCamera;
    } else {
      merged.cameraPreset = 'street';
    }
    if (t.defaultFog != null) merged.fog = t.defaultFog;
  }

  if (urlView) {
    merged.viewMode = urlView;
  } else if (!hadSavedViewMode && urlTheme && urlTheme !== 'stormwind') {
    // Preserve direct town links unless ?view=lofi is requested; default fresh visit to Lofi Study
    merged.viewMode = 'lofi';
  }

  if (!THEME_IDS.includes(merged.theme)) merged.theme = 'pearlescent';
  if (merged.viewMode !== 'lofi' && merged.viewMode !== 'town') merged.viewMode = 'lofi';
  if (merged.cameraPreset === 'lofi') merged.cameraPreset = 'street';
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
