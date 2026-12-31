# Changelog

All notable changes to **Global Topic Pulse 3D** are documented in this file following [Semantic Versioning](https://semver.org/).

## [2.2.0] - 2026-12-30

### Added & Improved
- **High-Concurrency Shield & Pre-Compressed HTTP Serving ([`server/pulseStore.js`](./server/pulseStore.js), [`server.js`](./server.js))**: Added single-flight promise coalescing (`coalesceInFlight`) across global snapshots, deep hub briefings, raw RSS/Trends fetches, weather, and search; pre-serialized JSON + `zlib.gzip` Buffer caching and HTTP `ETag` / `304 Not Modified` serving on `/api/topics/pulse` and `/api/topics/location` (`<15ms` CPU); bounded LRU+TTL caches (`BoundedTtlCache`) preventing memory growth; global `25s` `?refresh=1` stampede cooldown; and a per-IP sliding-window flood guard (`600 req/min` on `/api/`).
- **50m / 4K High-Definition Vector Cartography ([`src/countryGeo.ts`](./src/countryGeo.ts), [`src/components/Globe3DView.tsx`](./src/components/Globe3DView.tsx))**: Upgraded base geography from Natural Earth `110m` (`177` coarse polygons) to **`50m` (`239` sovereign nations, micro-states, and islands including Singapore, Hong Kong, Bahrain, Malta, Maldives, Jeju, and Okinawa)** with O(1) bounding-box hit-testing; upgraded the 3D Earth texture to **4K (`4096×2048`)** with mipmaps + hardware max anisotropy + `144×96` sphere + `dpr <= 2.5`; added **True Infinite-Resolution 3D GPU Vector Coastlines, Borders & Selected Country Outline (`THREE.LineSegments`)**; and upgraded the 2D Vector Map to `50m`, `dpr <= 3`, `5°` sub-graticule on zoom, and `12×` zoom depth with Vite `manualChunks` (`three-core`, `atlas-50m`, `react-vendor`).
- **Continuous Background Collector & 0ms Client Bootstrap ([`server/backgroundCollector.js`](./server/backgroundCollector.js), [`src/App.tsx`](./src/App.tsx))**: Added a non-blocking `.unref()` background daemon that warms EN & KO snapshots at boot, sweeps 4 global shards every `90s`, and continuously rotates Top-36 deep hub briefings + weather every `45s` (paired with Vercel `waitUntil` SWR, 6-hour stale tolerance, and 5-minute GitHub Actions pre-warming); added `localStorage` `0ms` frame-1 hydration, idle EN/KO preload, and `160ms` hover prefetching on map flags & micro-tags.

## [2.1.0] - 2026-12-30

### Added & Improved
- **Precision Multi-Signal Topic Intelligence Engine ([`server/topicAnalyzer.js`](./server/topicAnalyzer.js))**: Added Unicode + CJK/Kana/Thai bigram Jaccard story clustering that merges duplicate coverage across outlets/channels, computes multi-outlet corroboration (`corroborationCount`, `corroboratedBy`, `crossVerified`), scores stories by freshness, corroboration, traffic, and specificity (`impactScore`), and automatically demotes routine daily lottery/word-game/boilerplate queries below real editorial events.
- **Post-Translation Weighted 11-Sub-Domain Semantic Classifier & Tone Analysis**: Replaced pre-translation regex classification with strict word-boundary weighted scoring over both translated and native headlines across 11 sub-domains (`AI & Chips`, `Digital & Cyber`, `Science & Space`, `Macro & Trade`, `Markets & Corp`, `Sports`, `Media & Culture`, `Social Buzz`, `Geopolitics`, `Policy & Law`, `Safety & Climate`) plus tone tagging (`Urgent` / `Debate` / `Momentum`) — eliminating both the `81%` Breaking skew and short-code translation hallucinations.
- **Morphological Korean Particle Stripping & Multi-Word Named-Entity Extraction**: Normalizes Korean trailing Josa (`쿠바에` → `쿠바`, `트럼프가` → `트럼프`), filters counters/interrogatives/generic news nouns (`명의`, `무엇을`, `Attack`, `President`, `Government`), removes unrelated Bluesky fallback leakage, and extracts clean multi-word English proper entities for Cross-Border Themes and Key Signals.
- **Country Topic Intelligence Panel & Interactive Entity Filtering**: Added a compact editorial **Topic Intelligence** brief with confidence score, multi-source corroboration badge, category mix bar, per-item sub-domain/tone/source badges, and clickable `#entity` filter chips inside the Right Sidebar.

## [2.0.0] - 2026-12-30

### Changed
- **Surface-First Editorial Cartographic Redesign (Zero 3D Bars / Zero Leader Lines)**: Completely removed vertical 3D `CylinderGeometry` bars, elevated sphere pins, and detached `<svg>` pointer leader lines on both the 3D WebGL Globe and 2D Vector Map.
- **Live Natural Earth Territory Choropleth & Illuminated Sovereign Borders**: Active nations across all 195 countries now radiate subtle category-calibrated choropleth washes directly inside their real geographic polygons on the Slate/Paper Earth surface, paired with crisp illuminated sovereign borders for selected, theme-highlighted, and top surging countries.
- **Surface-Flush Seismic / Radar Epicenters**: Replaced protruding sticks with tangent-aligned flush core discs, hairline target rings, and organic expanding seismic radar ripples hugging the sphere curvature (`EARTH_RADIUS + 0.16..0.25`) with wide invisible surface raycast hit-discs.
- **Direct Coordinate-Anchored Editorial Map Flags & Inline Micro-Tags**: Rebuilt the on-map annotation layout solver (`layoutDirectAnchoredCards`) so every Spotlight Editorial Flag and Inline Cartographic Micro-Tag anchors directly at its city's exact geographic coordinate `(gx, gy)` via an integrated diamond coordinate nib (`--anchor-shift-x`) with guaranteed zero card/panel overlap.

## [1.9.0] - 2026-12-30

### Added
- **Full 195-Country Pre-Loaded Live Coverage (196 Global Hubs)**: Expanded pre-aggregated real-time tracking to all 193 UN Member States plus Taiwan (`TW`) and Hong Kong (`HK`) via [`server/worldCatalog195.js`](./server/worldCatalog195.js), with 20-shard regional `gl`/`hl` Google News edition routing so smaller sovereign nations always receive genuine local headlines rather than generic US fallbacks.
- **Stage-2 Sharded Cron + Dual-Layer Edge KV / Redis SWR Engine (`<100ms`)**: Added [`server/pulseStore.js`](./server/pulseStore.js) supporting Upstash Redis / Vercel KV REST (`UPSTASH_REDIS_REST_URL` / `KV_REST_API_URL`) with automatic zero-key fallback to atomic `/tmp` persistence + Stale-While-Revalidate (`240s` fresh / `1800s` SWR), `/api/cron/pulse` 4-shard pre-aggregation worker, `/api/cron/status` telemetry, Vercel Hobby daily cron, and a 10-minute GitHub Actions warmer ([`.github/workflows/pulse-cron.yml`](./.github/workflows/pulse-cron.yml)).
- **24-Bucket Rolling Time-Series Momentum & Velocity (`Δ%`)**: Replaced flat buzz scoring with an organic freshness-decay, publisher-diversity, cross-source, and log-traffic scorer paired with a 24-snapshot rolling ring buffer computing `deltaPct`, `rankDelta`, and `surgeState` (`NEW` / `SURGING` / `RISING` / `STEADY`). Surfaced across a new **`Velocity Δ` (`급상승 Δ`)** leaderboard tab, on-map Spotlight & hover badges, and the Right Sidebar header.
- **Optional External Source Plugins & 196-Hub 3D Optimizations**: Added zero-regression env-gated `GNEWS_API_KEY` and `YOUTUBE_API_KEY` plugin connectors, O(1) `hubsVersionRef` animation loop checks, and tiered 3D needle beacon geometry for smooth 60fps rendering across 196 live beacons.

## [1.8.0] - 2026-12-30

### Added
- **73 Global Hubs Across 72 Countries/Territories + 6 Real-Time Sources**: Expanded pre-loaded coverage to 73 hubs across 72 countries/territories (on top of 177 directly clickable countries) and integrated 6 zero-key live channels: Google News National Top Edition RSS, Google News Local City RSS, Google Trends Geo Daily Surge RSS, Wikimedia Country Top Readership API, Bluesky Live Trending Topics API, and Mastodon + Hacker News.
- **Multi-`q` `POST` Batch Translation Pipeline**: Upgraded translation to batched `POST` calls so all 73 hubs (including Top 1–3 `previewTopics` per hub) translate cleanly in a single fast wave without hitting single-request `429` rate limits.
- **3-Tier Spatial Topic Hierarchy & Display Density Switcher**: Replaced uniform map cards with Spotlight Dispatch Cards (left category spine + surge velocity badge), sleek single-line Compact Editorial Topic Capsules, and precision 3D/2D Beacons, paired with an on-canvas `Smart` / `Compact` / `Beacons` switcher and Hover Top 1–3 instant previews.
- **Cross-Border Theme Focus Mode & Dynamic Resonance Arcs**: Clicking any cross-border theme in `GlobalSummaryPanel` dims unrelated markers and renders geodesic resonance arcs connecting the participating countries in real time, plus a new `6 Sources` telemetry tab and live Global Social Pulse links.
- **4-Channel Multi-Source Right Sidebar**: Upgraded the Right Sidebar with `Top 10`, `News`, `Surge · Wiki`, and `Social` tabs, Key Signal `#keyword` chips, and tabular search/readership velocity badges.

## [1.7.0] - 2026-12-30

### Added
- **50 Global Hubs Across 49 Countries/Territories**: Expanded real-time pre-loaded global coverage from 18 hubs (17 countries) to 50 hubs spanning North America, Europe, Asia-Pacific, South America, and Middle East & Africa, with fast two-tier collection and single-call summary translation to stay well under Vercel serverless limits.
- **Overall Global Trend Summary Panel (`GlobalSummaryPanel`)**: Added a collapsible editorial briefing panel in the top-left perimeter showing tracked country count, a bilingual synthesized global trend digest (`EN` / `한`), an interactive 5-color category share spectrum bar, clickable cross-border converging theme chips (cycling across participating countries), and 5-continent `#1` regional leaders.
- **Zoom-Adaptive Cartographic Decluttering & Safe-Zone Avoidance**: All 50 hubs render precision 3D needle beacons and 2D pinpoints, while `#1` floating callout cards dynamically scale with camera zoom and avoid overlapping the Global Summary Panel or Right Sidebar.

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
