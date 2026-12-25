# Watch Town — 3D Holiday & Pearlescent Watch-Time Ledger

A single-page Three.js + GSAP 3D watch-time ledger for long videos (lectures, courses, talks). Track runtimes, deduct watched sections with notes, and watch the 3D night street come alive: 10 frosted opal-globe street lamps light up one by one, the theater marquee counts down, and articulated 3D Bartholomew strolls down the glossy acetate-glazed pavement toward the Picture House doors.

## Holiday & Seasonal Themes

Switch themes live in the panel header or link directly to a specific theme:
- **Pearlescent Night:** `?theme=pearlescent`
- **Christmas Market:** `?theme=christmas`
- **Halloween Hollow:** `?theme=halloween`
- **Sakura Hanami:** `?theme=sakura`
- **Court of Fontaine (Genshin Impact · 45° Isometric Corner):** `?theme=fontaine`
- **Stardew Valley (Pelican Valley Farm · 45° Isometric Corner):** `?theme=stardew`
- **Jaina Stormwind (Lofi Study / Stormwind City Canal):** `?theme=stormwind&view=lofi` or `?theme=stormwind&view=town`

## Where it lives

**https://watch.xhonibora.com** — the one Watch Town. It is the Vercel project `watch-town`, built from this repository's `main` branch; every push to `main` redeploys it. `https://watch-town.vercel.app` is the same site.

The older single-look version (`johnbora/TimerTownNotion`) is retired. The GitHub Pages copy (`johnbora.github.io/watch-town/`) stays up only so a browser that still holds days there can upload them: open it, connect cloud memory (it talks to the memory on watch.xhonibora.com), and its dates merge in.

## Cloud memory

Every date is kept in the cloud and shared by all your devices and the Notion embed.

- **Set up once:** at the bottom of the Ledger tab, *Cloud memory* → choose a passphrase (8+ characters). On every other device, enter the same passphrase. It is remembered on that device until you press *Forget on this device*.
- **One record per date:** each date is saved as its own record (`watch-town/days/YYYY-MM-DD.json`) in a **private** Vercel Blob store, readable only by the function with the store's token (`BLOB_READ_WRITE_TOKEN`). The passphrase is stored only as a salted scrypt hash.
- **How changes move:** an edit is saved about a second later. The memory is pulled when you connect, when you come back to the tab, and every two minutes. For each date the newer copy wins. A date a device held *before* it ever connected is merged with the memory by video, never dropped. Example videos are never uploaded. While offline, changes wait and are sent when the network returns.
- **First device claims it:** the first passphrase set becomes the memory's passphrase. To start over, delete `watch-town/auth.json` in the Blob store (Vercel → Storage); the dates stay.

API (`?op=` on `/api/memory`): `status`, `claim`, `check`, `days` (all dates) and `day&date=YYYY-MM-DD` (save one date). Auth is `Authorization: Bearer <base64 passphrase>`. Code: `api/memory.js`, `server/`, `src/state/sync.js`. Tests: `npm test`.

## Lighting and finish

After xhonibora.com's shaders:

- **Lamp light in the shaders** (`src/scene/lampLight.js`): the ten street lamps and Stormwind's lanterns light the scene from one loop in each material, with three.js's own point-light maths, instead of as separate lights. Turning a lamp on no longer rebuilds every shader.
- **Wet street:** the road shows each lamp as a long reflection streak, stronger in the rain.
- **Reflections from the theme's sky** (`src/scene/environment.js`): glossy surfaces reflect the theme's own sky, aura and moon, with the pearlescent studio strips tinted and turned down.
- **Finish** (`src/scene/finish.js`): AgX film curve, colour grade and fine grain in place of ACES, and a bloom with a soft knee. Tune with `?exposure=` (default 1.15) and `?contrast=` (default 1.45) in the address.
- **Sky-coloured haze** (`src/scene/haze.js`): fog takes the sky's colour in the direction you look (deeper looking up, a glow toward the moon) instead of one flat colour. Level and looking down it matches the old fog, so the street and Stormwind keep their brightness. The Fog slider works as before.
- **Petals and leaves** are GPU point sprites cut to a notched petal shape, each spun and tumbled in the vertex shader.
- **Moon**: one shape with a soft limb and a glow that starts at its edge (no seam between disc and halo).
- **Sakura blossom**: matte clusters lit as one soft crown, one draw per tree.

## Quality tiers

`src/scene/gfxTier.js`, after xhonibora.com's: **high / mid / low / min** set the pixel ratio and a pixel budget, edge smoothing, the glossy materials' costly layers (clearcoat, iridescence, sheen; dropped on low and min) and the glow buffer size. The first guess comes from the graphics chip and core count; if frames run slow or uneven the street steps down a tier and remembers it for two weeks (`localStorage['watch-town-gfx']`). Force one with `?gfx=high|mid|low|min`; a forced tier never steps down. Check the current one in the console with `__watchTown.engine.getGfx()`.

Every theme's shaders are built in the background after load (`compileAsync`), under that theme's own lights, so switching themes does not stall. Fixed pieces of the street, the lamps and the Stormwind model are joined into one mesh per material (`src/scene/mergeStatic.js`), roughly halving draw calls in the street themes and cutting Stormwind's by about three quarters.

## Local Development

```bash
npm install
npm run dev     # the 3D town and ledger; cloud memory needs the Vercel deployment
npm test        # the memory API's tests and the renderer helpers' (tiers, mesh joining)
```

## Build Static Bundle

```bash
npm run build
```

All progress is stored locally in `localStorage` under `watch-time-budget-v3` (with graceful in-memory fallback when embedded inside restricted iframes like Notion `/embed`).
