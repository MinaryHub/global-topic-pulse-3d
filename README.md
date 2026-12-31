# PULSE 3D — Global Trends Map (`v2.2.0`)

![PULSE 3D Global Trends Map](./screenshots/00-feature-banner-3d-globe.png)

Real-time global news, surging search trends, Wikipedia readership spikes, and live social/community discussions across **all 195 countries & territories (196 live hubs)** analyzed by a **Multi-Signal Precision Topic Intelligence Engine**, continuously pre-warmed for **high-concurrency `<15ms` gzip/ETag serving**, and rendered on a **50m / 4K High-Definition GPU Vector 3D WebGL Globe & 2D Map** — **zero Map API keys**, **zero required environment variables**.

## Highlights (`v2.2.0`)

- **High-Concurrency Shield (`server/pulseStore.js`, `server.js`)**: Single-flight promise coalescing (`coalesceInFlight`) across snapshots, deep briefings, weather, and search; pre-serialized `zlib.gzip` Buffer + HTTP `ETag` / `304 Not Modified` serving (`<15ms` warm CPU); bounded LRU+TTL caches; `25s` manual refresh stampede cooldown; and per-IP sliding-window flood protection.
- **50m / 4K High-Definition Vector Cartography (`src/countryGeo.ts`, `src/components/Globe3DView.tsx`)**: Upgraded from Natural Earth `110m` to **`50m` (`239` sovereign & island geometries including Singapore, Hong Kong, Jeju, Okinawa, Maldives, Malta)**, **4K (`4096×2048`)** mipmapped Earth texture with max anisotropy, **True Infinite-Resolution 3D GPU Vector Coastlines & Borders (`THREE.LineSegments`)**, and `dpr <= 3` / `12×` zoom 2D Vector Map.
- **Continuous Background Collector & 0ms Client Bootstrap (`server/backgroundCollector.js`, `src/App.tsx`)**: Rolling 4-shard snapshot sweeps (`90s`) and Top-36 priority deep-hub + weather pre-warming daemon (plus Vercel `waitUntil` SWR, 6-hour stale window, and 5-minute GitHub Actions warmer), `0ms` `localStorage` frame-1 bootstrap, idle `EN`/`한` background preload, and `160ms` hover prefetching.
- **Precision Topic Intelligence Engine (`server/topicAnalyzer.js`)**: Combines Unicode/CJK story clustering, multi-outlet corroboration (`✓ N sources`), routine lottery/boilerplate demotion, post-translation weighted 11-sub-domain semantic classification, tone tagging (`Urgent` / `Debate` / `Momentum`), Korean Josa morphological normalization, per-country intelligence briefs, and interactive `#entity` sidebar filters.
- **Surface-First Editorial Cartography (Zero 3D Bars / Zero Leader Lines)**: Live Natural Earth territory choropleth tinting, illuminated sovereign borders, tangent-hugging seismic radar ripples, and direct coordinate-anchored Editorial Map Flags & Inline Micro-Tags (`Smart` / `Compact` / `Surface`).
- **All 195 Sovereign Countries & Key Territories (`196` Pre-Loaded Hubs)**: Tracks all 193 UN Member States plus Taiwan (`TW`) and Hong Kong (`HK`) out of the box using 20-shard regional Google News edition routing, Google Trends daily surges, Wikimedia country readership spikes, Bluesky live trending, Mastodon, and Hacker News.
- **4-Channel Right Sidebar (`1–10`) & Bilingual Original + EN / KO**: Click any illuminated country or epicenter on the 3D Globe or 2D Map to inspect ranked `Top 10 | News | Surge · Wiki | Social` topics with automatic **Original + English** (`EN`) or **Original + Korean** (`한`) translation.
- **100% Zero API Keys / Zero Config**: Runs locally and deploys on Vercel directly from GitHub with zero required API keys or environment variables (optional Upstash Redis/Vercel KV, `CRON_SECRET`, `GNEWS_API_KEY`, and `YOUTUBE_API_KEY` supported in [`.env.example`](./.env.example)).
- **Semantic Version Management & Store Assets**: Tracked via Git tags (`v1.0.0` ~ `v2.2.0`), [`CHANGELOG.md`](./CHANGELOG.md), `/api/version`, PWA icons ([`public/`](./public/)), and updated screenshots ([`screenshots/`](./screenshots/)).

## 1-Click Vercel Deployment (GitHub Integration)

1. Import **`MinaryHub/global-topic-pulse-3d`** in [Vercel](https://vercel.com/new).
2. Keep the auto-detected settings from [`vercel.json`](./vercel.json) (`Framework Preset: Vite`, `Build Command: npm run build`, `Output Directory: dist`, Serverless API: [`api/index.js`](./api/index.js)).
3. **No environment variables needed** — click **Deploy** immediately.

## Local Development

```bash
npm install
npm run build
npm start
```
