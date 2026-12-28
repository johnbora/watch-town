// Cloud memory, browser side: keeps every date of the ledger in the Vercel-hosted
// memory (api/memory, server/memory.js) so all devices — and the Notion embed —
// share one ledger.
//
// Each date has a local "changed at" stamp. Edits are pushed a moment after they
// happen; the memory is pulled on connect, on focus and every couple of minutes.
// Per date, the newer copy wins. Dates this browser held before it ever synced are
// merged with what the memory has (by video), never dropped. Example videos are
// never uploaded. Failed pushes wait in a queue until the network is back.

import { videoStats } from './store.js';

const KEY = 'watch-town-memory-v1';
const PUSH_DELAY = 1200;
const PULL_EVERY = 120_000;
const DATA_ACTIONS = new Set(['addVideo', 'editVideo', 'removeVideo', 'deduct', 'removeEntry', 'undo', 'clearExample']);

/**
 * Where the memory lives: on this site, except for the GitHub Pages copy, which
 * has no API of its own. It uses the custom domain, which Vercel's deployment
 * protection never covers.
 */
const MEMORY_HOME = 'https://watch.xhonibora.com';
function apiUrl(loc = globalThis.location) {
  return new URL('/api/memory', loc.hostname.endsWith('github.io') ? MEMORY_HOME : loc.origin).href;
}

const b64 = (text) => {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
};

function loadSaved(storage = globalThis.localStorage) {
  try {
    const raw = JSON.parse(storage?.getItem(KEY) || 'null');
    if (raw && typeof raw === 'object') {
      return { pass: typeof raw.pass === 'string' ? raw.pass : null, stamps: raw.stamps || {}, pending: raw.pending || [], lastSync: raw.lastSync || null };
    }
  } catch {
    /* blocked or corrupt: start clean */
  }
  return { pass: null, stamps: {}, pending: [], lastSync: null };
}

const watchedOf = (v) => (v ? videoStats(v).watched : 0);

/** Both sides had the date: keep every video, and for one on both sides the one watched further. */
export function mergeDays(local, remote) {
  if (!remote) return local;
  if (!local) return remote;
  const byId = new Map(remote.videos.map((v) => [v.id, v]));
  for (const v of local.videos) {
    const r = byId.get(v.id);
    if (!r || watchedOf(v) > watchedOf(r)) byId.set(v.id, v);
  }
  const order = [...remote.videos.map((v) => v.id), ...local.videos.map((v) => v.id).filter((id) => !remote.videos.some((r) => r.id === id))];
  return { videos: order.map((id) => byId.get(id)) };
}

export function createMemorySync(store, env = {}) {
  const fetchImpl = env.fetch || globalThis.fetch;
  const storage = env.storage !== undefined ? env.storage : globalThis.localStorage;
  const loc = env.location || globalThis.location;
  const doc = env.document !== undefined ? env.document : globalThis.document;
  const win = env.window !== undefined ? env.window : globalThis.window;
  const now = env.now || (() => Date.now());
  const pushDelay = env.pushDelay ?? PUSH_DELAY;
  const pullEvery = env.pullEvery ?? PULL_EVERY;

  const ledger = () => store.getState().data;
  const saved = loadSaved(storage);
  const pending = new Set(saved.pending);
  const remoteDates = new Set();
  let hasPulled = false;
  const listeners = [];
  let status = { state: 'checking', lastSync: saved.lastSync, count: 0, message: '' };
  let pushTimer = null;
  let pollTimer = null;
  let busy = null;
  let lastPull = 0;

  const persist = () => {
    try {
      storage?.setItem(KEY, JSON.stringify({ pass: saved.pass, stamps: saved.stamps, pending: [...pending], lastSync: saved.lastSync }));
    } catch {
      /* keep working in memory */
    }
  };
  const setStatus = (patch) => {
    status = { ...status, ...patch };
    listeners.forEach((fn) => fn(status));
  };
  const knownDateCount = () => {
    if (hasPulled) {
      const dates = new Set(remoteDates);
      const days = ledger().days;
      for (const date of pending) {
        const day = days[date];
        if (day && !day.example) dates.add(date);
        else dates.delete(date);
      }
      return dates.size;
    }
    return Object.values(ledger().days).filter((d) => d && !d.example).length;
  };

  async function call(method, op, { body, date, pass = saved.pass } = {}) {
    const url = new URL(apiUrl(loc));
    url.searchParams.set('op', op);
    if (date) url.searchParams.set('date', date);
    const headers = { accept: 'application/json' };
    if (pass) headers.authorization = `Bearer ${b64(pass)}`;
    if (body !== undefined) headers['content-type'] = 'application/json';
    let res;
    try {
      res = await fetchImpl(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' });
    } catch {
      throw Object.assign(new Error('offline'), { offline: true });
    }
    const type = res.headers.get('content-type') || '';
    const data = type.includes('json') ? await res.json().catch(() => null) : null;
    if (!data) throw Object.assign(new Error('unavailable'), { unavailable: true, status: res.status });
    if (!res.ok) throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { status: res.status, code: data.error });
    return data;
  }

  function fail(e) {
    if (e.status === 401) {
      saved.pass = null;
      persist();
      setStatus({ state: 'needs-pass', message: 'The passphrase was changed or is wrong. Enter it again.' });
    } else if (e.offline) setStatus({ state: 'offline', message: '' });
    else if (e.unavailable || e.code === 'memory-not-configured') setStatus({ state: 'unavailable', message: '' });
    else setStatus({ state: 'error', message: e.message });
  }

  // ---- pull + merge -----------------------------------------------------------------

  async function pull() {
    const { days: remote } = await call('GET', 'days');
    remoteDates.clear();
    for (const [date, rec] of Object.entries(remote)) {
      if (rec?.day) remoteDates.add(date);
    }
    hasPulled = true;
    const st = ledger();
    const apply = {};
    for (const [date, rec] of Object.entries(remote)) {
      const local = st.days[date];
      const stamp = saved.stamps[date] || 0;
      if (!local || local.example) {
        // Deleted here since the memory's copy was saved: keep it deleted, and let the push say so.
        if (pending.has(date) && stamp > rec.updatedAt) continue;
        // Nothing real here (or just the examples): take the memory's copy.
        if (rec.day || local?.example) apply[date] = { day: rec.day, sel: rec.sel };
        saved.stamps[date] = rec.updatedAt;
        pending.delete(date);
      } else if (!stamp) {
        // Real local data that was never synced: merge rather than overwrite.
        const merged = mergeDays(local, rec.day);
        apply[date] = { day: merged, sel: st.sel[date] || rec.sel };
        saved.stamps[date] = Math.max(now(), rec.updatedAt + 1);
        pending.add(date);
      } else if (rec.updatedAt > stamp) {
        apply[date] = { day: rec.day, sel: rec.sel };
        saved.stamps[date] = rec.updatedAt;
        pending.delete(date);
      } else if (rec.updatedAt < stamp) {
        pending.add(date);
      }
    }
    // Real dates the memory doesn't have yet (first sync, or the old address).
    for (const [date, day] of Object.entries(st.days)) {
      if (day.example || remote[date]) continue;
      saved.stamps[date] ||= now();
      pending.add(date);
    }
    if (Object.keys(apply).length) store.applyRemote(apply);
    lastPull = now();
    persist();
    return remoteDates.size;
  }

  async function push() {
    for (const date of [...pending]) {
      const st = ledger();
      let day = st.days[date] || null;
      if (day?.example) {
        if (!saved.stamps[date]) {
          pending.delete(date);
          continue;
        }
        // A real day was deleted here, and a reload has since put the examples on it.
        day = null;
      }
      const sentStamp = saved.stamps[date] || now();
      const sentDay = day && { videos: day.videos };
      const res = await call('PUT', 'day', {
        date,
        body: { day: sentDay, sel: (day && st.sel[date]) || null, updatedAt: sentStamp },
      });
      // Keep the date queued if another local edit landed while this PUT was in flight.
      const editedDuringPush = (saved.stamps[date] || 0) > sentStamp;
      if (res.accepted) {
        if (sentDay) remoteDates.add(date);
        else remoteDates.delete(date);
        if (!editedDuringPush) pending.delete(date);
      } else {
        if (res.record.day) remoteDates.add(date);
        else remoteDates.delete(date);
        // Another device saved this date more recently: apply theirs unless a newer local edit superseded it.
        if (!editedDuringPush || (res.record.updatedAt || 0) >= (saved.stamps[date] || 0)) {
          saved.stamps[date] = res.record.updatedAt;
          pending.delete(date);
          store.applyRemote({ [date]: { day: res.record.day, sel: res.record.sel } });
        }
      }
      persist();
    }
  }

  /** Pull, merge, push — one at a time. */
  function syncNow({ pullFirst = true } = {}) {
    if (!saved.pass) return Promise.resolve();
    if (busy) return busy;
    busy = (async () => {
      setStatus({ state: 'syncing', message: '' });
      let ok = false;
      try {
        if (pullFirst) await pull();
        await push();
        saved.lastSync = now();
        persist();
        setStatus({ state: pending.size ? 'syncing' : 'synced', lastSync: saved.lastSync, count: knownDateCount(), message: '' });
        ok = true;
      } catch (e) {
        fail(e);
      } finally {
        busy = null;
        if (ok && pending.size && saved.pass) schedulePush();
      }
    })();
    return busy;
  }

  function schedulePush() {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => syncNow({ pullFirst: false }), pushDelay);
  }

  // ---- edits from the store -----------------------------------------------------------

  const unsubscribeStore = store.on('change', (snapshot) => {
    const action = snapshot.lastAction || {};
    if (!DATA_ACTIONS.has(action.type)) return;
    const date = action.date;
    if (!date) return;
    // Example days are never stamped or uploaded.
    if (ledger().days[date]?.example) return;
    // Clearing the examples removes nothing the memory ever had, even on a date that was synced before.
    if (action.type === 'clearExample') return;
    saved.stamps[date] = Math.max(now(), (saved.stamps[date] || 0) + 1);
    pending.add(date);
    persist();
    if (saved.pass) {
      setStatus({ state: 'syncing' });
      schedulePush();
    }
  });

  // ---- connect --------------------------------------------------------------------------

  async function probe() {
    if (saved.pass) return syncNow();
    try {
      const { claimed } = await call('GET', 'status', { pass: null });
      setStatus({ state: claimed ? 'needs-pass' : 'needs-setup', message: '' });
    } catch (e) {
      fail(e);
    }
  }

  async function connect(passphrase, { create = false } = {}) {
    try {
      if (create) await call('POST', 'claim', { body: { passphrase }, pass: null });
      await call('POST', 'check', { pass: passphrase });
    } catch (e) {
      if (e.status === 401) return { ok: false, message: 'That passphrase doesn’t match your memory.' };
      if (e.code === 'already-claimed') {
        setStatus({ state: 'needs-pass' });
        return { ok: false, message: 'A memory already exists. Enter its passphrase to connect.' };
      }
      if (e.code === 'passphrase-too-short') return { ok: false, message: 'Use at least 8 characters.' };
      fail(e);
      return { ok: false, message: e.offline ? 'You seem to be offline.' : 'The memory couldn’t be reached.' };
    }
    saved.pass = passphrase;
    persist();
    await syncNow();
    return { ok: status.state === 'synced' || status.state === 'syncing', message: status.message };
  }

  function forget() {
    saved.pass = null;
    persist();
    setStatus({ state: 'needs-pass', message: '' });
  }

  // Pick up other devices' changes when you come back to this one.
  const maybePull = () => {
    if (saved.pass && (!doc || doc.visibilityState === 'visible') && now() - lastPull > 15_000) syncNow();
  };
  const onOnline = () => saved.pass && syncNow();
  if (doc) doc.addEventListener('visibilitychange', maybePull);
  if (win) {
    win.addEventListener('focus', maybePull);
    win.addEventListener('online', onOnline);
  }
  if (pullEvery > 0) {
    pollTimer = setInterval(() => saved.pass && (!doc || doc.visibilityState === 'visible') && syncNow(), pullEvery);
  }

  function dispose() {
    clearTimeout(pushTimer);
    clearInterval(pollTimer);
    unsubscribeStore();
    if (doc) doc.removeEventListener('visibilitychange', maybePull);
    if (win) {
      win.removeEventListener('focus', maybePull);
      win.removeEventListener('online', onOnline);
    }
  }

  return {
    start: probe,
    connect,
    forget,
    syncNow,
    dispose,
    get status() {
      return status;
    },
    onStatus(fn) {
      listeners.push(fn);
      fn(status);
    },
    /** 'saved' | 'saving' | null for a date, for the date bar. */
    dateState(date) {
      if (!saved.pass) return null;
      if (pending.has(date)) return 'saving';
      return saved.stamps[date] ? 'saved' : null;
    },
  };
}
