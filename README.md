# PULSE 3D — Global Trends Map

![PULSE 3D Global Trends Map](./screenshots/00-feature-banner-3d-globe.png)

Real-time global news, surging search trends, and live social/community discussions visualized in **vivid category colors** directly over a **standalone key-free 3D WebGL globe and 2D vector map** — no cluttered sidebars, **no Map API keys**, and **no environment variables** required.

## Highlights (`v1.4.0`)

- **100% Zero API Keys / Zero Config**: Completely standalone — runs locally and deploys on Vercel directly from GitHub with zero API keys or environment variables.
- **Standalone 3D WebGL Globe (Default) + 2D Vector Map**: Built with Three.js, `d3-geo`, and Natural Earth (`world-atlas`). Calm Slate (`DARK`) and Light (`SILVER`) styling stays strictly on the map surface while 3D hexagonal pulse pillars, 3D geodesic resonance arcs, ground beacons, leader lines, and live trend cards shine in vivid category colors.
- **Direct On-Map Trend Cards (Sidebar-Free UX)**: Every tracked country and major city displays its live rank, pulse score, top headline/trend, and hashtags right on the map, opening a compact floating popover on tap.
- **Key-Free Live Multi-Source Pulse Engine**: Aggregates real-time Google News RSS, Google Trends RSS, Mastodon hashtags/trends, Hacker News Algolia, and **Open-Meteo** worldwide city search & local weather/timezone with Edge `Cache-Control` caching.
- **Bilingual (`EN` Default + `한` Instant Switch)**: Defaults to English (`EN`) with one-click switching between English and Korean (`한`) for both interface copy and live global feeds.
- **Semantic Version Management**: Tracked via Git tags (`v1.0.0`, `v1.1.0`, `v1.2.0`, `v1.3.0`, `v1.4.0`), [`CHANGELOG.md`](./CHANGELOG.md), `/api/version`, and an in-app release viewer.
- **App Icons & Store Assets**:
  - Icons & PWA Manifest: [`public/icon.svg`](./public/icon.svg), [`public/icons/icon-1024.png`](./public/icons/icon-1024.png), [`public/icons/icon-512.png`](./public/icons/icon-512.png), [`public/icons/icon-192.png`](./public/icons/icon-192.png), [`public/apple-touch-icon.png`](./public/apple-touch-icon.png), [`public/favicon-32.png`](./public/favicon-32.png), [`public/manifest.webmanifest`](./public/manifest.webmanifest)
  - Store Registration Screenshots: [`screenshots/`](./screenshots/) (`1920x1080` widescreen & `1080x1920` mobile portrait)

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
