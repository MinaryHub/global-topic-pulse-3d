# PULSE 3D — Global Trends Map

![PULSE 3D Global Trends Map](./screenshots/00-feature-banner-3d-globe.png)

Real-time global news, surging search trends, and live social/community discussions visualized in **vivid category colors** directly over a **standalone key-free 3D WebGL globe and 2D vector map** — **no Map API keys**, and **no environment variables** required.

## Highlights (`v1.5.0`)

- **Clean Map (`#1` Topic Only + Arcs Off by Default)**: Connection arcs start hidden (`OFF`) and can be toggled on anytime. Each country/city displays only its **`#1` (`1위`)** topic directly on the map.
- **Right Sidebar Ranked `1–10` (`1위 ~ 10위`)**: Clicking any city on the 3D Globe or 2D Map opens a non-blocking Right Sidebar displaying its ranked **Top 1–10** live topics with local time and live weather while keeping the globe interactive.
- **Original (`원어`) + Bilingual Translation (`EN` / `한`)**: Fetches each region's native-language feeds and automatically shows **Original + English** in `EN` mode and **Original + Korean** in `한` mode across both the map cards and the `1–10` sidebar.
- **100% Zero API Keys / Zero Config**: Runs locally and deploys on Vercel directly from GitHub with zero API keys or environment variables.
- **Standalone 3D WebGL Globe (Default) + 2D Vector Map**: Built with Three.js, `d3-geo`, and Natural Earth (`world-atlas`). Calm Slate (`DARK`) and Light (`SILVER`) styling stays strictly on the map surface while 3D hexagonal pulse pillars, beacons, leader lines, and live trend cards shine in vivid category colors.
- **Semantic Version Management**: Tracked via Git tags (`v1.0.0` ~ `v1.5.0`), [`CHANGELOG.md`](./CHANGELOG.md), `/api/version`, and an in-app release viewer.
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
