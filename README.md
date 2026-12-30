# PULSE 3D — Global Trends Map (`v2.0.0`)

![PULSE 3D Global Trends Map](./screenshots/00-feature-banner-3d-globe.png)

Real-time global news, surging search trends, Wikipedia readership spikes, and live social/community discussions across **all 195 countries & territories (196 live hubs)** visualized via a **Surface-First Editorial Cartographic 3D WebGL Globe & 2D Vector Map** — live country choropleth washes, surface-flush seismic radar epicenters, and direct coordinate-anchored map flags with **zero Map API keys** and **zero required environment variables**.

## Highlights (`v2.0.0`)

- **Surface-First Editorial Cartography (Zero 3D Bars / Zero Leader Lines)**: Replaces protruding 3D sticks and detached pointer callout lines with live Natural Earth territory choropleth tinting, illuminated sovereign borders, tangent-hugging seismic radar ripples, and direct coordinate-anchored Editorial Map Flags & Inline Micro-Tags (`Smart` / `Compact` / `Surface`).
- **All 195 Sovereign Countries & Key Territories (`196` Pre-Loaded Hubs)**: Tracks all 193 UN Member States plus Taiwan (`TW`) and Hong Kong (`HK`) out of the box using 20-shard regional Google News edition routing, Google Trends daily surges, Wikimedia country readership spikes, Bluesky live trending, Mastodon, and Hacker News.
- **Stage-2 Pre-Aggregation Cron + Edge KV/SWR Engine (`<100ms` Warm Snapshots)**: Dual-layer L1 Memory + L2 Upstash Redis / Vercel KV (or automatic zero-key `/tmp` SWR fallback) kept warm by 4-shard `/api/cron/pulse` sweeps, Vercel daily cron, and a 10-minute GitHub Actions workflow.
- **24-Bucket Time-Series Momentum & Velocity (`Δ%`)**: Organic freshness-decay + publisher-diversity scoring and rolling snapshot comparison highlight newly breaking surges (`NEW +Δ%`) across the **`Velocity Δ` (`급상승 Δ`)** leaderboard tab, on-map Spotlight flags, and Right Sidebar.
- **4-Channel Right Sidebar (`1–10`) & Bilingual Original + EN / KO**: Click any illuminated country or epicenter on the 3D Globe or 2D Map to inspect ranked `Top 10 | News | Surge · Wiki | Social` topics with automatic **Original + English** (`EN`) or **Original + Korean** (`한`) translation.
- **100% Zero API Keys / Zero Config**: Runs locally and deploys on Vercel directly from GitHub with zero required API keys or environment variables (optional Upstash Redis/Vercel KV, `CRON_SECRET`, `GNEWS_API_KEY`, and `YOUTUBE_API_KEY` supported in [`.env.example`](./.env.example)).
- **Semantic Version Management & Store Assets**: Tracked via Git tags (`v1.0.0` ~ `v2.0.0`), [`CHANGELOG.md`](./CHANGELOG.md), `/api/version`, PWA icons ([`public/`](./public/)), and updated screenshots ([`screenshots/`](./screenshots/)).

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
