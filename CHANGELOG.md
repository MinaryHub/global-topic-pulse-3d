# Changelog

All notable changes to **Global Topic Pulse 3D** are documented in this file following [Semantic Versioning](https://semver.org/).

## [1.6.0] - 2026-12-30

### Changed
- **Editorial & Cartographic Design Overhaul**: Replaced heavy neon glows, purple-on-dark accents, and nested card clutter with quiet architectural obsidian-slate and mineral-paper surfaces, `1px` hairline dividers, inner specular highlights, and an optically balanced signal palette (`Vermilion`, `Cobalt`, `Carmine`, `Ochre`, `Viridian`).
- **Typography & Tabular Precision**: Adopted `Pretendard Variable`, `Plus Jakarta Sans`, and `IBM Plex Mono` with `tabular-nums` across ranks (`01`–`10`), coordinates, timestamps, and live indices.
- **Spatial 3-Module Perimeter HUD & Search Shortcuts**: Split the monolithic top bar into three balanced perimeter modules with `/` and `⌘K` search shortcuts, segmented hairline category filters, and an editorial bottom dispatch ticker.
- **Precision 3D Needle Beacons & Live Country Hover Telemetry**: Replaced bulky 6-sided 3D columns with slender smooth needle beacons, wide invisible raycast hit targets, solid `1px` hairline leader stems, 2D selected-country shading, and live cursor coordinate + country readouts.
- **Right Sidebar Editorial Ranked Ledger**: Redesigned the Top 1–10 sidebar into a clean 2-column ranked ledger with `01`–`10` tabular numerals, quiet inline publisher metadata, prominent translated headlines, and calm native-language lines.

## [1.5.1] - 2026-12-30

### Fixed
- **Clean Country Switching (No Stale Previous-Country News)**: Switching between countries via on-map cards, direct globe/map clicks, bottom dock chips, or search now synchronously clears the previous country's topics, aborts in-flight requests, resets sidebar scroll position, and scopes topic IDs per location with `private, no-store` location caching.
- **Direct 3D Globe & 2D Map Country Clicking**: Clicking directly on any country landmass or 3D pulse pillar on the WebGL 3D Globe or 2D Vector Map now immediately selects that country and loads its live Top 1–10 news.
- **Expanded 75+ Country News Editions**: Added local Google News national headline feeds across 75+ countries and English/local query resolution for non-Korean locations searched in Korean mode.

## [1.5.0] - 2026-12-30

### Changed
- **Connection Arcs Hidden by Default**: Cross-country topic resonance arcs now start hidden (`OFF`) for a cleaner 3D globe and 2D map, and can be toggled on anytime from the top HUD (`Links` / `연결선`).
- **On-Map Top `#1` Topic + Right Sidebar `1–10` Ranking**: Each city marker on the 3D globe and 2D map now cleanly displays only its `#1` (`1위`) topic; clicking any city opens a non-blocking **Right Sidebar** showing its ranked **`1–10` (`1위 ~ 10위`)** live topics while keeping the globe interactive.
- **Native Language (`원어`) + Bilingual Translation (`EN` / `한국어`)**: Fetches each country's authentic local-language news & trends and automatically displays **Original + English** in `EN` mode and **Original + Korean** in `한` mode across both map cards and the Right Sidebar.

## [1.4.0] - 2026-12-30

### Changed
- **Zero Map API Keys Required**: Removed `@vis.gl/react-google-maps` and all Google Maps API key dependencies (`VITE_GOOGLE_MAPS_API_KEY`, `VITE_GOOGLE_MAPS_MAP_ID`, `GOOGLE_MAPS_API_KEY`) so the app runs locally and deploys on Vercel with zero API keys or environment variables.
- **Standalone Three.js + Natural Earth 3D Globe & 2D Vector Map**: Built a native WebGL 3D Earth globe (`three`, `d3-geo`, `topojson-client`, `world-atlas`) with simple Slate/Light map tones and vivid category-colored 3D hexagonal pulse pillars, 3D geodesic resonance arcs, ground ring beacons, floating HTML trend cards, and an interactive 2D vector map mode.
- **Key-Free Worldwide City Search & Live Weather**: Switched global hub metadata to verified built-in WGS84 coordinates and powered custom city/country search and live local weather/timezone via Open-Meteo Geocoding & Forecast APIs.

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
