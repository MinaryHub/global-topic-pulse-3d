# PULSE 3D — Global Trends Map

![PULSE 3D Global Trends Map](./screenshots/00-feature-banner-3d-globe.png)

Real-time global news, surging search trends, and live social/community discussions visualized in **vivid category colors** directly over a **simple-tone 3D globe and interactive map** without cluttered sidebars.

## Highlights (`v1.3.0`)

- **Default 3D Globe + Simple Map Tone & Vivid Trend Colors**: Launches directly in 3D Globe mode (`Map3DElement`). Calm Slate (`DARK`) and Light (`SILVER`) styling is isolated strictly to the map surface, while live trend cards, leader lines, category dots, and badges shine in high-contrast category colors.
- **Direct On-Map Trend Cards (Sidebar-Free UX)**: Every tracked country and major city displays its live rank, pulse score, top headline/trend, and hashtags right on the map, opening a compact floating popover on tap.
- **Live Multi-Source Pulse Engine**: Resolves global hubs dynamically via **Google Maps Geocoding API v4** and aggregates live Google News RSS, Google Trends RSS, Mastodon hashtags/trends, Hacker News Algolia, and Google Maps Weather API with Edge `Cache-Control` caching.
- **Bilingual (`EN` Default + `한` Instant Switch)**: Defaults to English (`EN`) with one-click switching between English and Korean (`한`) for both interface copy and live global feeds.
- **Semantic Version Management**: Tracked via Git tags (`v1.0.0`, `v1.1.0`, `v1.2.0`, `v1.3.0`), [`CHANGELOG.md`](./CHANGELOG.md), `/api/version`, and an in-app release viewer.
- **App Icons & Store Assets**:
  - Icons & PWA Manifest: [`public/icon.svg`](./public/icon.svg), [`public/icons/icon-1024.png`](./public/icons/icon-1024.png), [`public/icons/icon-512.png`](./public/icons/icon-512.png), [`public/icons/icon-192.png`](./public/icons/icon-192.png), [`public/apple-touch-icon.png`](./public/apple-touch-icon.png), [`public/favicon-32.png`](./public/favicon-32.png), [`public/manifest.webmanifest`](./public/manifest.webmanifest)
  - Store Registration Screenshots: [`screenshots/`](./screenshots/) (`1920x1080` widescreen & `1080x1920` mobile portrait)

## Vercel Deployment (GitHub Integration)

This repository is pre-configured for one-click Vercel GitHub Import via [`vercel.json`](./vercel.json) and [`api/index.js`](./api/index.js):

- **Framework Preset**: `Vite`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Serverless API Entry**: `api/index.js` (rewritten automatically from `/api/*`)

### Required Environment Variables

Configure the following environment variables in **Vercel Project Settings → Environment Variables** (see [`.env.example`](./.env.example)):

| Variable | Scope | Description |
| --- | --- | --- |
| `VITE_GOOGLE_MAPS_API_KEY` | Client (Browser) | HTTP-referrer restricted Google Maps Client Key (`Maps JavaScript API` / `3D Maps`) |
| `VITE_GOOGLE_MAPS_MAP_ID` | Client (Browser) | Google Maps Map ID (default: `DEMO_MAP_ID`) |
| `GOOGLE_MAPS_API_KEY` | Server (Serverless) | Backend-only Google Maps Server Key (`Geocoding API v4`, `Places API (New)`, `Weather API`) |

## Local Development

```bash
npm install
cp .env.example .env
# Fill in your Google Maps API keys in .env
npm run build
npm start
```
