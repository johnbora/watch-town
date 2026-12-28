// node --test src/state/sync.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from './store.js';
import { createMemorySync, mergeDays } from './sync.js';
import { createMemoryApi, ConflictError } from '../../server/memory.js';

function fakeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function serverStorage() {
  const files = new Map();
  let version = 0;
  return {
    configured: true,
    async read(path) {
      const f = files.get(path);
      return f ? { text: f.text, etag: f.etag } : null;
    },
    async write(path, text, { ifMatch, createOnly } = {}) {
      const cur = files.get(path);
      if (createOnly && cur) throw new ConflictError('exists');
      if (ifMatch && (!cur || cur.etag !== ifMatch)) throw new ConflictError('etag changed');
      files.set(path, { text, etag: `"v${++version}"` });
    },
    async list(prefix) {
      return [...files.keys()].filter((k) => k.startsWith(prefix));
    },
  };
}

function makeHarness({ clockStart = 1_800_000_000_000, onFetch } = {}) {
  let nowMs = clockStart;
  const backendStorage = serverStorage();
  const api = createMemoryApi({
    storage: backendStorage,
    allowedOrigins: ['https://watch.xhonibora.com'],
    now: () => nowMs,
  });

  /** Pass an earlier device's storage to act out a reload of its page. */
  function makeDevice(ls = fakeStorage()) {
    // store.js reads window.localStorage; provide a clean isolated store per device.
    globalThis.window = { localStorage: ls };
    const store = createStore();
    const fetchImpl = async (url, init) => {
      const req = new Request(url.toString(), init);
      if (onFetch) return onFetch(req, () => api.handle(req));
      return api.handle(req);
    };
    const sync = createMemorySync(store, {
      fetch: fetchImpl,
      storage: ls,
      location: { hostname: 'watch.xhonibora.com', origin: 'https://watch.xhonibora.com' },
      document: null,
      window: null,
      now: () => nowMs,
      pushDelay: 15,
      pullEvery: 0,
    });
    return { store, sync, ls };
  }

  return {
    makeDevice,
    advance: (ms) => {
      nowMs += ms;
    },
    get now() {
      return nowMs;
    },
  };
}

const PASS = 'stormwind canal lamps';

test('selectVideo does not bump timestamp or overwrite another device’s deductions', async () => {
  const h = makeHarness();
  const devA = h.makeDevice();
  const devB = h.makeDevice();
  try {
    devA.store.goToDate('2026-12-26');
    const id1 = devA.store.addVideo('Lecture 1', 3600);
    const id2 = devA.store.addVideo('Lecture 2', 3600);
    devA.store.selectVideo(id1);

    assert.equal((await devA.sync.connect(PASS, { create: true })).ok, true);
    assert.equal((await devB.sync.connect(PASS)).ok, true);
    devB.store.goToDate('2026-12-26');

    // Device A deducts 30 min and syncs to cloud.
    h.advance(5000);
    devA.store.deduct(1800, 'Part 1');
    await devA.sync.syncNow({ pullFirst: false });

    // Device B (stale, hasn't pulled yet) only clicks Lecture 2 — must NOT push or clobber A!
    h.advance(5000);
    devB.store.selectVideo(id2);
    assert.equal(devB.sync.dateState('2026-12-26'), 'saved');
    await devB.sync.syncNow({ pullFirst: false });

    // When Device B pulls, it receives Device A's 30-minute deduction intact.
    await devB.sync.syncNow({ pullFirst: true });
    const videosB = devB.store.getState().data.days['2026-12-26'].videos;
    const v1 = videosB.find((v) => v.id === id1);
    assert.equal(v1.entries.length, 1);
    assert.equal(v1.entries[0].sec, 1800);
  } finally {
    devA.sync.dispose();
    devB.sync.dispose();
  }
});

test('clicking example videos before clearExample does not queue a tombstone', async () => {
  let putCalls = 0;
  const h = makeHarness({
    onFetch: async (req, next) => {
      if (req.method === 'PUT') putCalls++;
      return next();
    },
  });
  const dev = h.makeDevice();
  try {
    const today = dev.store.getState().currentDate;
    assert.equal(dev.store.getState().data.days[today].example, true);

    dev.store.selectVideo('cs4m2b8p');
    dev.store.clearExample();
    assert.equal(dev.store.getState().data.days[today], undefined);

    // Connect should not push a null tombstone for today.
    assert.equal((await dev.sync.connect(PASS, { create: true })).ok, true);
    assert.equal(dev.sync.dateState(today), null);
    assert.equal(dev.sync.status.count, 0);
    assert.equal(putCalls, 0);
  } finally {
    dev.sync.dispose();
  }
});

test('edit made while a PUT is in-flight is preserved and flushed next', async () => {
  let releaseFirstPut = null;
  let putCalls = 0;
  const h = makeHarness({
    onFetch: async (req, next) => {
      if (req.method === 'PUT') {
        putCalls++;
        if (putCalls === 1) {
          await new Promise((resolve) => {
            releaseFirstPut = resolve;
          });
        }
      }
      return next();
    },
  });
  const devA = h.makeDevice();
  const devB = h.makeDevice();
  try {
    assert.equal((await devA.sync.connect(PASS, { create: true })).ok, true);
    devA.store.goToDate('2026-12-26');
    const id = devA.store.addVideo('Shader Audit', 3600);
    devA.store.deduct(600, 'First 10m');

    // Start first PUT (paused mid-flight).
    const firstSync = devA.sync.syncNow({ pullFirst: false });
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(putCalls, 1);

    // While first PUT is still in-flight, user deducts another 15m.
    h.advance(100);
    devA.store.deduct(900, 'Second 15m');

    // Release first PUT and wait for the follow-up flush.
    releaseFirstPut();
    await firstSync;
    await new Promise((r) => setTimeout(r, 60));
    await devA.sync.syncNow({ pullFirst: false });

    assert.ok(putCalls >= 2, `expected at least 2 PUTs, saw ${putCalls}`);

    // Verify Device B pulls BOTH entries (600 + 900).
    assert.equal((await devB.sync.connect(PASS)).ok, true);
    const synced = devB.store.getState().data.days['2026-12-26'].videos.find((v) => v.id === id);
    assert.equal(synced.entries.length, 2);
    assert.deepEqual(
      synced.entries.map((e) => e.sec),
      [600, 900],
    );
  } finally {
    devA.sync.dispose();
    devB.sync.dispose();
  }
});

test('status.count decrements accurately when a date is emptied', async () => {
  const h = makeHarness();
  const dev = h.makeDevice();
  try {
    assert.equal((await dev.sync.connect(PASS, { create: true })).ok, true);
    dev.store.goToDate('2026-11-10');
    dev.store.addVideo('Day 1 Video', 1800);
    dev.store.goToDate('2026-11-11');
    const id2 = dev.store.addVideo('Day 2 Video', 1800);

    await dev.sync.syncNow({ pullFirst: false });
    assert.equal(dev.sync.status.count, 2);

    // Remove the only video on 2026-11-11 and push without pulling first.
    h.advance(1000);
    dev.store.removeVideo(id2);
    assert.equal(dev.store.getState().data.days['2026-11-11'], undefined);
    await dev.sync.syncNow({ pullFirst: false });
    assert.equal(dev.sync.status.count, 1);
  } finally {
    dev.sync.dispose();
  }
});

// A date with one saved video, and a network that can be switched off.
async function savedDay(date) {
  const net = { up: true };
  const h = makeHarness({
    onFetch: async (req, next) => {
      if (!net.up) throw new TypeError('offline');
      return next();
    },
  });
  const devA = h.makeDevice();
  devA.store.clearExample();
  devA.store.goToDate(date);
  const id = devA.store.addVideo('Only one', 600);
  assert.equal((await devA.sync.connect(PASS, { create: true })).ok, true);
  return { h, net, devA, id };
}

test('deleting the only video on a date sticks when a pull runs before the push', async () => {
  const date = '2026-12-20';
  const { h, net, devA, id } = await savedDay(date);
  const devB = h.makeDevice();
  try {
    net.up = false;
    h.advance(5000);
    devA.store.removeVideo(id);
    await devA.sync.syncNow();
    net.up = true;
    await devA.sync.syncNow();
    assert.equal(devA.store.getState().data.days[date], undefined);

    await devB.sync.connect(PASS);
    assert.equal(devB.store.getState().data.days[date], undefined, 'other devices see the deletion too');
  } finally {
    devA.sync.dispose();
    devB.sync.dispose();
  }
});

test('an offline deletion sticks when a reload has put the examples on that date', async () => {
  const today = makeHarness().makeDevice().store.getState().currentDate;
  const { h, net, devA, id } = await savedDay(today);
  net.up = false;
  h.advance(5000);
  devA.store.removeVideo(id);
  await devA.sync.syncNow();
  devA.sync.dispose();

  const reloaded = h.makeDevice(devA.ls);
  const devB = h.makeDevice();
  try {
    assert.equal(reloaded.store.getState().data.days[today].example, true);
    net.up = true;
    await reloaded.sync.syncNow();
    await devB.sync.connect(PASS);
    const kept = devB.store.getState().data.days[today];
    assert.ok(!kept || kept.example, 'the deleted video is not in the memory any more');
  } finally {
    reloaded.sync.dispose();
    devB.sync.dispose();
  }
});

test('a newer edit on another device wins over an older offline deletion', async () => {
  const date = '2026-12-20';
  const { h, net, devA, id } = await savedDay(date);
  const devB = h.makeDevice();
  try {
    await devB.sync.connect(PASS);
    net.up = false;
    h.advance(5000);
    devA.store.removeVideo(id);
    net.up = true;
    h.advance(5000);
    devB.store.goToDate(date);
    devB.store.addVideo('Added later', 300);
    await devB.sync.syncNow({ pullFirst: false });
    await devA.sync.syncNow();
    assert.equal(devA.store.getState().data.days[date].videos.length, 2);
  } finally {
    devA.sync.dispose();
    devB.sync.dispose();
  }
});

test('clearing the examples never deletes what another device saved that day', async () => {
  const today = makeHarness().makeDevice().store.getState().currentDate;
  const { h, devA, id } = await savedDay(today);
  h.advance(5000);
  devA.store.removeVideo(id);
  await devA.sync.syncNow({ pullFirst: false });
  devA.sync.dispose();

  const reloaded = h.makeDevice(devA.ls); // the examples are back, on a date that was synced before
  const devB = h.makeDevice();
  try {
    await devB.sync.connect(PASS);
    h.advance(5000);
    devB.store.goToDate(today);
    devB.store.clearExample();
    devB.store.addVideo('Real work', 900);
    await devB.sync.syncNow({ pullFirst: false });
    h.advance(5000);
    reloaded.store.clearExample();
    await reloaded.sync.syncNow();
    await devB.sync.syncNow();
    for (const d of [reloaded, devB]) assert.equal(d.store.getState().data.days[today]?.videos[0].title, 'Real work');
  } finally {
    reloaded.sync.dispose();
    devB.sync.dispose();
  }
});

test('mergeDays keeps all videos and picks the further-watched copy on collision', () => {
  const merged = mergeDays(
    {
      videos: [
        { id: 'a', title: 'A', total: 1000, entries: [{ sec: 500, note: '' }] },
        { id: 'b', title: 'B', total: 1000, entries: [] },
      ],
    },
    {
      videos: [
        { id: 'a', title: 'A', total: 1000, entries: [{ sec: 200, note: '' }] },
        { id: 'c', title: 'C', total: 1000, entries: [{ sec: 300, note: '' }] },
      ],
    },
  );
  assert.deepEqual(
    merged.videos.map((v) => v.id),
    ['a', 'c', 'b'],
  );
  assert.equal(merged.videos[0].entries[0].sec, 500);
});
