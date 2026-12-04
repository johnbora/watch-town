const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const WEEKDAYS_LONG = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
];

export function clampSeconds(sec) {
  const n = Number(sec);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n);
}

/**
 * Format whole seconds as H:MM:SS (e.g., 5110 -> "1:25:10", 900 -> "0:15:00").
 */
export function clock(sec) {
  const s = clampSeconds(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

/**
 * Format whole seconds into readable words (e.g., "1 h 25 min 10 s").
 */
export function words(sec) {
  const s = clampSeconds(sec);
  if (s === 0) return '0 s';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const parts = [];
  if (h > 0) parts.push(`${h} h`);
  if (m > 0) parts.push(`${m} min`);
  if (r > 0) parts.push(`${r} s`);
  return parts.join(' ');
}

export function hmsFromSec(sec) {
  const s = clampSeconds(sec);
  return {
    h: Math.floor(s / 3600),
    m: Math.floor((s % 3600) / 60),
    s: s % 60,
  };
}

export function secFromHms(h, m, s) {
  const hh = Math.max(0, parseInt(h, 10) || 0);
  const mm = Math.max(0, parseInt(m, 10) || 0);
  const ss = Math.max(0, parseInt(s, 10) || 0);
  return hh * 3600 + mm * 60 + ss;
}

/**
 * Local date key as YYYY-MM-DD.
 */
export function todayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ''));
  if (!match) return new Date();
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function shiftDateKey(key, deltaDays) {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + deltaDays);
  return todayKey(d);
}

/**
 * e.g. "Saturday, October 10"
 */
export function formatLongDate(key) {
  const d = parseDateKey(key);
  return `${WEEKDAYS_LONG[d.getDay()]}, ${MONTHS_LONG[d.getMonth()]} ${d.getDate()}`;
}

/**
 * e.g. "Oct 10"
 */
export function formatShortDate(key) {
  const d = parseDateKey(key);
  return `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;
}

/**
 * Convert Kelvin color temperature (2200K-5000K) to hex color integer.
 */
export function kelvinToHex(kelvin) {
  const k = Math.max(1800, Math.min(6500, kelvin));
  // Smooth anchor interpolation anchored at 2900K -> #ffd9a0
  // 2200K: warm amber #ffaf66, 2900K: #ffd9a0, 4000K: #fff0d8, 5000K: #f4f7ff
  const stops = [
    [2200, [255, 172, 96]],
    [2900, [255, 217, 160]],
    [3800, [255, 238, 212]],
    [5000, [242, 246, 255]],
  ];
  let rgb = stops[stops.length - 1][1];
  for (let i = 0; i < stops.length - 1; i++) {
    const [k0, c0] = stops[i];
    const [k1, c1] = stops[i + 1];
    if (k <= k1) {
      const t = Math.max(0, Math.min(1, (k - k0) / (k1 - k0)));
      rgb = [
        Math.round(c0[0] + (c1[0] - c0[0]) * t),
        Math.round(c0[1] + (c1[1] - c0[1]) * t),
        Math.round(c0[2] + (c1[2] - c0[2]) * t),
      ];
      break;
    }
  }
  return (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
}
