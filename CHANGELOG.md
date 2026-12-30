# Changelog

All notable changes to **Global Topic Pulse 3D** are documented in this file following [Semantic Versioning](https://semver.org/).

## [1.3.0] - 2026-12-29

### Changed
- **Vercel Serverless & CDN Deployment**: Migrated production hosting to Vercel (`vercel.json`, `api/index.js`, `scripts/deploy-vercel.mjs`) with Edge CDN `Cache-Control` headers.
- **Google Maps Geocoding API v4**: Switched global hub location resolution in `server.js` to Geocoding API v4 for fast, quota-friendly serverless operation.

## [1.2.0] - 2026-12-29

### Changed
- **Simple-Tone Map + Vibrant Trend Colors**: Isolated calm slate/light tone strictly to the 3D Globe and 2D Map surfaces while rendering all live trend cards, leader lines, category dots, and news/SNS/surge badges in vivid category colors.
- **Default 3D Globe Startup**: Fixed `Map3DElement` initialization (`defaultLabelsDisabled` removed) so the Photorealistic 3D Globe always starts by default, paired with a real-time 3D-to-2D projected HTML trend overlay with collision avoidance.

## [1.1.0] - 2026-12-29

### Added
- **Monotone 3D & 2D Map Modes**: Architectural obsidian-monotone and silver-monotone map styling across both the 3D Earth Globe and 2D interactive map.
- **Direct On-Map Trend Cards (Sidebar-Free UX)**: Removed left and right side menus; live trend headlines, pulse scores, and hashtags now appear directly on each country and city marker on the map, paired with a lightweight in-map floating popover card.
- **Bilingual Support (English Default + EN/KO Toggle)**: Set English (`EN`) as the default interface and live feed language with instant one-click switching between English and Korean (`한`).
- **Version Management**: Initialized Git repository with tagged releases (`v1.0.0`, `v1.1.0`), `/api/version` release metadata endpoint, and in-app version & changelog viewer.
- **App Icon Suite & PWA Manifest**: Added custom monochrome 3D globe icons (`icon.svg`, `192x192`, `512x512`, `apple-touch-icon`, `favicon`) and `manifest.webmanifest`.
- **Store Registration Screenshots**: Added desktop (`16:9`) and mobile (`9:16`) app registration images under `./screenshots/`.

## [1.0.0] - 2026-12-29

### Added
- Initial release of Global Topic Pulse 3D featuring live multi-source News, Google Trends, Mastodon, and Hacker News aggregation across 20 global hubs and custom world city search.
