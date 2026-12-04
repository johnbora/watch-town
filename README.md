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

## Local Development

```bash
npm install
npm run dev
```

## Build Static Bundle

```bash
npm run build
```

All progress is stored locally in `localStorage` under `watch-time-budget-v3` (with graceful in-memory fallback when embedded inside restricted iframes like Notion `/embed`).
