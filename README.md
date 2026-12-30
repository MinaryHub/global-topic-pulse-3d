# PULSE 3D — Global Trends Map

Real-time global news, surging search trends, and live social/community discussions visualized in **vivid category colors** directly over a **simple-tone 3D globe and interactive map** without cluttered sidebars.

## Highlights (`v1.3.0`)

- **Default 3D Globe + Simple Map Tone & Vivid Trend Colors**: Calm Slate (`DARK`) and Light (`SILVER`) styling isolated strictly to the map surface, while live trend cards, leader lines, category dots, and badges shine in high-contrast category colors.
- **Vercel Serverless & Edge CDN**: Configured with [`vercel.json`](./vercel.json), [`api/index.js`](./api/index.js), and [`scripts/deploy-vercel.mjs`](./scripts/deploy-vercel.mjs) with Geocoding API v4 hub resolution and Edge `Cache-Control` caching.
- **Direct On-Map Trend Cards (Sidebar-Free UX)**: Every tracked country and major city displays its live rank, pulse score, top headline/trend, and hashtags right on the map, opening a compact floating popover on tap.
- **Bilingual (`EN` Default + `한` Instant Switch)**: Defaults to English (`EN`) with one-click switching between English and Korean (`한`) for both interface copy and live global feeds.
- **Semantic Version Management**: Tracked via Git tags (`v1.0.0`, `v1.1.0`, `v1.2.0`, `v1.3.0`), [`CHANGELOG.md`](./CHANGELOG.md), `/api/version`, and an in-app release viewer.
- **App Icons & Store Assets**:
  - Icons: [`public/icon.svg`](./public/icon.svg), [`public/icons/icon-1024.png`](./public/icons/icon-1024.png), [`public/icons/icon-512.png`](./public/icons/icon-512.png), [`public/icons/icon-192.png`](./public/icons/icon-192.png), [`public/apple-touch-icon.png`](./public/apple-touch-icon.png), [`public/favicon-32.png`](./public/favicon-32.png)
  - Store Registration Screenshots: [`screenshots/`](./screenshots/) (`1920x1080` widescreen & `1080x1920` mobile portrait)

## Scripts

```bash
bun install
bun run build
npm start
npm run deploy:vercel
```
