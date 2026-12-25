import { todayKey, clampSeconds } from '../ui/format.js';

export const STORAGE_KEY = 'watch-time-budget-v3';

function uid() {
  return (
    Date.now().toString(36).slice(-4) +
    Math.random().toString(36).slice(2, 6)
  );
}

function createSeedData(dateKey) {
  const id1 = 'lq3k9a1x';
  const id2 = 'cs4m2b8p';
  const id3 = 'qa7n5c3r';
  return {
    days: {
      [dateKey]: {
        example: true,
        videos: [
          {
            id: id1,
            title: 'Module 3 lecture',
            total: 7200,
            entries: [
              { sec: 900, note: 'Intro and course overview' },
              { sec: 1215, note: 'Core concepts, part 1' },
            ],
          },
          {
            id: id2,
            title: 'Case study walkthrough',
            total: 2730,
            entries: [
              { sec: 1530, note: 'System design breakdown' },
              { sec: 1200, note: 'Review and takeaways' },
            ],
          },
          {
            id: id3,
            title: 'Live Q&A recording',
            total: 1845,
            entries: [],
          },
        ],
      },
    },
    sel: {
      [dateKey]: id1,
    },
  };
}

const isDateKey = (key) => /^\d{4}-\d{2}-\d{2}$/.test(String(key || ''));

/** A day from outside (the cloud memory): keep only well-formed videos and sections. */
function cleanDay(day) {
  if (!day || !Array.isArray(day.videos)) return null;
  const videos = day.videos
    .filter((v) => v && typeof v === 'object')
    .map((v) => ({
      id: String(v.id || uid()),
      title: String(v.title ?? 'Untitled video'),
      total: clampSeconds(v.total),
      entries: (Array.isArray(v.entries) ? v.entries : [])
        .filter((e) => e && clampSeconds(e.sec) > 0)
        .map((e) => ({ sec: clampSeconds(e.sec), note: String(e.note ?? '') })),
    }));
  return videos.length ? { videos } : null;
}

function safeLoad() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.days && typeof parsed.days === 'object') {
      if (!parsed.sel || typeof parsed.sel !== 'object') parsed.sel = {};
      return parsed;
    }
  } catch {
    // Storage blocked or corrupted — operate in memory
  }
  return null;
}

function safeSave(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors (e.g. Notion sandboxed iframe)
  }
}

export function videoStats(video) {
  if (!video) return null;
  const total = clampSeconds(video.total);
  const entries = Array.isArray(video.entries) ? video.entries : [];
  let watched = 0;
  for (let i = 0; i < entries.length; i++) {
    watched += clampSeconds(entries[i].sec);
  }
  const left = Math.max(0, total - watched);
  const progress = total > 0 ? Math.min(1, watched / total) : 0;
  const done = total > 0 && watched >= total;
  return {
    id: video.id,
    title: video.title,
    total,
    entries,
    watched,
    left,
    progress,
    done,
  };
}

export function selected(state) {
  const day = state.data.days[state.currentDate];
  if (!day || !Array.isArray(day.videos) || day.videos.length === 0) return null;
  const selId = state.data.sel[state.currentDate];
  const found = day.videos.find((v) => v.id === selId) || day.videos[0];
  return videoStats(found);
}

export function dayTotals(state, dateKey = state.currentDate) {
  const day = state.data.days[dateKey];
  const rawVideos = day && Array.isArray(day.videos) ? day.videos : [];
  const videos = rawVideos.map(videoStats);
  let total = 0;
  let watched = 0;
  let doneCount = 0;
  for (const v of videos) {
    total += v.total;
    watched += Math.min(v.total, v.watched);
    if (v.done) doneCount++;
  }
  const left = Math.max(0, total - watched);
  const progress = total > 0 ? Math.min(1, watched / total) : 0;
  const totalCount = videos.length;
  const allDone = totalCount > 0 && doneCount === totalCount;
  return {
    dateKey,
    videos,
    total,
    watched,
    left,
    progress,
    doneCount,
    totalCount,
    allDone,
    example: Boolean(day?.example),
  };
}

export function savedDateKeys(state) {
  const keys = new Set();
  for (const [k, d] of Object.entries(state.data.days)) {
    if (d && Array.isArray(d.videos) && d.videos.length > 0) {
      keys.add(k);
    }
  }
  keys.add(state.currentDate);
  return Array.from(keys).sort();
}

export function createStore() {
  const today = todayKey();
  let data = safeLoad();
  if (!data || Object.keys(data.days).length === 0) {
    data = createSeedData(today);
    safeSave(data);
  }

  let currentDate = today;
  // Ensure sel points to a valid video if currentDate has videos
  ensureSelection(data, currentDate);

  let lastAction = { type: 'init' };
  const listeners = new Set();

  function ensureSelection(d, dateKey) {
    const day = d.days[dateKey];
    if (!day || !Array.isArray(day.videos) || day.videos.length === 0) {
      delete d.sel[dateKey];
      return;
    }
    const selId = d.sel[dateKey];
    if (!day.videos.some((v) => v.id === selId)) {
      d.sel[dateKey] = day.videos[0].id;
    }
  }

  function ensureDay(dateKey) {
    if (!data.days[dateKey]) {
      data.days[dateKey] = { videos: [] };
    }
    if (!Array.isArray(data.days[dateKey].videos)) {
      data.days[dateKey].videos = [];
    }
    return data.days[dateKey];
  }

  function clearExampleFlag(day) {
    if (day && day.example) {
      delete day.example;
    }
  }

  function getState() {
    return {
      data,
      currentDate,
      lastAction,
    };
  }

  function commit(action) {
    // Every edit names the date it changed, for the cloud memory (sync.js).
    if (!action.date && !action.dates) action.date = action.dateKey || currentDate;
    lastAction = action;
    ensureSelection(data, currentDate);
    safeSave(data);
    const snapshot = getState();
    for (const fn of listeners) {
      fn(snapshot);
    }
  }

  return {
    getState,

    on(event, fn) {
      if (event !== 'change') return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    addVideo(title, total) {
      const cleanTitle = String(title || '').trim() || 'Untitled video';
      const cleanTotal = clampSeconds(total);
      if (cleanTotal <= 0) return null;
      const day = ensureDay(currentDate);
      clearExampleFlag(day);
      const id = uid();
      day.videos.push({
        id,
        title: cleanTitle,
        total: cleanTotal,
        entries: [],
      });
      data.sel[currentDate] = id;
      commit({ type: 'addVideo', videoId: id });
      return id;
    },

    editVideo(id, { title, total }) {
      const day = data.days[currentDate];
      if (!day) return;
      const v = day.videos.find((x) => x.id === id);
      if (!v) return;
      const cleanTitle = String(title || '').trim();
      const cleanTotal = clampSeconds(total);
      if (cleanTitle) v.title = cleanTitle;
      if (cleanTotal > 0) v.total = cleanTotal;
      clearExampleFlag(day);
      commit({ type: 'editVideo', videoId: id });
    },

    removeVideo(id) {
      const day = data.days[currentDate];
      if (!day) return;
      const idx = day.videos.findIndex((x) => x.id === id);
      if (idx === -1) return;
      day.videos.splice(idx, 1);
      clearExampleFlag(day);
      if (data.sel[currentDate] === id) {
        data.sel[currentDate] = day.videos[Math.min(idx, day.videos.length - 1)]?.id;
      }
      if (day.videos.length === 0) {
        delete data.days[currentDate];
        delete data.sel[currentDate];
      }
      commit({ type: 'removeVideo', videoId: id });
    },

    selectVideo(id) {
      const day = data.days[currentDate];
      if (!day || !day.videos.some((v) => v.id === id)) return;
      if (data.sel[currentDate] === id) return;
      data.sel[currentDate] = id;
      commit({ type: 'selectVideo', videoId: id });
    },

    deduct(sec, note = '') {
      const rawSec = clampSeconds(sec);
      if (rawSec <= 0) return 0;
      const day = data.days[currentDate];
      if (!day || day.videos.length === 0) return 0;
      const selId = data.sel[currentDate] || day.videos[0].id;
      const v = day.videos.find((x) => x.id === selId);
      if (!v) return 0;
      const stats = videoStats(v);
      if (stats.left <= 0) return 0;
      const applied = Math.min(rawSec, stats.left);
      v.entries.push({
        sec: applied,
        note: String(note || '').trim(),
      });
      clearExampleFlag(day);
      const afterStats = videoStats(v);
      commit({
        type: 'deduct',
        videoId: v.id,
        sec: applied,
        done: afterStats.done,
        left: afterStats.left,
      });
      return applied;
    },

    removeEntry(index) {
      const day = data.days[currentDate];
      if (!day) return;
      const selId = data.sel[currentDate];
      const v = day.videos.find((x) => x.id === selId);
      if (!v || index < 0 || index >= v.entries.length) return;
      const [removed] = v.entries.splice(index, 1);
      clearExampleFlag(day);
      commit({ type: 'removeEntry', videoId: v.id, sec: removed?.sec || 0 });
    },

    undo() {
      const day = data.days[currentDate];
      if (!day) return;
      const selId = data.sel[currentDate];
      const v = day.videos.find((x) => x.id === selId);
      if (!v || v.entries.length === 0) return;
      const removed = v.entries.pop();
      clearExampleFlag(day);
      commit({ type: 'undo', videoId: v.id, sec: removed?.sec || 0 });
    },

    goToDate(key) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(key || ''))) return;
      if (key === currentDate) return;
      currentDate = key;
      commit({ type: 'goToDate', dateKey: key });
    },

    /**
     * Days that arrived from the cloud memory: { date: { day, sel } }, day null
     * to remove the date. Each is checked as if it came from storage.
     */
    applyRemote(records) {
      const dates = [];
      for (const [date, rec] of Object.entries(records || {})) {
        if (!isDateKey(date)) continue;
        const day = cleanDay(rec?.day);
        if (day) {
          data.days[date] = day;
          if (typeof rec.sel === 'string') data.sel[date] = rec.sel;
          ensureSelection(data, date);
        } else {
          delete data.days[date];
          delete data.sel[date];
        }
        dates.push(date);
      }
      if (dates.length) commit({ type: 'sync', dates });
    },

    clearExample() {
      const day = data.days[currentDate];
      if (!day || !day.example) return;
      delete data.days[currentDate];
      delete data.sel[currentDate];
      commit({ type: 'clearExample', dateKey: currentDate });
    },
  };
}
