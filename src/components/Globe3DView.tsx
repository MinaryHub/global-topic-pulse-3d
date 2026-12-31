import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  geoEquirectangular,
  geoGraticule,
  geoGraticule10,
  geoPath,
  type GeoPermissibleObjects,
} from 'd3-geo';
import { CATEGORY_THEME, UI_COPY } from '../i18n';
import {
  BORDERS_MESH,
  COASTLINES_MESH,
  COUNTRIES_FEATURES,
  COUNTRIES_LAND_GEO,
  findCountryAtLatLng,
  getCountryFeatureByIso2,
} from '../countryGeo';
import type {
  AutocompletePrediction,
  GlobalHub,
  Lang,
  MapDisplayDensity,
  MonotoneTheme,
  ResonanceArc,
} from '../types';

export type CameraPreset = 'ORBIT' | 'REGIONAL' | 'CITY_3D';

interface HoverReadout {
  countryName: string;
  countryCode: string;
  lat: number;
  lng: number;
}

function formatTelemetryCoords(lat: number, lng: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}°${ns} ${Math.abs(lng).toFixed(2)}°${ew}`;
}

interface Globe3DViewProps {
  hubs: GlobalHub[];
  arcs: ResonanceArc[];
  selectedHub: GlobalHub | null;
  onSelectHub: (hub: GlobalHub) => void;
  onPrefetchHub?: (hub: GlobalHub) => void;
  onSelectCountry: (place: AutocompletePrediction) => void;
  viewMode: '3D' | '2D';
  monotoneTheme: MonotoneTheme;
  lang: Lang;
  onViewModeFallback: () => void;
  showArcs: boolean;
  isOrbiting: boolean;
  rightSidebarOpen?: boolean;
  leftSummaryOpen?: boolean;
  displayDensity?: MapDisplayDensity;
  onChangeDisplayDensity?: (mode: MapDisplayDensity) => void;
  highlightedHubIds?: string[];
  activeThemeKeyword?: string | null;
  cameraCommand: {
    seq: number;
    preset: CameraPreset;
    target?: { lat: number; lng: number };
  };
}

interface ProjectedCard {
  hub: GlobalHub;
  rank: number;
  tier: 'SPOTLIGHT' | 'COMPACT';
  gx: number;
  gy: number;
  cx: number;
  anchorY: number;
  anchorShiftX: number;
  anchorMode: 'above' | 'below';
}

interface RawProjectedCandidate {
  hub: GlobalHub;
  rank: number;
  gx: number;
  gy: number;
}

interface PulseRippleEntry {
  mesh: THREE.Mesh;
  baseOpacity: number;
  phaseOffset: number;
}

// ---------------------------------------------------------------------------
// Natural Earth 50m Vector Geography & Multi-Scale Graticules (Key-Free)
// ---------------------------------------------------------------------------
const GRATICULE_10 = geoGraticule10();
const GRATICULE_5 = geoGraticule().step([5, 5])();

const MAP_PALETTE: Record<
  MonotoneTheme,
  {
    bgHex: number;
    bgCss: string;
    ocean: string;
    graticule: string;
    graticuleFine: string;
    land: string;
    coastline: string;
    borders: string;
    coastlineHex: number;
    coastlineOpacity: number;
    bordersHex: number;
    bordersOpacity: number;
    selectedOutlineHex: number;
    atmosphere: number;
    atmosphereOpacity: number;
    ambientIntensity: number;
    dirIntensity: number;
  }
> = {
  DARK: {
    bgHex: 0x08090c,
    bgCss: '#08090c',
    ocean: '#0d1016',
    graticule: 'rgba(148, 163, 184, 0.048)',
    graticuleFine: 'rgba(148, 163, 184, 0.024)',
    land: '#1a1f29',
    coastline: 'rgba(156, 168, 186, 0.36)',
    borders: 'rgba(148, 163, 184, 0.18)',
    coastlineHex: 0xa3b3c9,
    coastlineOpacity: 0.44,
    bordersHex: 0x94a3b8,
    bordersOpacity: 0.24,
    selectedOutlineHex: 0xf8fafc,
    atmosphere: 0x475569,
    atmosphereOpacity: 0.14,
    ambientIntensity: 1.65,
    dirIntensity: 1.05,
  },
  SILVER: {
    bgHex: 0xe3e6eb,
    bgCss: '#e3e6eb',
    ocean: '#dde1e7',
    graticule: 'rgba(71, 85, 105, 0.052)',
    graticuleFine: 'rgba(71, 85, 105, 0.028)',
    land: '#f6f6f3',
    coastline: 'rgba(71, 85, 105, 0.38)',
    borders: 'rgba(100, 116, 139, 0.24)',
    coastlineHex: 0x475569,
    coastlineOpacity: 0.46,
    bordersHex: 0x64748b,
    bordersOpacity: 0.28,
    selectedOutlineHex: 0x0f172a,
    atmosphere: 0x94a3b8,
    atmosphereOpacity: 0.15,
    ambientIntensity: 1.9,
    dirIntensity: 0.78,
  },
};

const EARTH_RADIUS = 100;

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return `rgba(255, 90, 54, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

function buildCountrySignalLookup(hubs: GlobalHub[]): Map<string, GlobalHub> {
  const map = new Map<string, GlobalHub>();
  for (const hub of hubs) {
    const cc = String(hub.countryCode || '').trim().toUpperCase();
    if (!cc) continue;
    const prev = map.get(cc);
    if (
      !prev ||
      hub.buzzScore > prev.buzzScore ||
      (hub.buzzScore === prev.buzzScore && (hub.rank ?? 999) < (prev.rank ?? 999))
    ) {
      map.set(cc, hub);
    }
  }
  return map;
}

function computeChoroplethSig(
  theme: MonotoneTheme,
  selCc: string,
  highlightedHubIds: string[] | undefined,
  hubs: GlobalHub[]
): string {
  const hlSig = (highlightedHubIds || []).join(',');
  const topSig = hubs
    .slice(0, 40)
    .map((h) => `${h.countryCode}:${h.dominantCategory}:${h.buzzScore}`)
    .join('|');
  return `${theme}|${selCc}|${hlSig}|n=${hubs.length}|${topSig}`;
}

function paintCountryChoroplethLayer(
  ctx: CanvasRenderingContext2D,
  pathGen: ReturnType<typeof geoPath>,
  theme: MonotoneTheme,
  hubs: GlobalHub[],
  selectedCountryCode?: string,
  highlightedHubIds?: string[],
  strokeScale = 1.0,
  includeBaseVectors = true
) {
  const pal = MAP_PALETTE[theme];
  const byCountry = buildCountrySignalLookup(hubs);
  const selCode = selectedCountryCode ? selectedCountryCode.trim().toUpperCase() : '';
  const hlSet = new Set(highlightedHubIds || []);
  const hlCountrySet = new Set<string>();
  if (hlSet.size > 0) {
    for (const hub of hubs) {
      if (hlSet.has(hub.id) && hub.countryCode) {
        hlCountrySet.add(hub.countryCode.trim().toUpperCase());
      }
    }
  }

  // 1. Subtle editorial choropleth territory wash per active country
  for (const entry of COUNTRIES_FEATURES) {
    const hub = byCountry.get(entry.iso2);
    if (!hub) continue;
    const catColor = (CATEGORY_THEME[hub.dominantCategory] ?? CATEGORY_THEME.BREAKING).color;
    const isSel = Boolean(selCode && entry.iso2 === selCode);
    const isHl = hlCountrySet.has(entry.iso2);
    const norm = Math.max(0, Math.min(1, (hub.buzzScore - 45) / 54));

    let alpha: number;
    if (isSel) {
      alpha = theme === 'DARK' ? 0.3 : 0.23;
    } else if (hlCountrySet.size > 0) {
      alpha = isHl ? (theme === 'DARK' ? 0.27 : 0.21) : theme === 'DARK' ? 0.03 : 0.025;
    } else {
      alpha = theme === 'DARK' ? 0.045 + norm * 0.165 : 0.038 + norm * 0.135;
    }

    ctx.beginPath();
    pathGen(entry.feature);
    ctx.fillStyle = hexToRgba(catColor, alpha);
    ctx.fill();
  }

  // 2. Crisp 50m coastlines & base internal sovereign borders (2D Map draws on Canvas; 3D Globe uses GPU LineSegments)
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (includeBaseVectors) {
    ctx.beginPath();
    pathGen(COASTLINES_MESH as unknown as GeoPermissibleObjects);
    ctx.strokeStyle = pal.coastline;
    ctx.lineWidth = 0.9 * strokeScale;
    ctx.stroke();

    ctx.beginPath();
    pathGen(BORDERS_MESH as unknown as GeoPermissibleObjects);
    ctx.strokeStyle = pal.borders;
    ctx.lineWidth = 0.62 * strokeScale;
    ctx.stroke();
  }

  // 3. Illuminated sovereign borders on selected, theme-highlighted, and top surging nations
  for (const entry of COUNTRIES_FEATURES) {
    const hub = byCountry.get(entry.iso2);
    const isSel = Boolean(selCode && entry.iso2 === selCode);
    const isHl = hlCountrySet.has(entry.iso2);
    const isTopSurge = Boolean(hub && hlCountrySet.size === 0 && (hub.rank ?? 999) <= 14);
    if (!isSel && !isHl && !isTopSurge) continue;

    const catColor = hub
      ? (CATEGORY_THEME[hub.dominantCategory] ?? CATEGORY_THEME.BREAKING).color
      : '#FF5A36';
    ctx.beginPath();
    pathGen(entry.feature);
    ctx.strokeStyle = isSel
      ? theme === 'DARK'
        ? 'rgba(248, 250, 252, 0.8)'
        : 'rgba(15, 23, 42, 0.72)'
      : hexToRgba(catColor, isHl ? 0.72 : 0.44);
    ctx.lineWidth = (isSel ? 1.6 : isHl ? 1.3 : 1.0) * strokeScale;
    ctx.stroke();
  }
}

function paintSignalEarthCanvas(
  canvas: HTMLCanvasElement,
  theme: MonotoneTheme,
  hubs: GlobalHub[],
  selectedCountryCode?: string,
  highlightedHubIds?: string[]
) {
  // 4K equirectangular choropleth texture (4096×2048) paired with infinite-res 3D GPU vector lines
  const width = 4096;
  const height = 2048;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const pal = MAP_PALETTE[theme];
  const proj = geoEquirectangular().fitSize([width, height], { type: 'Sphere' });
  const pathGen = geoPath(proj, ctx);

  // Ocean base
  ctx.fillStyle = pal.ocean;
  ctx.fillRect(0, 0, width, height);

  // Fine 5° sub-graticule + primary 10° graticule
  ctx.beginPath();
  pathGen(GRATICULE_5);
  ctx.strokeStyle = pal.graticuleFine;
  ctx.lineWidth = 0.75;
  ctx.stroke();

  ctx.beginPath();
  pathGen(GRATICULE_10);
  ctx.strokeStyle = pal.graticule;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Unified 50m landmass fill (zero inter-country seams)
  ctx.beginPath();
  pathGen(COUNTRIES_LAND_GEO as unknown as GeoPermissibleObjects);
  ctx.fillStyle = pal.land;
  ctx.fill();

  // Live territory choropleth + illuminated top/selected sovereign borders (base vectors drawn via 3D GPU LineSegments)
  paintCountryChoroplethLayer(
    ctx,
    pathGen,
    theme,
    hubs,
    selectedCountryCode,
    highlightedHubIds,
    1.65,
    false
  );
}

// Matches Three.js SphereGeometry UV mapping (u=0 -> lng -180, u=0.5 -> lng 0, u=1 -> lng +180)
function latLngToVec3(latDeg: number, lngDeg: number, radius = EARTH_RADIUS): THREE.Vector3 {
  const lat = (latDeg * Math.PI) / 180;
  const lng = (lngDeg * Math.PI) / 180;
  return new THREE.Vector3(
    radius * Math.cos(lat) * Math.cos(lng),
    radius * Math.sin(lat),
    -radius * Math.cos(lat) * Math.sin(lng)
  );
}

function buildSphericalLineSegmentsGeometry(
  multiLineCoords: number[][][],
  radius: number,
  maxStepDeg = 2.0
): THREE.BufferGeometry {
  const positions: number[] = [];
  const degToRad = Math.PI / 180;

  for (const ring of multiLineCoords) {
    if (!ring || ring.length < 2) continue;
    for (let i = 0; i < ring.length - 1; i++) {
      const p0 = ring[i];
      const p1 = ring[i + 1];
      if (!p0 || !p1) continue;
      const lng0 = p0[0];
      const lat0 = p0[1];
      const lng1 = p1[0];
      const lat1 = p1[1];
      if (
        !Number.isFinite(lng0) ||
        !Number.isFinite(lat0) ||
        !Number.isFinite(lng1) ||
        !Number.isFinite(lat1)
      ) {
        continue;
      }
      // Guard against antimeridian jump artifacts
      if (Math.abs(lng1 - lng0) > 180) continue;

      const span = Math.max(Math.abs(lng1 - lng0), Math.abs(lat1 - lat0));
      const steps = span > maxStepDeg ? Math.ceil(span / maxStepDeg) : 1;

      for (let s = 0; s < steps; s++) {
        const t0 = s / steps;
        const t1 = (s + 1) / steps;
        const aLng = (lng0 + (lng1 - lng0) * t0) * degToRad;
        const aLat = (lat0 + (lat1 - lat0) * t0) * degToRad;
        const bLng = (lng0 + (lng1 - lng0) * t1) * degToRad;
        const bLat = (lat0 + (lat1 - lat0) * t1) * degToRad;

        const cosA = Math.cos(aLat);
        const cosB = Math.cos(bLat);
        positions.push(
          radius * cosA * Math.cos(aLng),
          radius * Math.sin(aLat),
          -radius * cosA * Math.sin(aLng),
          radius * cosB * Math.cos(bLng),
          radius * Math.sin(bLat),
          -radius * cosB * Math.sin(bLng)
        );
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geom;
}

function extractFeatureRings(feature: GeoPermissibleObjects): number[][][] {
  const f = feature as { geometry?: { type?: string; coordinates?: unknown } };
  const geom = f?.geometry;
  if (!geom || !geom.coordinates) return [];
  if (geom.type === 'Polygon') {
    return geom.coordinates as number[][][];
  }
  if (geom.type === 'MultiPolygon') {
    const out: number[][][] = [];
    for (const poly of geom.coordinates as number[][][][]) {
      for (const ring of poly) {
        out.push(ring);
      }
    }
    return out;
  }
  return [];
}

function normalizeLng(lng: number): number {
  let v = lng;
  while (v > 180) v -= 360;
  while (v < -180) v += 360;
  return v;
}

function shortestLngDelta(fromLng: number, toLng: number): number {
  let d = normalizeLng(toLng) - normalizeLng(fromLng);
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

function clampLat(lat: number): number {
  return Math.max(-76, Math.min(76, lat));
}

function vec3ToLatLng(v: THREE.Vector3): { lat: number; lng: number } {
  const r = v.length() || EARTH_RADIUS;
  const lat = (Math.asin(Math.max(-1, Math.min(1, v.y / r))) * 180) / Math.PI;
  const lng = (Math.atan2(-v.z, v.x) * 180) / Math.PI;
  return { lat, lng: normalizeLng(lng) };
}

function angularDegDist(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const dLat = a.lat - b.lat;
  const dLng = shortestLngDelta(a.lng, b.lng);
  return Math.hypot(dLat, dLng);
}

function dispatchMapLocationTap(
  lat: number,
  lng: number,
  activeHubs: GlobalHub[],
  lang: Lang,
  onSelectHub: (h: GlobalHub) => void,
  onSelectCountry: (p: AutocompletePrediction) => void
) {
  const tap = { lat, lng: normalizeLng(lng) };

  // 1. Check nearby hub within 3.2° (covers compact city-states like Singapore)
  let closestNearHub: GlobalHub | null = null;
  let closestNearDist = 3.2;
  for (const hub of activeHubs) {
    const dist = angularDegDist(tap, hub.position);
    if (dist < closestNearDist) {
      closestNearDist = dist;
      closestNearHub = hub;
    }
  }
  if (closestNearHub) {
    onSelectHub(closestNearHub);
    return;
  }

  // 2. Hit-test Natural Earth country polygons
  const country = findCountryAtLatLng(tap.lat, tap.lng, lang);
  if (!country) return;

  // 3. Prefer closest built-in catalog hub inside the clicked country if available
  const builtInMatches = activeHubs.filter(
    (h) => !h.id.startsWith('custom-') && h.countryCode.toUpperCase() === country.countryCode
  );
  if (builtInMatches.length > 0) {
    let bestHub = builtInMatches[0];
    let bestDist = angularDegDist(tap, bestHub.position);
    for (let i = 1; i < builtInMatches.length; i++) {
      const dist = angularDegDist(tap, builtInMatches[i].position);
      if (dist < bestDist) {
        bestDist = dist;
        bestHub = builtInMatches[i];
      }
    }
    onSelectHub(bestHub);
    return;
  }

  // 4. Otherwise load live Top 1–10 news for the clicked country directly
  onSelectCountry({
    placeId: `country-${country.countryCode.toLowerCase()}`,
    mainText: country.countryName,
    secondaryText: country.countryCode,
    fullText: country.countryName,
    position: country.center,
    countryCode: country.countryCode,
    countryName: country.countryName,
  });
}

function buildSphericalArcPoints(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
  segments = 44
): THREE.Vector3[] {
  const v0 = latLngToVec3(from.lat, from.lng, 1).normalize();
  const v1 = latLngToVec3(to.lat, to.lng, 1).normalize();
  const dot = Math.max(-1, Math.min(1, v0.dot(v1)));
  const omega = Math.acos(dot);
  const peakLift = Math.min(28, 7 + (omega / Math.PI) * 26);

  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    let dir: THREE.Vector3;
    if (omega < 0.001) {
      dir = v0.clone().lerp(v1, t).normalize();
    } else {
      const sinO = Math.sin(omega);
      const a = Math.sin((1 - t) * omega) / sinO;
      const b = Math.sin(t * omega) / sinO;
      dir = v0.clone().multiplyScalar(a).add(v1.clone().multiplyScalar(b)).normalize();
    }
    const r = EARTH_RADIUS + 0.24 + Math.sin(Math.PI * t) * peakLift;
    pts.push(dir.multiplyScalar(r));
  }
  return pts;
}

function buildThemeResonanceArcs(
  hubs: GlobalHub[],
  highlightedHubIds: string[] | undefined,
  themeKeyword: string | null | undefined
): ResonanceArc[] {
  if (!highlightedHubIds || highlightedHubIds.length < 2) return [];
  const byId = new Map(hubs.map((h) => [h.id, h]));
  const matched = highlightedHubIds
    .map((id) => byId.get(id))
    .filter((h): h is GlobalHub => Boolean(h));
  if (matched.length < 2) return [];
  const lead = matched[0];
  const out: ResonanceArc[] = [];
  for (let i = 1; i < Math.min(matched.length, 10); i++) {
    const target = matched[i];
    out.push({
      id: `theme-arc-${lead.id}::${target.id}`,
      fromId: lead.id,
      toId: target.id,
      fromName: lead.name,
      toName: target.name,
      from: lead.position,
      to: target.position,
      topic: themeKeyword ? `#${themeKeyword}` : lead.dominantCategory,
      category: lead.dominantCategory,
    });
  }
  return out;
}

function hubHasDualLanguage(hub: GlobalHub): boolean {
  const top = hub.topTopic;
  return Boolean(
    top?.isTranslated &&
      top.originalLabel &&
      top.translatedLabel &&
      top.originalLabel !== top.translatedLabel
  );
}

function getCardDims(
  tier: 'SPOTLIGHT' | 'COMPACT',
  width: number,
  hasDualLang: boolean
): { w: number; h: number } {
  if (tier === 'COMPACT') {
    return width < 640 ? { w: 148, h: 25 } : { w: 178, h: 26 };
  }
  return width < 640
    ? { w: 172, h: hasDualLang ? 80 : 64 }
    : { w: 200, h: hasDualLang ? 86 : 68 };
}

function layoutDirectAnchoredCards(
  candidates: RawProjectedCandidate[],
  width: number,
  height: number,
  selectedId: string | undefined,
  density: MapDisplayDensity,
  zoomT: number,
  rightInset: number,
  leftSummaryOpen: boolean,
  highlightedHubIds?: string[]
): ProjectedCard[] {
  if (candidates.length === 0 || width < 40 || height < 40) return [];

  const hlSet = new Set(highlightedHubIds || []);
  const avoidTopLeft = leftSummaryOpen && width >= 960;
  const summaryRightPx = 362;
  const summaryBottomPx = width <= 1180 ? 542 : 518;
  const availWidth = Math.max(260, width - rightInset - (avoidTopLeft ? 344 : 0));
  const corridorScale = width < 640 ? 1 : Math.max(0.45, Math.min(1, availWidth / 1180));

  const topBound = width < 640 ? 184 : width <= 1180 ? 120 : 68;
  const bottomBound = height - (width < 640 ? 56 : 64);
  const minScreenX = 12;
  const maxScreenX = Math.max(minScreenX + 120, width - rightInset - 12);

  const sorted = [...candidates].sort((a, b) => {
    const aSel = selectedId && a.hub.id === selectedId ? 0 : 1;
    const bSel = selectedId && b.hub.id === selectedId ? 0 : 1;
    if (aSel !== bSel) return aSel - bSel;
    const aCust = a.hub.region === 'CUSTOM' ? 0 : 1;
    const bCust = b.hub.region === 'CUSTOM' ? 0 : 1;
    if (aCust !== bCust) return aCust - bCust;
    const aHl = hlSet.has(a.hub.id) ? 0 : 1;
    const bHl = hlSet.has(b.hub.id) ? 0 : 1;
    if (aHl !== bHl) return aHl - bHl;
    return a.rank - b.rank;
  });

  const kept: ProjectedCard[] = [];
  const keptRects: Array<{ l: number; t: number; r: number; b: number; gx: number; gy: number }> = [];
  const spotlightPts: Array<{ gx: number; gy: number }> = [];

  const tryPlaceAtEpicenter = (
    item: RawProjectedCandidate,
    tier: 'SPOTLIGHT' | 'COMPACT',
    isPinned: boolean
  ): ProjectedCard | null => {
    const { gx, gy } = item;

    // Require epicenter itself to be inside visible safe corridor (never hidden behind panels)
    if (gx < minScreenX - 6 || gx > maxScreenX + 6 || gy < topBound + 6 || gy > bottomBound - 4) {
      return null;
    }
    if (avoidTopLeft && gx < summaryRightPx + 4 && gy < summaryBottomPx + 4) {
      return null;
    }

    const dim = getCardDims(tier, width, hubHasDualLanguage(item.hub));
    const minCx = minScreenX + dim.w / 2;
    const maxCx = maxScreenX - dim.w / 2;
    if (minCx > maxCx) return null;

    const cx = Math.min(Math.max(gx, minCx), maxCx);
    const anchorShiftX = cx - gx;
    const maxShift = isPinned ? 34 : 24;
    if (Math.abs(anchorShiftX) > maxShift) {
      return null;
    }

    const l = cx - dim.w / 2;
    const r = cx + dim.w / 2;
    const gap = tier === 'SPOTLIGHT' ? 8 : 7;

    const modes: Array<'above' | 'below'> = ['above', 'below'];
    for (const anchorMode of modes) {
      const anchorY = anchorMode === 'above' ? gy - gap : gy + gap;
      const t = anchorMode === 'above' ? anchorY - dim.h : anchorY;
      const b = anchorMode === 'above' ? anchorY : anchorY + dim.h;

      if (t < topBound || b > bottomBound) continue;
      if (avoidTopLeft && l < summaryRightPx && t < summaryBottomPx) continue;
      // Avoid bottom-right density switcher pill on desktop
      if (width >= 680 && rightInset === 0 && r > width - 214 && b > height - 98) continue;

      let collides = false;
      for (const kr of keptRects) {
        const ox = Math.min(r + 5, kr.r + 5) - Math.max(l - 5, kr.l - 5);
        const oy = Math.min(b + 5, kr.b + 5) - Math.max(t - 5, kr.t - 5);
        if (ox > 0 && oy > 0) {
          collides = true;
          break;
        }
        // Prevent covering an existing label's surface epicenter dot
        if (kr.gx >= l - 6 && kr.gx <= r + 6 && kr.gy >= t - 6 && kr.gy <= b + 6) {
          collides = true;
          break;
        }
      }
      if (collides) continue;

      const placed: ProjectedCard = {
        hub: item.hub,
        rank: item.rank,
        tier,
        gx,
        gy,
        cx,
        anchorY,
        anchorShiftX,
        anchorMode,
      };
      kept.push(placed);
      keptRects.push({ l, t, r, b, gx, gy });
      if (tier === 'SPOTLIGHT') {
        spotlightPts.push({ gx, gy });
      }
      return placed;
    }

    return null;
  };

  if (density === 'MINIMAL') {
    let hlCount = 0;
    for (const item of sorted) {
      const isSelected = Boolean(selectedId && item.hub.id === selectedId);
      const isCustom = item.hub.region === 'CUSTOM';
      const isHl = hlSet.has(item.hub.id);
      if (isSelected || isCustom || (isHl && hlCount < 4)) {
        const placed = tryPlaceAtEpicenter(item, 'SPOTLIGHT', isSelected || isCustom);
        if (placed && isHl) hlCount += 1;
      }
    }
    return kept;
  }

  if (density === 'COMPACT') {
    const maxCompact = width < 640 ? 10 : Math.max(9, Math.round(22 * corridorScale));
    for (const item of sorted) {
      const isSelected = Boolean(selectedId && item.hub.id === selectedId);
      const isCustom = item.hub.region === 'CUSTOM';
      if (!isSelected && !isCustom && kept.length >= maxCompact) break;
      tryPlaceAtEpicenter(
        item,
        isSelected || isCustom ? 'SPOTLIGHT' : 'COMPACT',
        isSelected || isCustom
      );
    }
    return kept;
  }

  // AUTO ('Smart'): Pass 1 Direct-Anchored Editorial Map Flags + Pass 2 Inline Cartographic Micro-Tags
  const rawBaseSpot =
    width < 640 ? Math.round(3 + zoomT * 2) : Math.round((6 + zoomT * 5) * corridorScale);
  const baseSpot = Math.max(width < 640 ? 3 : 4, rawBaseSpot);
  const maxSpot = hlSet.size > 0 ? Math.max(baseSpot, Math.min(8, hlSet.size + 2)) : baseSpot;
  const spotMinDist = width < 640 ? 96 - zoomT * 22 : 84 - zoomT * 24;
  const spotMinDistSq = spotMinDist * spotMinDist;
  const maxCompact =
    width < 640 ? Math.round(5 + zoomT * 4) : Math.max(6, Math.round((13 + zoomT * 9) * corridorScale));

  let spotCount = 0;
  let compactCount = 0;
  const placedIds = new Set<string>();

  for (const item of sorted) {
    const isSelected = Boolean(selectedId && item.hub.id === selectedId);
    const isCustom = item.hub.region === 'CUSTOM';
    const isHl = hlSet.has(item.hub.id);
    const isPinned = isSelected || isCustom;

    if (isPinned || spotCount < maxSpot) {
      let tooCloseSpot = false;
      if (!isPinned) {
        const threshSq = isHl ? spotMinDistSq * 0.52 : spotMinDistSq;
        for (const sp of spotlightPts) {
          const dx = item.gx - sp.gx;
          const dy = item.gy - sp.gy;
          if (dx * dx + dy * dy < threshSq) {
            tooCloseSpot = true;
            break;
          }
        }
      }
      if (!tooCloseSpot) {
        const placed = tryPlaceAtEpicenter(item, 'SPOTLIGHT', isPinned);
        if (placed) {
          spotCount += 1;
          placedIds.add(item.hub.id);
          continue;
        }
      }
    }
  }

  for (const item of sorted) {
    if (compactCount >= maxCompact) break;
    if (placedIds.has(item.hub.id)) continue;
    const placed = tryPlaceAtEpicenter(item, 'COMPACT', false);
    if (placed) {
      compactCount += 1;
      placedIds.add(item.hub.id);
    }
  }

  return kept;
}

function getTrendStyleVars(hub: GlobalHub): React.CSSProperties {
  const theme = CATEGORY_THEME[hub.dominantCategory] ?? CATEGORY_THEME.BREAKING;
  return {
    '--trend-color': theme.color,
    '--trend-bg': theme.bg,
    '--trend-border': theme.border,
    '--trend-glow': theme.glow,
    '--trend-text-on-fill': theme.textOnFill,
  } as React.CSSProperties;
}

function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });
}

// ---------------------------------------------------------------------------
// Direct Surface-Anchored Editorial Map Overlay Layer (Zero Leader Lines)
// ---------------------------------------------------------------------------
interface MapTrendOverlayLayerProps {
  prefix: '2d' | '3d';
  stageSize: { w: number; h: number };
  projectedCards: ProjectedCard[];
  selectedHub: GlobalHub | null;
  highlightedHubIds?: string[];
  lang: Lang;
  onSelectHub: (hub: GlobalHub) => void;
  onPrefetchHub?: (hub: GlobalHub) => void;
}

function formatHubVelocityBadge(
  hub: GlobalHub,
  surgeNewLabel: string
): { label: string; isHot: boolean } {
  const traffic = hub.topTopic?.traffic;
  if (traffic) {
    return { label: `▲ ${traffic}`, isHot: true };
  }
  const vel = hub.velocity;
  if (vel) {
    const sign = vel.deltaPct >= 0 ? '+' : '';
    if (vel.surgeState === 'NEW') {
      return { label: `${surgeNewLabel} ${sign}${vel.deltaPct}%`, isHot: true };
    }
    if (vel.deltaPct >= 18) {
      return { label: `${sign}${vel.deltaPct}%`, isHot: vel.surgeState === 'SURGING' };
    }
  }
  return { label: `${hub.buzzScore}`, isHot: false };
}

const MapTrendOverlayLayer: React.FC<MapTrendOverlayLayerProps> = ({
  prefix,
  stageSize,
  projectedCards,
  selectedHub,
  highlightedHubIds,
  lang,
  onSelectHub,
  onPrefetchHub,
}) => {
  const copy = UI_COPY[lang];
  const [hoveredHubId, setHoveredHubId] = useState<string | null>(null);
  const prefetchTimerRef = useRef<number | null>(null);
  const hlSet = new Set(highlightedHubIds || []);
  const hasThemeHighlight = hlSet.size > 0;

  useEffect(() => {
    return () => {
      if (prefetchTimerRef.current !== null) {
        window.clearTimeout(prefetchTimerRef.current);
      }
    };
  }, []);

  const handleHoverEnter = (hub: GlobalHub) => {
    setHoveredHubId(hub.id);
    if (prefetchTimerRef.current !== null) {
      window.clearTimeout(prefetchTimerRef.current);
      prefetchTimerRef.current = null;
    }
    if (onPrefetchHub) {
      prefetchTimerRef.current = window.setTimeout(() => {
        onPrefetchHub(hub);
        prefetchTimerRef.current = null;
      }, 160);
    }
  };

  const handleHoverLeave = (hubId: string) => {
    if (prefetchTimerRef.current !== null) {
      window.clearTimeout(prefetchTimerRef.current);
      prefetchTimerRef.current = null;
    }
    setHoveredHubId((prev) => (prev === hubId ? null : prev));
  };

  if (stageSize.w <= 0 || projectedCards.length === 0) return null;

  return (
    <div
      className="globe-3d-trend-overlay"
      aria-label={`Live ${prefix.toUpperCase()} global trend overlays`}
    >
      {projectedCards.map((item) => {
        const isSelected = selectedHub?.id === item.hub.id;
        const isHighlighted = hlSet.has(item.hub.id);
        const isHovered = hoveredHubId === item.hub.id;
        const isDimmed = hasThemeHighlight && !isHighlighted && !isSelected;
        const catTheme = CATEGORY_THEME[item.hub.dominantCategory] ?? CATEGORY_THEME.BREAKING;
        const styleVars = getTrendStyleVars(item.hub);
        const top = item.hub.topTopic;
        const mainLabel = top?.translatedLabel || item.hub.topTrendTitle || item.hub.leadHeadline;
        const showDual = hubHasDualLanguage(item.hub);
        const extraPreview = (item.hub.previewTopics || []).slice(1, 3);
        const velBadge = formatHubVelocityBadge(item.hub, copy.surgeNew);
        const anchorClass = item.anchorMode === 'below' ? 'anchor-below' : 'anchor-above';
        const tooltipBelowClass = item.anchorY < 235 ? 'tooltip-below' : '';
        const zVal = isHovered
          ? 52
          : isSelected
            ? 42
            : isHighlighted
              ? 36
              : item.tier === 'SPOTLIGHT'
                ? Math.max(12, 32 - item.rank)
                : Math.max(6, 16 - Math.floor(item.rank / 4));

        const anchorStyle = {
          ...styleVars,
          left: `${item.cx}px`,
          top: `${item.anchorY}px`,
          '--anchor-shift-x': `${item.anchorShiftX.toFixed(1)}px`,
          zIndex: zVal,
        } as React.CSSProperties;

        const dotStyle = {
          left: `${item.gx}px`,
          top: `${item.gy}px`,
          '--trend-color': catTheme.color,
        } as React.CSSProperties;

        if (item.tier === 'COMPACT') {
          return (
            <React.Fragment key={`pill-wrap-${prefix}-${item.hub.id}`}>
              <span
                className={`onmap-epicenter-dot ${isSelected || isHighlighted ? 'is-emphasized' : ''} ${isDimmed ? 'is-dimmed' : ''}`}
                data-hub-id={item.hub.id}
                style={dotStyle}
                aria-hidden="true"
              />
              <button
                type="button"
                data-hub-id={item.hub.id}
                data-anchor-gx={item.gx.toFixed(1)}
                data-anchor-gy={item.gy.toFixed(1)}
                className={`onmap-trend-pill tier-compact ${anchorClass} ${tooltipBelowClass} ${isSelected ? 'selected' : ''} ${isHighlighted ? 'is-highlighted' : ''} ${isDimmed ? 'is-dimmed' : ''}`}
                style={anchorStyle}
                onClick={() => onSelectHub(item.hub)}
                onMouseEnter={() => handleHoverEnter(item.hub)}
                onMouseLeave={() => handleHoverLeave(item.hub.id)}
              >
                <span className="onmap-cat-dot" style={{ background: catTheme.color }} />
                <span className="onmap-pill-cc">{item.hub.countryCode}</span>
                <span className="onmap-pill-city">{item.hub.name}</span>
                <span className="onmap-pill-sep">·</span>
                <span className="onmap-pill-topic">{mainLabel}</span>

                {isHovered && (
                  <div className="onmap-pill-tooltip" role="tooltip">
                    <div className="onmap-pill-tooltip-head">
                      <span>
                        {item.hub.name} ({item.hub.countryCode})
                      </span>
                      <span className={`onmap-velocity-pill ${velBadge.isHot ? 'is-hot' : ''}`}>
                        {velBadge.label}
                      </span>
                    </div>
                    {item.hub.intelligence?.dominantSubDomain && (
                      <div className="onmap-hover-domain">
                        {item.hub.intelligence.dominantSubDomain}
                      </div>
                    )}
                    <div className="onmap-pill-tooltip-title">{mainLabel}</div>
                    {showDual && top && (
                      <div className="onmap-orig-line">
                        <span className="onmap-orig-lang">{top.sourceLang}</span>
                        <span>{top.originalLabel}</span>
                      </div>
                    )}
                    {extraPreview.length > 0 && (
                      <div className="onmap-preview-extra">
                        {extraPreview.map((p, idx) => (
                          <div key={p.id || idx} className="onmap-preview-row">
                            <span className="onmap-preview-num">{copy.rankBadge(idx + 2)}</span>
                            <span className="onmap-preview-text">{p.translatedTitle || p.title}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="onmap-preview-hint">{copy.hoverInspectHint}</div>
                  </div>
                )}
              </button>
            </React.Fragment>
          );
        }

        return (
          <React.Fragment key={`card-wrap-${prefix}-${item.hub.id}`}>
            <span
              className={`onmap-epicenter-dot is-spotlight ${isSelected || isHighlighted ? 'is-emphasized' : ''} ${isDimmed ? 'is-dimmed' : ''}`}
              data-hub-id={item.hub.id}
              style={dotStyle}
              aria-hidden="true"
            />
            <button
              type="button"
              data-hub-id={item.hub.id}
              data-anchor-gx={item.gx.toFixed(1)}
              data-anchor-gy={item.gy.toFixed(1)}
              className={`onmap-trend-card tier-spotlight card-3d-floating ${anchorClass} ${isSelected ? 'selected' : ''} ${isHighlighted ? 'is-highlighted' : ''} ${isDimmed ? 'is-dimmed' : ''}`}
              style={anchorStyle}
              onClick={() => onSelectHub(item.hub)}
              onMouseEnter={() => handleHoverEnter(item.hub)}
              onMouseLeave={() => handleHoverLeave(item.hub.id)}
            >
              <span className="onmap-top-accent" aria-hidden="true" />
              <div className="onmap-card-head">
                <span className="onmap-cat-dot" style={{ background: catTheme.color }} />
                <span className="onmap-city">{item.hub.name}</span>
                <span className="onmap-cc">{item.hub.countryCode}</span>
                <span className={`onmap-velocity-pill ${velBadge.isHot ? 'is-hot' : ''}`}>
                  {velBadge.label}
                </span>
              </div>
              <div className="onmap-trans-line">{mainLabel}</div>
              {showDual && top && (
                <div className="onmap-orig-line">
                  <span className="onmap-orig-lang">{top.sourceLang}</span>
                  <span>{top.originalLabel}</span>
                </div>
              )}
              {isHovered &&
                (extraPreview.length > 0 ||
                  item.hub.keywords.length > 0 ||
                  Boolean(item.hub.intelligence?.dominantSubDomain)) && (
                  <div className="onmap-preview-extra">
                    {item.hub.intelligence?.dominantSubDomain && (
                      <div className="onmap-hover-domain">
                        {item.hub.intelligence.dominantSubDomain}
                      </div>
                    )}
                    {extraPreview.map((p, idx) => (
                      <div key={p.id || idx} className="onmap-preview-row">
                        <span className="onmap-preview-num">{copy.rankBadge(idx + 2)}</span>
                        <span className="onmap-preview-text">{p.translatedTitle || p.title}</span>
                      </div>
                    ))}
                    {item.hub.keywords.length > 0 && (
                      <div className="onmap-preview-kws">
                        {item.hub.keywords.slice(0, 2).map((kw) => (
                          <span key={kw} className="onmap-preview-kw">
                            #{kw}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
            </button>
          </React.Fragment>
        );
      })}
    </div>
  );
};

interface MapDensitySwitcherProps {
  displayDensity: MapDisplayDensity;
  onChange?: (mode: MapDisplayDensity) => void;
  lang: Lang;
}

const MapDensitySwitcher: React.FC<MapDensitySwitcherProps> = ({
  displayDensity,
  onChange,
  lang,
}) => {
  if (!onChange) return null;
  const copy = UI_COPY[lang];
  const modes: Array<{ id: MapDisplayDensity; label: string }> = [
    { id: 'AUTO', label: copy.densityAuto },
    { id: 'COMPACT', label: copy.densityCompact },
    { id: 'MINIMAL', label: copy.densityMinimal },
  ];
  return (
    <div className="map-density-switcher" role="group" aria-label={copy.densityLabel}>
      {modes.map((m) => (
        <button
          key={m.id}
          type="button"
          className={`density-btn ${displayDensity === m.id ? 'active' : ''}`}
          onClick={() => onChange(m.id)}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2D Interactive Natural Earth Vector Map Sub-View (Zero External API)
// ---------------------------------------------------------------------------
interface VectorMap2DProps {
  hubs: GlobalHub[];
  arcs: ResonanceArc[];
  selectedHub: GlobalHub | null;
  onSelectHub: (hub: GlobalHub) => void;
  onPrefetchHub?: (hub: GlobalHub) => void;
  onSelectCountry: (place: AutocompletePrediction) => void;
  monotoneTheme: MonotoneTheme;
  lang: Lang;
  showArcs: boolean;
  rightSidebarOpen?: boolean;
  leftSummaryOpen?: boolean;
  displayDensity?: MapDisplayDensity;
  onChangeDisplayDensity?: (mode: MapDisplayDensity) => void;
  highlightedHubIds?: string[];
  activeThemeKeyword?: string | null;
  cameraCommand: {
    seq: number;
    preset: CameraPreset;
    target?: { lat: number; lng: number };
  };
}

const VectorMap2D: React.FC<VectorMap2DProps> = ({
  hubs,
  arcs,
  selectedHub,
  onSelectHub,
  onPrefetchHub,
  onSelectCountry,
  monotoneTheme,
  lang,
  showArcs,
  rightSidebarOpen = false,
  leftSummaryOpen = false,
  displayDensity = 'AUTO',
  onChangeDisplayDensity,
  highlightedHubIds,
  activeThemeKeyword,
  cameraCommand,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const projectedAnchorsRef = useRef<Array<{ hub: GlobalHub; gx: number; gy: number }>>([]);
  const viewStateRef = useRef({ centerLng: 16, centerLat: 20, zoom: 1.05 });
  const dragRef = useRef<{
    active: boolean;
    x: number;
    y: number;
    downX: number;
    downY: number;
    maxMove: number;
  }>({ active: false, x: 0, y: 0, downX: 0, downY: 0, maxMove: 0 });

  const [renderTick, setRenderTick] = useState(0);
  const [stageSize, setStageSize] = useState({ w: 0, h: 0 });
  const [projectedCards, setProjectedCards] = useState<ProjectedCard[]>([]);
  const [hoverReadout, setHoverReadout] = useState<HoverReadout | null>(null);
  const lastHoverTsRef = useRef<number>(0);

  useEffect(() => {
    if (cameraCommand.seq === 0) return;
    const target = cameraCommand.target ?? selectedHub?.position ?? { lat: 20, lng: 16 };
    if (cameraCommand.preset === 'ORBIT') {
      viewStateRef.current = { centerLng: 16, centerLat: 20, zoom: 1.05 };
    } else if (cameraCommand.preset === 'REGIONAL') {
      viewStateRef.current = { centerLng: target.lng, centerLat: target.lat, zoom: 2.4 };
    } else {
      viewStateRef.current = { centerLng: target.lng, centerLat: target.lat, zoom: 5.2 };
    }
    setRenderTick((t) => t + 1);
  }, [cameraCommand, selectedHub]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const updateSize = () => {
      setStageSize({ w: host.clientWidth, h: host.clientHeight });
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(host);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const { w, h } = stageSize;
    if (!canvas || w < 40 || h < 40) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pal = MAP_PALETTE[monotoneTheme];
    const { centerLng, centerLat, zoom } = viewStateRef.current;
    const baseScale = Math.max(w / (2 * Math.PI), h / Math.PI) * 1.02;
    const scale = baseScale * zoom;

    const proj = geoEquirectangular()
      .scale(scale)
      .rotate([-centerLng, 0])
      .translate([w / 2, h / 2 + (centerLat * Math.PI * scale) / 180]);

    const pathGen = geoPath(proj, ctx);

    // Ocean background
    ctx.fillStyle = pal.ocean;
    ctx.fillRect(0, 0, w, h);

    // Multi-scale graticule (reveal 5° sub-grid when zoomed in)
    if (zoom >= 1.8) {
      ctx.beginPath();
      pathGen(GRATICULE_5);
      ctx.strokeStyle = pal.graticuleFine;
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
    ctx.beginPath();
    pathGen(GRATICULE_10);
    ctx.strokeStyle = pal.graticule;
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Unified 50m land fill + live territory choropleth + crisp coastlines/borders
    ctx.beginPath();
    pathGen(COUNTRIES_LAND_GEO as unknown as GeoPermissibleObjects);
    ctx.fillStyle = pal.land;
    ctx.fill();

    const strokeScale = Math.max(0.72, 1.08 / Math.pow(zoom, 0.22));
    paintCountryChoroplethLayer(
      ctx,
      pathGen,
      monotoneTheme,
      hubs,
      selectedHub?.countryCode,
      highlightedHubIds,
      strokeScale
    );

    // 2D Resonance Arcs: show dynamic theme arcs when a cross-border theme is focused, or all arcs when toggled on
    const themeArcs = buildThemeResonanceArcs(hubs, highlightedHubIds, activeThemeKeyword);
    const effectiveArcs = themeArcs.length > 0 ? themeArcs : showArcs ? arcs : [];
    if (effectiveArcs.length > 0) {
      for (const arc of effectiveArcs) {
        const p1 = proj([arc.from.lng, arc.from.lat]);
        const p2 = proj([arc.to.lng, arc.to.lat]);
        if (!p1 || !p2) continue;
        if (Math.abs(p2[0] - p1[0]) > w * 0.72) continue;
        const theme = CATEGORY_THEME[arc.category] ?? CATEGORY_THEME.BREAKING;
        const midX = (p1[0] + p2[0]) / 2;
        const dist = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
        const midY = (p1[1] + p2[1]) / 2 - Math.min(72, dist * 0.22);

        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]);
        ctx.quadraticCurveTo(midX, midY, p2[0], p2[1]);
        ctx.strokeStyle = theme.color;
        ctx.globalAlpha = themeArcs.length > 0 ? 0.74 : 0.52;
        ctx.lineWidth = themeArcs.length > 0 ? 1.55 : 1.25;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // Project all 196 hubs: draw flush concentric seismic/radar epicenters, then direct-anchored labels
    const rightInset = rightSidebarOpen && w >= 960 ? 438 : 0;
    const rawCandidates: RawProjectedCandidate[] = [];
    const nextAnchors: Array<{ hub: GlobalHub; gx: number; gy: number }> = [];
    const hlSet = new Set(highlightedHubIds || []);

    hubs.forEach((hub, index) => {
      const rank = hub.rank ?? index + 1;
      const pt = proj([hub.position.lng, hub.position.lat]);
      if (!pt) return;
      const [gx, gy] = pt;
      if (gx < -40 || gx > w + 40 || gy < -40 || gy > h + 40) return;

      nextAnchors.push({ hub, gx, gy });

      const catTheme = CATEGORY_THEME[hub.dominantCategory] ?? CATEGORY_THEME.BREAKING;
      const isSelected = selectedHub?.id === hub.id;
      const isHl = hlSet.has(hub.id);
      const isEmphasized = isSelected || isHl;
      const isPrimary = !isEmphasized && rank <= 28;
      const dim = hlSet.size > 0 && !isEmphasized ? 0.34 : 1;

      // Outer soft radar aura
      if (isEmphasized || isPrimary) {
        ctx.beginPath();
        ctx.arc(gx, gy, isEmphasized ? 11 : 7.5, 0, Math.PI * 2);
        ctx.fillStyle = catTheme.color;
        ctx.globalAlpha = (isEmphasized ? 0.16 : 0.09) * dim;
        ctx.fill();
      }

      // Middle hairline target ring
      if (isEmphasized || rank <= 75) {
        ctx.beginPath();
        ctx.arc(gx, gy, isEmphasized ? 6.2 : isPrimary ? 4.4 : 3.6, 0, Math.PI * 2);
        ctx.strokeStyle = isSelected
          ? monotoneTheme === 'DARK'
            ? '#f8fafc'
            : '#0f172a'
          : catTheme.color;
        ctx.globalAlpha = (isEmphasized ? 0.9 : isPrimary ? 0.56 : 0.34) * dim;
        ctx.lineWidth = isEmphasized ? 1.25 : 0.85;
        ctx.stroke();
      }

      // Flush epicenter core dot
      ctx.beginPath();
      ctx.arc(gx, gy, isEmphasized ? 2.8 : isPrimary ? 2.2 : 1.7, 0, Math.PI * 2);
      ctx.fillStyle = catTheme.color;
      ctx.globalAlpha = (isEmphasized ? 1 : 0.86) * dim;
      ctx.fill();

      if (isEmphasized) {
        ctx.beginPath();
        ctx.arc(gx, gy, 1.1, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.95;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      rawCandidates.push({ hub, rank, gx, gy });
    });

    projectedAnchorsRef.current = nextAnchors;

    const zoomT = Math.max(0, Math.min(1, (zoom - 1.0) / 2.6));
    setProjectedCards(
      layoutDirectAnchoredCards(
        rawCandidates,
        w,
        h,
        selectedHub?.id,
        displayDensity,
        zoomT,
        rightInset,
        leftSummaryOpen,
        highlightedHubIds
      )
    );
  }, [
    hubs,
    arcs,
    selectedHub,
    monotoneTheme,
    showArcs,
    rightSidebarOpen,
    leftSummaryOpen,
    displayDensity,
    highlightedHubIds,
    activeThemeKeyword,
    stageSize,
    renderTick,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      active: true,
      x: e.clientX,
      y: e.clientY,
      downX: e.clientX,
      downY: e.clientY,
      maxMove: 0,
    };
    e.currentTarget.style.cursor = 'grabbing';
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.x;
      const dy = e.clientY - dragRef.current.y;
      const moved = Math.hypot(e.clientX - dragRef.current.downX, e.clientY - dragRef.current.downY);
      dragRef.current.x = e.clientX;
      dragRef.current.y = e.clientY;
      if (moved > dragRef.current.maxMove) {
        dragRef.current.maxMove = moved;
      }
      const { zoom } = viewStateRef.current;
      const degPerPx = 360 / Math.max(stageSize.w * zoom, 320);
      viewStateRef.current.centerLng = normalizeLng(viewStateRef.current.centerLng - dx * degPerPx);
      viewStateRef.current.centerLat = clampLat(viewStateRef.current.centerLat + dy * degPerPx);
      setRenderTick((t) => t + 1);
      return;
    }

    const now = performance.now();
    if (now - lastHoverTsRef.current < 45) return;
    lastHoverTsRef.current = now;

    const { w, h } = stageSize;
    if (w < 40 || h < 40) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;

    const { centerLng, centerLat, zoom } = viewStateRef.current;
    const baseScale = Math.max(w / (2 * Math.PI), h / Math.PI) * 1.02;
    const scale = baseScale * zoom;
    const proj = geoEquirectangular()
      .scale(scale)
      .rotate([-centerLng, 0])
      .translate([w / 2, h / 2 + (centerLat * Math.PI * scale) / 180]);

    const inv = proj.invert?.([localX, localY]);
    if (!inv || !Number.isFinite(inv[0]) || !Number.isFinite(inv[1]) || Math.abs(inv[1]) > 85) {
      e.currentTarget.style.cursor = 'grab';
      setHoverReadout((prev) => (prev ? null : prev));
      return;
    }
    const lng = normalizeLng(inv[0]);
    const lat = inv[1];
    const hitCountry = findCountryAtLatLng(lat, lng, lang);
    if (hitCountry) {
      e.currentTarget.style.cursor = 'pointer';
      setHoverReadout((prev) =>
        prev && prev.countryCode === hitCountry.countryCode && Math.abs(prev.lat - lat) < 0.25 && Math.abs(prev.lng - lng) < 0.25
          ? prev
          : { countryName: hitCountry.countryName, countryCode: hitCountry.countryCode, lat, lng }
      );
    } else {
      e.currentTarget.style.cursor = 'grab';
      setHoverReadout((prev) => (prev ? null : prev));
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current.active = false;
    e.currentTarget.style.cursor = 'grab';
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) {
      e.currentTarget.style.cursor = 'grab';
      setHoverReadout(null);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasActive = dragRef.current.active;
    const maxMove = dragRef.current.maxMove;
    dragRef.current.active = false;
    e.currentTarget.style.cursor = 'grab';
    if (!wasActive || maxMove >= 6) return;

    const { w, h } = stageSize;
    if (w < 40 || h < 40) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;

    // 1. Check if user clicked near any of the 73 hubs' ground anchor pinpoints
    let closestHub: GlobalHub | null = null;
    let closestPx = 14;
    for (const item of projectedAnchorsRef.current) {
      const dist = Math.hypot(localX - item.gx, localY - item.gy);
      if (dist <= closestPx) {
        closestPx = dist;
        closestHub = item.hub;
      }
    }
    if (closestHub) {
      onSelectHub(closestHub);
      return;
    }

    // 2. Invert canvas click into geographic [lng, lat]
    const { centerLng, centerLat, zoom } = viewStateRef.current;
    const baseScale = Math.max(w / (2 * Math.PI), h / Math.PI) * 1.02;
    const scale = baseScale * zoom;
    const proj = geoEquirectangular()
      .scale(scale)
      .rotate([-centerLng, 0])
      .translate([w / 2, h / 2 + (centerLat * Math.PI * scale) / 180]);

    const inverted = proj.invert?.([localX, localY]);
    if (!inverted) return;
    const [lng, lat] = inverted;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 85) return;
    dispatchMapLocationTap(lat, normalizeLng(lng), hubs, lang, onSelectHub, onSelectCountry);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const factor = e.deltaY < 0 ? 1.15 : 0.87;
    viewStateRef.current.zoom = Math.max(1.0, Math.min(12.0, viewStateRef.current.zoom * factor));
    setRenderTick((t) => t + 1);
  };

  const hoveredHubMatch = hoverReadout
    ? hubs.find((h) => h.countryCode === hoverReadout.countryCode)
    : null;

  return (
    <div ref={hostRef} className={`map-stage vector-2d-stage theme-${monotoneTheme.toLowerCase()}`}>
      <canvas
        ref={canvasRef}
        className="vector-2d-host"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={handlePointerLeave}
        onWheel={handleWheel}
      />

      <MapTrendOverlayLayer
        prefix="2d"
        stageSize={stageSize}
        projectedCards={projectedCards}
        selectedHub={selectedHub}
        highlightedHubIds={highlightedHubIds}
        lang={lang}
        onSelectHub={onSelectHub}
        onPrefetchHub={onPrefetchHub}
      />

      {hoverReadout && (
        <div className="map-telemetry-pill" aria-live="polite">
          <span className="telemetry-coords">{formatTelemetryCoords(hoverReadout.lat, hoverReadout.lng)}</span>
          <span className="telemetry-sep">·</span>
          <span className="telemetry-country">{hoverReadout.countryName}</span>
          <span className="telemetry-cc">{hoverReadout.countryCode}</span>
          {hoveredHubMatch && (
            <>
              <span className="telemetry-sep">·</span>
              <span className="telemetry-topic">
                #1 {hoveredHubMatch.topTopic?.translatedLabel || hoveredHubMatch.topTrendTitle}
              </span>
            </>
          )}
        </div>
      )}

      <MapDensitySwitcher
        displayDensity={displayDensity}
        onChange={onChangeDisplayDensity}
        lang={lang}
      />
    </div>
  );
};

// ---------------------------------------------------------------------------
// Main Standalone Three.js 3D WebGL Globe + 2D Vector Map Component
// ---------------------------------------------------------------------------
export const Globe3DView: React.FC<Globe3DViewProps> = ({
  hubs,
  arcs,
  selectedHub,
  onSelectHub,
  onPrefetchHub,
  onSelectCountry,
  viewMode,
  monotoneTheme,
  lang,
  onViewModeFallback,
  showArcs,
  isOrbiting,
  rightSidebarOpen = false,
  leftSummaryOpen = false,
  displayDensity = 'AUTO',
  onChangeDisplayDensity,
  highlightedHubIds,
  activeThemeKeyword,
  cameraCommand,
}) => {
  const copy = UI_COPY[lang];

  const containerRef = useRef<HTMLDivElement | null>(null);
  const hubsRef = useRef<GlobalHub[]>(hubs);
  const hubsVersionRef = useRef<number>(0);
  const isOrbitingRef = useRef<boolean>(isOrbiting);
  const rightSidebarOpenRef = useRef<boolean>(rightSidebarOpen);
  const leftSummaryOpenRef = useRef<boolean>(leftSummaryOpen);
  const displayDensityRef = useRef<MapDisplayDensity>(displayDensity);
  const highlightedHubIdsRef = useRef<string[] | undefined>(highlightedHubIds);
  const selectedHubIdRef = useRef<string | undefined>(selectedHub?.id);
  const onSelectHubRef = useRef(onSelectHub);
  const onSelectCountryRef = useRef(onSelectCountry);
  const langRef = useRef<Lang>(lang);
  hubsRef.current = hubs;
  isOrbitingRef.current = isOrbiting;
  rightSidebarOpenRef.current = rightSidebarOpen;
  leftSummaryOpenRef.current = leftSummaryOpen;
  displayDensityRef.current = displayDensity;
  highlightedHubIdsRef.current = highlightedHubIds;
  selectedHubIdRef.current = selectedHub?.id;
  onSelectHubRef.current = onSelectHub;
  onSelectCountryRef.current = onSelectCountry;
  langRef.current = lang;

  useEffect(() => {
    hubsVersionRef.current += 1;
  }, [hubs]);

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    earthMesh: THREE.Mesh;
    earthMaterial: THREE.MeshPhongMaterial;
    earthCanvas: HTMLCanvasElement;
    earthTexture: THREE.CanvasTexture;
    choroplethSig: string;
    coastlineMaterial: THREE.LineBasicMaterial;
    borderMaterial: THREE.LineBasicMaterial;
    selectedBorderGroup: THREE.Group;
    selectedBorderSig: string;
    atmosphereMaterial: THREE.MeshBasicMaterial;
    ambientLight: THREE.AmbientLight;
    dirLight: THREE.DirectionalLight;
    stars: THREE.Points;
    overlaysGroup: THREE.Group;
    pulseRings: PulseRippleEntry[];
  } | null>(null);

  const camStateRef = useRef({
    lat: 25.0,
    lng: 122.0,
    distance: 278,
    velLat: 0,
    velLng: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    anim: null as null | {
      startMs: number;
      durationMs: number;
      fromLat: number;
      fromLng: number;
      fromDist: number;
      toLat: number;
      dLng: number;
      toDist: number;
    },
  });

  const [is3DReady, setIs3DReady] = useState(false);
  const [projectedCards, setProjectedCards] = useState<ProjectedCard[]>([]);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [hoverReadout, setHoverReadout] = useState<HoverReadout | null>(null);

  // Mount Three.js WebGL 3D Globe
  useEffect(() => {
    if (viewMode !== '3D' || !containerRef.current) return;
    const host = containerRef.current;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch {
      onViewModeFallback();
      return undefined;
    }

    const w = Math.max(host.clientWidth, 320);
    const h = Math.max(host.clientHeight, 320);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const pal = MAP_PALETTE[monotoneTheme];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(pal.bgHex);

    const camera = new THREE.PerspectiveCamera(38, w / h, 1, 1600);

    const ambientLight = new THREE.AmbientLight(0xffffff, pal.ambientIntensity);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xe2e8f0, pal.dirIntensity);
    dirLight.position.set(220, 140, 260);
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0x94a3b8, 0.35);
    rimLight.position.set(-220, -100, -180);
    scene.add(rimLight);

    // Subtle background starfield (quiet spatial depth in Slate mode)
    const starPositions = new Float32Array(700 * 3);
    for (let i = 0; i < 700; i++) {
      const r = 460 + Math.random() * 440;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeom = new THREE.BufferGeometry();
    starGeom.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0x94a3b8,
      size: 1.1,
      transparent: true,
      opacity: monotoneTheme === 'DARK' ? 0.15 : 0,
    });
    const stars = new THREE.Points(starGeom, starMat);
    scene.add(stars);

    // 4K Live Choropleth Cartographic Earth Sphere (4096×2048 + Mipmaps + Max Anisotropy)
    const initialSelCc = selectedHub?.countryCode || '';
    const earthCanvas = document.createElement('canvas');
    earthCanvas.width = 4096;
    earthCanvas.height = 2048;
    paintSignalEarthCanvas(
      earthCanvas,
      monotoneTheme,
      hubsRef.current,
      initialSelCc || undefined,
      highlightedHubIdsRef.current
    );
    const initialChoroplethSig = computeChoroplethSig(
      monotoneTheme,
      initialSelCc,
      highlightedHubIdsRef.current,
      hubsRef.current
    );
    const earthTexture = new THREE.CanvasTexture(earthCanvas);
    earthTexture.colorSpace = THREE.SRGBColorSpace;
    earthTexture.generateMipmaps = true;
    earthTexture.minFilter = THREE.LinearMipmapLinearFilter;
    earthTexture.magFilter = THREE.LinearFilter;
    earthTexture.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
    earthTexture.needsUpdate = true;

    const earthGeom = new THREE.SphereGeometry(EARTH_RADIUS, 144, 96);
    const earthMaterial = new THREE.MeshPhongMaterial({
      map: earthTexture,
      shininess: 8,
      specular: new THREE.Color(0x1e293b),
    });
    const earthMesh = new THREE.Mesh(earthGeom, earthMaterial);
    scene.add(earthMesh);

    // True Infinite-Resolution 3D GPU Vector Coastlines & Sovereign Borders (50m Natural Earth)
    const coastlineGeom = buildSphericalLineSegmentsGeometry(
      COASTLINES_MESH.coordinates as number[][][],
      EARTH_RADIUS + 0.075,
      1.8
    );
    const coastlineMaterial = new THREE.LineBasicMaterial({
      color: pal.coastlineHex,
      transparent: true,
      opacity: pal.coastlineOpacity,
      depthWrite: false,
    });
    const coastlineLines = new THREE.LineSegments(coastlineGeom, coastlineMaterial);
    scene.add(coastlineLines);

    const borderGeom = buildSphericalLineSegmentsGeometry(
      BORDERS_MESH.coordinates as number[][][],
      EARTH_RADIUS + 0.085,
      2.0
    );
    const borderMaterial = new THREE.LineBasicMaterial({
      color: pal.bordersHex,
      transparent: true,
      opacity: pal.bordersOpacity,
      depthWrite: false,
    });
    const borderLines = new THREE.LineSegments(borderGeom, borderMaterial);
    scene.add(borderLines);

    const selectedBorderGroup = new THREE.Group();
    scene.add(selectedBorderGroup);

    // Subtle Atmosphere Rim Halo
    const atmoGeom = new THREE.SphereGeometry(EARTH_RADIUS * 1.036, 72, 54);
    const atmosphereMaterial = new THREE.MeshBasicMaterial({
      color: pal.atmosphere,
      side: THREE.BackSide,
      transparent: true,
      opacity: pal.atmosphereOpacity,
    });
    const atmoMesh = new THREE.Mesh(atmoGeom, atmosphereMaterial);
    scene.add(atmoMesh);

    // Surface-Flush 3D Overlays Group (Seismic Radar Epicenters & Geodesic Resonance Arcs)
    const overlaysGroup = new THREE.Group();
    scene.add(overlaysGroup);

    sceneRefs.current = {
      scene,
      camera,
      renderer,
      earthMesh,
      earthMaterial,
      earthCanvas,
      earthTexture,
      choroplethSig: initialChoroplethSig,
      coastlineMaterial,
      borderMaterial,
      selectedBorderGroup,
      selectedBorderSig: '',
      atmosphereMaterial,
      ambientLight,
      dirLight,
      stars,
      overlaysGroup,
      pulseRings: [],
    };
    setStageSize({ w, h });
    setIs3DReady(true);

    // Pointer Drag, Hover Telemetry, Tap-to-Select Country/Epicenter & Wheel Zoom Controls
    const domEl = renderer.domElement;
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let downMs = 0;
    let maxMove = 0;
    let lastHoverTs = 0;

    const onPointerDown = (e: PointerEvent) => {
      camStateRef.current.dragging = true;
      camStateRef.current.anim = null;
      camStateRef.current.velLat = 0;
      camStateRef.current.velLng = 0;
      camStateRef.current.lastX = e.clientX;
      camStateRef.current.lastY = e.clientY;
      downX = e.clientX;
      downY = e.clientY;
      downMs = performance.now();
      maxMove = 0;
      domEl.style.cursor = 'grabbing';
      domEl.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (camStateRef.current.dragging) {
        const dx = e.clientX - camStateRef.current.lastX;
        const dy = e.clientY - camStateRef.current.lastY;
        camStateRef.current.lastX = e.clientX;
        camStateRef.current.lastY = e.clientY;

        const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (moved > maxMove) maxMove = moved;

        const zoomFactor = (camStateRef.current.distance - 105) / 180;
        const scale = 0.24 * Math.max(0.32, zoomFactor);
        const dLng = -dx * scale;
        const dLat = dy * scale;
        camStateRef.current.lng = normalizeLng(camStateRef.current.lng + dLng);
        camStateRef.current.lat = clampLat(camStateRef.current.lat + dLat);
        camStateRef.current.velLng = dLng * 0.45;
        camStateRef.current.velLat = dLat * 0.45;
        return;
      }

      const now = performance.now();
      if (now - lastHoverTs < 45) return;
      lastHoverTs = now;

      const rect = domEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      raycaster.setFromCamera(pointerNdc, camera);

      const earthHits = raycaster.intersectObject(earthMesh, false);
      const earthDist = earthHits[0]?.distance ?? Infinity;

      const overlayHits = raycaster.intersectObjects(overlaysGroup.children, false);
      for (const hit of overlayHits) {
        const hitHubId = hit.object.userData?.hubId;
        if (typeof hitHubId === 'string' && hit.distance <= earthDist + 2) {
          const matched = hubsRef.current.find((h) => h.id === hitHubId);
          if (matched) {
            domEl.style.cursor = 'pointer';
            setHoverReadout((prev) =>
              prev && prev.countryCode === matched.countryCode && prev.countryName === matched.name
                ? prev
                : {
                    countryName: matched.name,
                    countryCode: matched.countryCode,
                    lat: matched.position.lat,
                    lng: matched.position.lng,
                  }
            );
            return;
          }
        }
      }

      if (earthHits.length > 0) {
        const { lat, lng } = vec3ToLatLng(earthHits[0].point);
        const country = findCountryAtLatLng(lat, lng, langRef.current);
        if (country) {
          domEl.style.cursor = 'pointer';
          setHoverReadout((prev) =>
            prev &&
            prev.countryCode === country.countryCode &&
            Math.abs(prev.lat - lat) < 0.25 &&
            Math.abs(prev.lng - lng) < 0.25
              ? prev
              : { countryName: country.countryName, countryCode: country.countryCode, lat, lng }
          );
          return;
        }
      }

      domEl.style.cursor = 'grab';
      setHoverReadout((prev) => (prev ? null : prev));
    };

    const onPointerCancel = () => {
      camStateRef.current.dragging = false;
      domEl.style.cursor = 'grab';
    };

    const onPointerLeave = () => {
      if (!camStateRef.current.dragging) {
        domEl.style.cursor = 'grab';
        setHoverReadout(null);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const wasDragging = camStateRef.current.dragging;
      camStateRef.current.dragging = false;
      domEl.style.cursor = 'grab';
      if (!wasDragging) return;
      if (maxMove >= 6 || performance.now() - downMs >= 550) return;

      const rect = domEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      raycaster.setFromCamera(pointerNdc, camera);

      // 1. Intersect Earth sphere first for front-hemisphere occlusion distance
      const earthHits = raycaster.intersectObject(earthMesh, false);
      const earthDist = earthHits[0]?.distance ?? Infinity;

      // 2. Check clickable surface-flush epicenter targets on the visible hemisphere
      const overlayHits = raycaster.intersectObjects(overlaysGroup.children, false);
      for (const hit of overlayHits) {
        const hitHubId = hit.object.userData?.hubId;
        if (typeof hitHubId === 'string' && hit.distance <= earthDist + 2) {
          const matched = hubsRef.current.find((h) => h.id === hitHubId);
          if (matched) {
            onSelectHubRef.current(matched);
            return;
          }
        }
      }

      // 3. Otherwise map click point on Earth sphere to (lat, lng) and pick country or hub
      if (earthHits.length > 0) {
        const { lat, lng } = vec3ToLatLng(earthHits[0].point);
        dispatchMapLocationTap(
          lat,
          lng,
          hubsRef.current,
          langRef.current,
          onSelectHubRef.current,
          onSelectCountryRef.current
        );
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camStateRef.current.anim = null;
      const step = e.deltaY * 0.14;
      camStateRef.current.distance = Math.max(114, Math.min(370, camStateRef.current.distance + step));
    };

    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('pointercancel', onPointerCancel);
    domEl.addEventListener('pointerleave', onPointerLeave);
    domEl.addEventListener('wheel', onWheel, { passive: false });

    const ro = new ResizeObserver(() => {
      const nw = Math.max(host.clientWidth, 40);
      const nh = Math.max(host.clientHeight, 40);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      setStageSize((prev) => (prev.w === nw && prev.h === nh ? prev : { w: nw, h: nh }));
    });
    ro.observe(host);

    // Real-Time Animation & Surface-Anchored Card Projection Loop
    let rafId = 0;
    let lastTime = performance.now();
    let lastProjSig = '';
    const tempVec = new THREE.Vector3();
    const camPos = new THREE.Vector3();
    const toCamDir = new THREE.Vector3();

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const st = camStateRef.current;

      if (st.anim) {
        const elapsed = now - st.anim.startMs;
        const t = Math.min(1, elapsed / st.anim.durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        st.lat = st.anim.fromLat + (st.anim.toLat - st.anim.fromLat) * eased;
        st.lng = normalizeLng(st.anim.fromLng + st.anim.dLng * eased);
        st.distance = st.anim.fromDist + (st.anim.toDist - st.anim.fromDist) * eased;
        if (t >= 1) {
          st.anim = null;
        }
      } else if (!st.dragging) {
        if (isOrbitingRef.current) {
          st.lng = normalizeLng(st.lng + dt * 7.5);
        } else if (Math.abs(st.velLng) > 0.004 || Math.abs(st.velLat) > 0.004) {
          st.lng = normalizeLng(st.lng + st.velLng);
          st.lat = clampLat(st.lat + st.velLat);
          st.velLng *= 0.9;
          st.velLat *= 0.9;
        }
      }

      // Update camera position & directional headlight
      camPos.copy(latLngToVec3(st.lat, st.lng, st.distance));
      camera.position.copy(camPos);
      camera.up.set(0, 1, 0);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();

      dirLight.position.copy(camPos).add(new THREE.Vector3(60, 80, 40));

      // Organic expanding seismic radar ripples lying flush on the Earth surface
      const rings = sceneRefs.current?.pulseRings ?? [];
      if (rings.length > 0) {
        for (const pr of rings) {
          const phase = (now * 0.00052 + pr.phaseOffset) % 1;
          const sc = 0.85 + phase * 1.65;
          pr.mesh.scale.set(sc, sc, 1);
          (pr.mesh.material as THREE.MeshBasicMaterial).opacity =
            pr.baseOpacity * (1 - phase) * (1 - phase * 0.4);
        }
      }

      renderer.render(scene, camera);

      // Recompute 2D screen positions of direct-anchored topic labels only when camera/state changes
      const curW = host.clientWidth;
      const curH = host.clientHeight;
      const curHubs = hubsRef.current;
      const sidebarFlag = rightSidebarOpenRef.current ? 1 : 0;
      const summaryFlag = leftSummaryOpenRef.current ? 1 : 0;
      const densityVal = displayDensityRef.current;
      const hlSig = (highlightedHubIdsRef.current || []).join(',');
      const selId = selectedHubIdRef.current ?? '';
      const sig = `${st.lat.toFixed(3)}|${st.lng.toFixed(3)}|${st.distance.toFixed(1)}|${curW}x${curH}|sb=${sidebarFlag}|ls=${summaryFlag}|dn=${densityVal}|hl=${hlSig}|sel=${selId}|hv=${hubsVersionRef.current}|n=${curHubs.length}`;

      if (sig !== lastProjSig && curW >= 40 && curH >= 40) {
        lastProjSig = sig;
        const rightInset = rightSidebarOpenRef.current && curW >= 960 ? 438 : 0;
        const visible: RawProjectedCandidate[] = [];

        curHubs.forEach((hub, index) => {
          const rank = hub.rank ?? index + 1;
          const surface = latLngToVec3(hub.position.lat, hub.position.lng, EARTH_RADIUS + 0.24);
          const normal = surface.clone().normalize();
          toCamDir.copy(camPos).sub(surface).normalize();

          // Hide back-hemisphere and extreme-limb hubs cleanly so flags stay squarely on the globe face
          if (normal.dot(toCamDir) < 0.2) return;

          tempVec.copy(surface).project(camera);
          if (tempVec.z > 1) return;
          const gx = ((tempVec.x + 1) / 2) * curW;
          const gy = ((1 - tempVec.y) / 2) * curH;
          if (gx < -40 || gx > curW + 40 || gy < -40 || gy > curH + 40) return;

          visible.push({ hub, rank, gx, gy });
        });

        const zoomT = Math.max(0, Math.min(1, (295 - st.distance) / 165));
        setProjectedCards(
          layoutDirectAnchoredCards(
            visible,
            curW,
            curH,
            selectedHubIdRef.current,
            displayDensityRef.current,
            zoomT,
            rightInset,
            leftSummaryOpenRef.current,
            highlightedHubIdsRef.current
          )
        );
      }

      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('pointermove', onPointerMove);
      domEl.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('pointercancel', onPointerCancel);
      domEl.removeEventListener('pointerleave', onPointerLeave);
      domEl.removeEventListener('wheel', onWheel);

      disposeObject3D(overlaysGroup);
      disposeObject3D(selectedBorderGroup);
      coastlineGeom.dispose();
      coastlineMaterial.dispose();
      borderGeom.dispose();
      borderMaterial.dispose();
      earthTexture.dispose();
      earthGeom.dispose();
      earthMaterial.dispose();
      atmoGeom.dispose();
      atmosphereMaterial.dispose();
      starGeom.dispose();
      starMat.dispose();
      renderer.dispose();
      sceneRefs.current = null;
      setIs3DReady(false);
      setProjectedCards([]);
      setHoverReadout(null);
    };
  }, [viewMode, onViewModeFallback]);

  // Dynamically repaint 4K choropleth & update 3D GPU vector borders on theme/selection changes
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || viewMode !== '3D' || !is3DReady) return;

    const pal = MAP_PALETTE[monotoneTheme];
    refs.scene.background = new THREE.Color(pal.bgHex);
    refs.atmosphereMaterial.color.setHex(pal.atmosphere);
    refs.atmosphereMaterial.opacity = pal.atmosphereOpacity;
    refs.ambientLight.intensity = pal.ambientIntensity;
    refs.dirLight.intensity = pal.dirIntensity;
    (refs.stars.material as THREE.PointsMaterial).opacity = monotoneTheme === 'DARK' ? 0.15 : 0;
    refs.coastlineMaterial.color.setHex(pal.coastlineHex);
    refs.coastlineMaterial.opacity = pal.coastlineOpacity;
    refs.borderMaterial.color.setHex(pal.bordersHex);
    refs.borderMaterial.opacity = pal.bordersOpacity;

    const selCc = selectedHub?.countryCode || '';
    const nextSelBorderSig = `${monotoneTheme}|${selCc}`;
    if (nextSelBorderSig !== refs.selectedBorderSig) {
      refs.selectedBorderSig = nextSelBorderSig;
      while (refs.selectedBorderGroup.children.length > 0) {
        const child = refs.selectedBorderGroup.children[0];
        refs.selectedBorderGroup.remove(child);
        disposeObject3D(child);
      }
      if (selCc) {
        const featEntry = getCountryFeatureByIso2(selCc);
        if (featEntry) {
          const rings = extractFeatureRings(featEntry.feature);
          if (rings.length > 0) {
            const selGeom = buildSphericalLineSegmentsGeometry(rings, EARTH_RADIUS + 0.13, 1.4);
            const selMat = new THREE.LineBasicMaterial({
              color: pal.selectedOutlineHex,
              transparent: true,
              opacity: 0.9,
              depthWrite: false,
            });
            refs.selectedBorderGroup.add(new THREE.LineSegments(selGeom, selMat));
          }
        }
      }
    }

    const nextSig = computeChoroplethSig(monotoneTheme, selCc, highlightedHubIds, hubs);
    if (nextSig !== refs.choroplethSig) {
      refs.choroplethSig = nextSig;
      paintSignalEarthCanvas(
        refs.earthCanvas,
        monotoneTheme,
        hubs,
        selectedHub?.countryCode,
        highlightedHubIds
      );
      refs.earthTexture.needsUpdate = true;
    }
  }, [monotoneTheme, hubs, selectedHub?.countryCode, highlightedHubIds, viewMode, is3DReady]);

  // Smooth Camera Flights (ORBIT / REGIONAL / CITY_3D)
  useEffect(() => {
    if (viewMode !== '3D' || !is3DReady || cameraCommand.seq === 0) return;
    const target = cameraCommand.target ?? selectedHub?.position ?? { lat: 25.0, lng: 122.0 };
    const distByPreset: Record<CameraPreset, number> = {
      ORBIT: 278,
      REGIONAL: 190,
      CITY_3D: 128,
    };
    const durByPreset: Record<CameraPreset, number> = {
      ORBIT: 1050,
      REGIONAL: 950,
      CITY_3D: 1100,
    };

    const st = camStateRef.current;
    st.velLat = 0;
    st.velLng = 0;
    st.anim = {
      startMs: performance.now(),
      durationMs: durByPreset[cameraCommand.preset],
      fromLat: st.lat,
      fromLng: st.lng,
      fromDist: st.distance,
      toLat: clampLat(target.lat),
      dLng: shortestLngDelta(st.lng, target.lng),
      toDist: distByPreset[cameraCommand.preset],
    };
  }, [cameraCommand, viewMode, is3DReady, selectedHub]);

  // Rebuild Surface-Flush Seismic/Radar Epicenter Nodes & Geodesic Resonance Arcs (Zero Protruding 3D Bars)
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || viewMode !== '3D' || !is3DReady) return;

    const { overlaysGroup } = refs;
    while (overlaysGroup.children.length > 0) {
      const child = overlaysGroup.children[0];
      overlaysGroup.remove(child);
      disposeObject3D(child);
    }

    const pulseRings: PulseRippleEntry[] = [];
    const zAxis = new THREE.Vector3(0, 0, 1);
    const hlSet = new Set(highlightedHubIds || []);

    // 1. Geodesic Resonance Arcs: show dynamic theme arcs when a cross-border theme is active, else honor showArcs
    const themeArcs = buildThemeResonanceArcs(hubs, highlightedHubIds, activeThemeKeyword);
    const effectiveArcs = themeArcs.length > 0 ? themeArcs : showArcs ? arcs : [];
    if (effectiveArcs.length > 0) {
      const isThemeMode = themeArcs.length > 0;
      for (const arc of effectiveArcs) {
        const theme = CATEGORY_THEME[arc.category] ?? CATEGORY_THEME.BREAKING;
        const pts = buildSphericalArcPoints(arc.from, arc.to, 48);
        const curve = new THREE.CatmullRomCurve3(pts);
        const tubeGeom = new THREE.TubeGeometry(curve, 48, isThemeMode ? 0.28 : 0.22, 8, false);
        const tubeMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(theme.color),
          transparent: true,
          opacity: isThemeMode ? 0.88 : 0.72,
        });
        overlaysGroup.add(new THREE.Mesh(tubeGeom, tubeMat));
      }
    }

    // 2. Surface-Flush Tangent Seismic/Radar Epicenters (Zero 3D Cylinders / Zero Protruding Bars)
    hubs.forEach((hub, idx) => {
      const rank = hub.rank ?? idx + 1;
      const isSelected = selectedHub?.id === hub.id;
      const isHighlighted = hlSet.has(hub.id);
      const isEmphasized = isSelected || isHighlighted;
      const isPrimary = !isEmphasized && rank <= 36;
      const isSecondary = !isEmphasized && rank > 80;
      const dimFactor = hlSet.size > 0 && !isEmphasized ? 0.32 : 1;

      const theme = CATEGORY_THEME[hub.dominantCategory] ?? CATEGORY_THEME.BREAKING;
      const accentColor = new THREE.Color(theme.color);
      const ringColor = new THREE.Color(isSelected ? '#ffffff' : theme.color);
      const normal = latLngToVec3(hub.position.lat, hub.position.lng, 1).normalize();
      const tangentQuat = new THREE.Quaternion().setFromUnitVectors(zAxis, normal);

      // (a) Soft tangent ground aura disc for emphasized and top primary hubs
      if (isEmphasized || isPrimary) {
        const auraGeom = new THREE.CircleGeometry(isEmphasized ? 1.85 : 1.25, 24);
        const auraMat = new THREE.MeshBasicMaterial({
          color: accentColor,
          transparent: true,
          opacity: (isEmphasized ? 0.22 : 0.13) * dimFactor,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const auraMesh = new THREE.Mesh(auraGeom, auraMat);
        auraMesh.position.copy(normal).multiplyScalar(EARTH_RADIUS + 0.16);
        auraMesh.quaternion.copy(tangentQuat);
        overlaysGroup.add(auraMesh);
      }

      // (b) Crisp outer cartographic hairline target ring
      if (isEmphasized || !isSecondary) {
        const ringGeom = new THREE.RingGeometry(
          isEmphasized ? 1.08 : isPrimary ? 0.74 : 0.5,
          isEmphasized ? 1.34 : isPrimary ? 0.92 : 0.64,
          28
        );
        const ringMat = new THREE.MeshBasicMaterial({
          color: ringColor,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: (isEmphasized ? 0.94 : isPrimary ? 0.72 : 0.46) * dimFactor,
          depthWrite: false,
        });
        const ringMesh = new THREE.Mesh(ringGeom, ringMat);
        ringMesh.userData = { hubId: hub.id };
        ringMesh.position.copy(normal).multiplyScalar(EARTH_RADIUS + 0.19);
        ringMesh.quaternion.copy(tangentQuat);
        overlaysGroup.add(ringMesh);
      }

      // (c) Flush core epicenter disc
      const coreRadius = isEmphasized ? 0.56 : isPrimary ? 0.38 : isSecondary ? 0.22 : 0.3;
      const coreGeom = new THREE.CircleGeometry(coreRadius, 18);
      const coreMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: (isEmphasized ? 1 : 0.9) * dimFactor,
        side: THREE.DoubleSide,
      });
      const coreMesh = new THREE.Mesh(coreGeom, coreMat);
      coreMesh.userData = { hubId: hub.id };
      coreMesh.position.copy(normal).multiplyScalar(EARTH_RADIUS + 0.21);
      coreMesh.quaternion.copy(tangentQuat);
      overlaysGroup.add(coreMesh);

      if (isEmphasized) {
        const bullseyeGeom = new THREE.CircleGeometry(0.22, 14);
        const bullseyeMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          side: THREE.DoubleSide,
        });
        const bullseyeMesh = new THREE.Mesh(bullseyeGeom, bullseyeMat);
        bullseyeMesh.userData = { hubId: hub.id };
        bullseyeMesh.position.copy(normal).multiplyScalar(EARTH_RADIUS + 0.23);
        bullseyeMesh.quaternion.copy(tangentQuat);
        overlaysGroup.add(bullseyeMesh);
      }

      // (d) Animated expanding seismic radar ripple ring (top 28 + emphasized epicenters)
      if (isEmphasized || rank <= 28) {
        const baseOp = (isEmphasized ? 0.75 : 0.52) * dimFactor;
        const rippleGeom = new THREE.RingGeometry(0.82, 1.02, 28);
        const rippleMat = new THREE.MeshBasicMaterial({
          color: accentColor,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: baseOp,
          depthWrite: false,
        });
        const rippleMesh = new THREE.Mesh(rippleGeom, rippleMat);
        rippleMesh.position.copy(normal).multiplyScalar(EARTH_RADIUS + 0.22);
        rippleMesh.quaternion.copy(tangentQuat);
        overlaysGroup.add(rippleMesh);
        pulseRings.push({
          mesh: rippleMesh,
          baseOpacity: baseOp,
          phaseOffset: (idx * 0.19) % 1,
        });
      }

      // (e) Flush wide invisible surface raycast hit-disc for effortless clicking
      const hitGeom = new THREE.CircleGeometry(isSecondary ? 1.35 : 1.85, 12);
      const hitMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const hitMesh = new THREE.Mesh(hitGeom, hitMat);
      hitMesh.userData = { hubId: hub.id };
      hitMesh.position.copy(normal).multiplyScalar(EARTH_RADIUS + 0.25);
      hitMesh.quaternion.copy(tangentQuat);
      overlaysGroup.add(hitMesh);
    });

    refs.pulseRings = pulseRings;
  }, [hubs, arcs, selectedHub, showArcs, highlightedHubIds, activeThemeKeyword, viewMode, is3DReady]);

  if (viewMode === '2D') {
    return (
      <VectorMap2D
        hubs={hubs}
        arcs={arcs}
        selectedHub={selectedHub}
        onSelectHub={onSelectHub}
        onPrefetchHub={onPrefetchHub}
        onSelectCountry={onSelectCountry}
        monotoneTheme={monotoneTheme}
        lang={lang}
        showArcs={showArcs}
        rightSidebarOpen={rightSidebarOpen}
        leftSummaryOpen={leftSummaryOpen}
        displayDensity={displayDensity}
        onChangeDisplayDensity={onChangeDisplayDensity}
        highlightedHubIds={highlightedHubIds}
        activeThemeKeyword={activeThemeKeyword}
        cameraCommand={cameraCommand}
      />
    );
  }

  const hoveredHubMatch = hoverReadout
    ? hubs.find((h) => h.countryCode === hoverReadout.countryCode)
    : null;

  return (
    <div className={`map-stage monotone-3d-stage theme-${monotoneTheme.toLowerCase()}`}>
      {/* Standalone Three.js WebGL 3D Globe (4K Choropleth + Infinite-Res 50m 3D GPU Vector Borders) */}
      <div ref={containerRef} className="webgl-globe-host" />

      {/* Shared 3-Tier Editorial Topic Overlay (Spotlight Cards + Compact Capsules + Hover Previews) */}
      {is3DReady && (
        <MapTrendOverlayLayer
          prefix="3d"
          stageSize={stageSize}
          projectedCards={projectedCards}
          selectedHub={selectedHub}
          highlightedHubIds={highlightedHubIds}
          lang={lang}
          onSelectHub={onSelectHub}
          onPrefetchHub={onPrefetchHub}
        />
      )}

      {hoverReadout && (
        <div className="map-telemetry-pill" aria-live="polite">
          <span className="telemetry-coords">{formatTelemetryCoords(hoverReadout.lat, hoverReadout.lng)}</span>
          <span className="telemetry-sep">·</span>
          <span className="telemetry-country">{hoverReadout.countryName}</span>
          <span className="telemetry-cc">{hoverReadout.countryCode}</span>
          {hoveredHubMatch && (
            <>
              <span className="telemetry-sep">·</span>
              <span className="telemetry-topic">
                #1 {hoveredHubMatch.topTopic?.translatedLabel || hoveredHubMatch.topTrendTitle}
              </span>
            </>
          )}
        </div>
      )}

      <MapDensitySwitcher
        displayDensity={displayDensity}
        onChange={onChangeDisplayDensity}
        lang={lang}
      />

      {!is3DReady && (
        <div className="globe-loading-overlay">
          <div className="pulse-ring" />
          <span>{copy.globeLoading}</span>
        </div>
      )}
    </div>
  );
};
