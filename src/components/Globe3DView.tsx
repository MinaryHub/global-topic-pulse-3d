import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { geoEquirectangular, geoGraticule10, geoPath, type GeoPermissibleObjects } from 'd3-geo';
import * as topojson from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import countriesAtlas from 'world-atlas/countries-110m.json';
import landAtlas from 'world-atlas/land-110m.json';
import { CATEGORY_THEME, UI_COPY } from '../i18n';
import { findCountryAtLatLng, getCountryFeatureByIso2 } from '../countryGeo';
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
  cy: number;
}

// ---------------------------------------------------------------------------
// Decoded Natural Earth 110m Vector Geography (Zero External API / Key-Free)
// ---------------------------------------------------------------------------
const landTopology = landAtlas as unknown as Topology<{ land: GeometryCollection }>;
const countriesTopology = countriesAtlas as unknown as Topology<{ countries: GeometryCollection }>;

const LAND_GEO = topojson.feature(landTopology, landTopology.objects.land);
const BORDERS_GEO = topojson.mesh(
  countriesTopology,
  countriesTopology.objects.countries,
  (a, b) => a !== b
);
const GRATICULE_GEO = geoGraticule10();

const MAP_PALETTE: Record<
  MonotoneTheme,
  {
    bgHex: number;
    bgCss: string;
    ocean: string;
    graticule: string;
    land: string;
    coastline: string;
    borders: string;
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
    graticule: 'rgba(148, 163, 184, 0.045)',
    land: '#1a1f29',
    coastline: 'rgba(156, 168, 186, 0.34)',
    borders: 'rgba(148, 163, 184, 0.16)',
    atmosphere: 0x475569,
    atmosphereOpacity: 0.14,
    ambientIntensity: 1.65,
    dirIntensity: 1.05,
  },
  SILVER: {
    bgHex: 0xe3e6eb,
    bgCss: '#e3e6eb',
    ocean: '#dde1e7',
    graticule: 'rgba(71, 85, 105, 0.05)',
    land: '#f6f6f3',
    coastline: 'rgba(71, 85, 105, 0.36)',
    borders: 'rgba(100, 116, 139, 0.22)',
    atmosphere: 0x94a3b8,
    atmosphereOpacity: 0.15,
    ambientIntensity: 1.9,
    dirIntensity: 0.78,
  },
};

const EARTH_RADIUS = 100;
const earthTextureCache: Partial<Record<MonotoneTheme, THREE.CanvasTexture>> = {};

function getEarthTexture(theme: MonotoneTheme): THREE.CanvasTexture {
  const existing = earthTextureCache[theme];
  if (existing) return existing;

  const width = 2048;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const pal = MAP_PALETTE[theme];
    const proj = geoEquirectangular().fitSize([width, height], { type: 'Sphere' });
    const pathGen = geoPath(proj, ctx);

    // Ocean base
    ctx.fillStyle = pal.ocean;
    ctx.fillRect(0, 0, width, height);

    // Subtle lat/lng graticule
    ctx.beginPath();
    pathGen(GRATICULE_GEO);
    ctx.strokeStyle = pal.graticule;
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Continents & islands
    ctx.beginPath();
    pathGen(LAND_GEO as unknown as GeoPermissibleObjects);
    ctx.fillStyle = pal.land;
    ctx.fill();
    ctx.strokeStyle = pal.coastline;
    ctx.lineWidth = 0.95;
    ctx.stroke();

    // Internal country borders
    ctx.beginPath();
    pathGen(BORDERS_GEO as unknown as GeoPermissibleObjects);
    ctx.strokeStyle = pal.borders;
    ctx.lineWidth = 0.65;
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  earthTextureCache[theme] = texture;
  return texture;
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
    const r = EARTH_RADIUS + 0.35 + Math.sin(Math.PI * t) * peakLift;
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

function selectDeclutteredCards(
  candidates: ProjectedCard[],
  selectedId: string | undefined,
  density: MapDisplayDensity,
  zoomT: number,
  width: number,
  highlightedHubIds?: string[],
  availWidth = width
): ProjectedCard[] {
  if (candidates.length === 0) return [];
  const hlSet = new Set(highlightedHubIds || []);
  const corridorScale = width < 640 ? 1 : Math.max(0.45, Math.min(1, availWidth / 1180));

  if (density === 'MINIMAL') {
    const kept: ProjectedCard[] = [];
    for (const item of candidates) {
      const isSelected = Boolean(selectedId && item.hub.id === selectedId);
      const isCustom = item.hub.region === 'CUSTOM';
      if (isSelected || isCustom || (hlSet.has(item.hub.id) && kept.length < 4)) {
        kept.push({ ...item, tier: 'SPOTLIGHT' });
      }
    }
    return kept;
  }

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

  if (density === 'COMPACT') {
    const maxCards = width < 640 ? 11 : Math.max(10, Math.round(26 * corridorScale));
    const minDist = width < 640 ? 64 : 42;
    const minDistSq = minDist * minDist;
    const accepted: ProjectedCard[] = [];
    for (const item of sorted) {
      const isSelected = Boolean(selectedId && item.hub.id === selectedId);
      const isCustom = item.hub.region === 'CUSTOM';
      if (!isSelected && !isCustom && accepted.length >= maxCards) break;
      if (!isSelected && !isCustom) {
        let tooClose = false;
        for (const acc of accepted) {
          const dx = item.gx - acc.gx;
          const dy = item.gy - acc.gy;
          if (dx * dx + dy * dy < minDistSq) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;
      }
      accepted.push({ ...item, tier: isSelected || isCustom ? 'SPOTLIGHT' : 'COMPACT' });
    }
    return accepted;
  }

  // AUTO (Smart 3-Tier Hierarchy: Pass 1 Spotlight Cards + Pass 2 Compact Capsules)
  const rawBaseSpot = width < 640 ? Math.round(3 + zoomT * 2) : Math.round((6 + zoomT * 5) * corridorScale);
  const baseSpot = Math.max(width < 640 ? 3 : 4, rawBaseSpot);
  const maxSpot = hlSet.size > 0 ? Math.max(baseSpot, Math.min(8, hlSet.size + 2)) : baseSpot;
  const spotMinDist = width < 640 ? 112 - zoomT * 30 : 96 - zoomT * 32;
  const spotMinDistSq = spotMinDist * spotMinDist;

  const accepted: ProjectedCard[] = [];
  const acceptedIds = new Set<string>();

  for (const item of sorted) {
    const isSelected = Boolean(selectedId && item.hub.id === selectedId);
    const isCustom = item.hub.region === 'CUSTOM';
    const isHl = hlSet.has(item.hub.id);
    if (!isSelected && !isCustom && accepted.length >= maxSpot) break;
    if (!isSelected && !isCustom) {
      const distThreshSq = isHl ? spotMinDistSq * 0.55 : spotMinDistSq;
      let tooClose = false;
      for (const acc of accepted) {
        const dx = item.gx - acc.gx;
        const dy = item.gy - acc.gy;
        if (dx * dx + dy * dy < distThreshSq) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;
    }
    accepted.push({ ...item, tier: 'SPOTLIGHT' });
    acceptedIds.add(item.hub.id);
  }

  const maxCompact =
    width < 640 ? Math.round(5 + zoomT * 4) : Math.max(6, Math.round((13 + zoomT * 10) * corridorScale));
  const pillMinDist = width < 640 ? 68 - zoomT * 20 : 46 - zoomT * 18;
  const pillMinDistSq = pillMinDist * pillMinDist;
  let compactCount = 0;

  for (const item of sorted) {
    if (compactCount >= maxCompact) break;
    if (acceptedIds.has(item.hub.id)) continue;
    let tooClose = false;
    for (const acc of accepted) {
      const dx = item.gx - acc.gx;
      const dy = item.gy - acc.gy;
      if (dx * dx + dy * dy < pillMinDistSq) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;
    accepted.push({ ...item, tier: 'COMPACT' });
    acceptedIds.add(item.hub.id);
    compactCount += 1;
  }

  return accepted;
}

function getCardDims(tier: 'SPOTLIGHT' | 'COMPACT', width: number): { w: number; h: number } {
  if (tier === 'COMPACT') {
    return width < 640 ? { w: 152, h: 28 } : { w: 196, h: 30 };
  }
  return width < 640 ? { w: 172, h: 82 } : { w: 202, h: 86 };
}

function repelProjectedCards(
  items: ProjectedCard[],
  width: number,
  height: number,
  rightInset = 0,
  leftSummaryOpen = false,
  selectedId?: string
): ProjectedCard[] {
  const topBound = width < 640 ? 196 : 86;
  const bottomBound = height - 86;
  const avoidTopLeft = leftSummaryOpen && width >= 960;
  const summaryBottomPx = width <= 1180 ? 542 : 518;
  const summaryRightPx = 362;

  const clampAndAvoid = (item: ProjectedCard) => {
    const dim = getCardDims(item.tier, width);
    const minX = dim.w / 2 + 12;
    const maxX = Math.max(minX + 40, width - rightInset - dim.w / 2 - 12);
    const minY = topBound + dim.h / 2 - 14;
    const maxY = Math.max(minY + 40, bottomBound - dim.h / 2 + 12);

    item.cx = Math.min(Math.max(item.cx, minX), maxX);
    item.cy = Math.min(Math.max(item.cy, minY), maxY);

    if (avoidTopLeft) {
      const safeRight = summaryRightPx + dim.w / 2;
      const safeBottom = summaryBottomPx + dim.h / 2;
      if (item.cx < safeRight && item.cy < safeBottom) {
        const dxPush = safeRight - item.cx;
        const dyPush = safeBottom - item.cy;
        if (dxPush <= dyPush && safeRight <= maxX) {
          item.cx = safeRight;
        } else if (safeBottom <= maxY) {
          item.cy = safeBottom;
        } else {
          item.cx = Math.min(safeRight, maxX);
        }
      }
      item.cx = Math.min(Math.max(item.cx, minX), maxX);
      item.cy = Math.min(Math.max(item.cy, minY), maxY);
    }
  };

  for (let iter = 0; iter < 16; iter++) {
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        const dimA = getCardDims(a.tier, width);
        const dimB = getCardDims(b.tier, width);
        const reqX = (dimA.w + dimB.w) / 2 + 6;
        const reqY = (dimA.h + dimB.h) / 2 + 6;
        const dx = b.cx - a.cx;
        const dy = b.cy - a.cy;
        const overlapX = reqX - Math.abs(dx);
        const overlapY = reqY - Math.abs(dy);
        if (overlapX > 0 && overlapY > 0) {
          if (overlapY <= overlapX) {
            const push = (overlapY / 2 + 1.5) * (dy >= 0 ? 1 : -1);
            a.cy -= push;
            b.cy += push;
          } else {
            const push = (overlapX / 2 + 1.5) * (dx >= 0 ? 1 : -1);
            a.cx -= push;
            b.cx += push;
          }
        }
      }
    }
    for (const item of items) {
      clampAndAvoid(item);
    }
  }

  // Post-repulsion guaranteed zero-overlap filter (dropped cards still remain clickable via 3D/2D beacons)
  const prioritized = [...items].sort((a, b) => {
    const aPinned = (selectedId && a.hub.id === selectedId) || a.hub.region === 'CUSTOM' ? 0 : 1;
    const bPinned = (selectedId && b.hub.id === selectedId) || b.hub.region === 'CUSTOM' ? 0 : 1;
    if (aPinned !== bPinned) return aPinned - bPinned;
    const aTier = a.tier === 'SPOTLIGHT' ? 0 : 1;
    const bTier = b.tier === 'SPOTLIGHT' ? 0 : 1;
    if (aTier !== bTier) return aTier - bTier;
    return a.rank - b.rank;
  });

  const kept: ProjectedCard[] = [];
  const keptRects: Array<{ l: number; t: number; r: number; b: number }> = [];

  for (const item of prioritized) {
    const isPinned = Boolean(selectedId && item.hub.id === selectedId) || item.hub.region === 'CUSTOM';
    const dim = getCardDims(item.tier, width);
    const l = item.cx - dim.w / 2;
    const r = item.cx + dim.w / 2;
    const t = item.cy - dim.h / 2;
    const b = item.cy + dim.h / 2;

    if (!isPinned) {
      if (avoidTopLeft && l < summaryRightPx - 1 && t < summaryBottomPx - 1) {
        continue;
      }
      let collides = false;
      for (const kr of keptRects) {
        const ox = Math.min(r, kr.r) - Math.max(l, kr.l);
        const oy = Math.min(b, kr.b) - Math.max(t, kr.t);
        if (ox > 2 && oy > 2) {
          collides = true;
          break;
        }
      }
      if (collides) continue;
    }

    kept.push(item);
    keptRects.push({ l, t, r, b });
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
// Shared 3-Tier Map Overlay Layer (Leader SVG + Spotlight Cards + Compact Capsules + Hover Preview)
// ---------------------------------------------------------------------------
interface MapTrendOverlayLayerProps {
  prefix: '2d' | '3d';
  stageSize: { w: number; h: number };
  projectedCards: ProjectedCard[];
  selectedHub: GlobalHub | null;
  highlightedHubIds?: string[];
  lang: Lang;
  onSelectHub: (hub: GlobalHub) => void;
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
}) => {
  const copy = UI_COPY[lang];
  const [hoveredHubId, setHoveredHubId] = useState<string | null>(null);
  const hlSet = new Set(highlightedHubIds || []);
  const hasThemeHighlight = hlSet.size > 0;

  if (stageSize.w <= 0 || projectedCards.length === 0) return null;

  return (
    <div
      className="globe-3d-trend-overlay"
      aria-label={`Live ${prefix.toUpperCase()} global trend overlays`}
    >
      <svg
        className="globe-leader-svg"
        width={stageSize.w}
        height={stageSize.h}
        viewBox={`0 0 ${stageSize.w} ${stageSize.h}`}
      >
        {projectedCards.map((item) => {
          const theme = CATEGORY_THEME[item.hub.dominantCategory] ?? CATEGORY_THEME.BREAKING;
          const isSelected = selectedHub?.id === item.hub.id;
          const isHighlighted = hlSet.has(item.hub.id);
          const isHovered = hoveredHubId === item.hub.id;
          const isDimmed = hasThemeHighlight && !isHighlighted && !isSelected && !isHovered;
          const lineOpacity = isSelected || isHighlighted || isHovered ? 0.85 : isDimmed ? 0.14 : item.tier === 'SPOTLIGHT' ? 0.42 : 0.28;
          return (
            <g key={`leader-${prefix}-${item.hub.id}`}>
              <line
                x1={item.gx}
                y1={item.gy}
                x2={item.cx}
                y2={item.cy}
                stroke={theme.color}
                strokeOpacity={lineOpacity}
                strokeWidth={isSelected || isHighlighted ? 1.4 : 0.95}
              />
              <circle
                cx={item.gx}
                cy={item.gy}
                r={isSelected || isHighlighted ? 7 : item.tier === 'SPOTLIGHT' ? 5.5 : 4.2}
                fill="none"
                stroke={theme.color}
                strokeOpacity={isDimmed ? 0.2 : isSelected || isHighlighted ? 0.88 : 0.46}
                strokeWidth="1"
              />
              <circle
                cx={item.gx}
                cy={item.gy}
                r={isSelected || isHighlighted ? 3.2 : item.tier === 'SPOTLIGHT' ? 2.4 : 2}
                fill={theme.color}
                fillOpacity={isDimmed ? 0.35 : 0.95}
              />
            </g>
          );
        })}
      </svg>

      {projectedCards.map((item) => {
        const isSelected = selectedHub?.id === item.hub.id;
        const isHighlighted = hlSet.has(item.hub.id);
        const isHovered = hoveredHubId === item.hub.id;
        const isDimmed = hasThemeHighlight && !isHighlighted && !isSelected;
        const catTheme = CATEGORY_THEME[item.hub.dominantCategory] ?? CATEGORY_THEME.BREAKING;
        const styleVars = getTrendStyleVars(item.hub);
        const top = item.hub.topTopic;
        const mainLabel = top?.translatedLabel || item.hub.topTrendTitle || item.hub.leadHeadline;
        const showDual = Boolean(
          top?.isTranslated &&
            top.originalLabel &&
            top.translatedLabel &&
            top.originalLabel !== top.translatedLabel
        );
        const extraPreview = (item.hub.previewTopics || []).slice(1, 3);
        const velBadge = formatHubVelocityBadge(item.hub, copy.surgeNew);
        const zVal = isHovered ? 52 : isSelected ? 42 : isHighlighted ? 36 : item.tier === 'SPOTLIGHT' ? Math.max(12, 32 - item.rank) : Math.max(2, 14 - Math.floor(item.rank / 4));

        if (item.tier === 'COMPACT') {
          return (
            <button
              key={`pill-${prefix}-${item.hub.id}`}
              type="button"
              className={`onmap-trend-pill tier-compact ${isSelected ? 'selected' : ''} ${isHighlighted ? 'is-highlighted' : ''} ${isDimmed ? 'is-dimmed' : ''}`}
              style={{
                ...styleVars,
                left: `${item.cx}px`,
                top: `${item.cy}px`,
                zIndex: zVal,
              }}
              onClick={() => onSelectHub(item.hub)}
              onMouseEnter={() => setHoveredHubId(item.hub.id)}
              onMouseLeave={() => setHoveredHubId((prev) => (prev === item.hub.id ? null : prev))}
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
          );
        }

        return (
          <button
            key={`card-${prefix}-${item.hub.id}`}
            type="button"
            className={`onmap-trend-card tier-spotlight card-3d-floating ${isSelected ? 'selected' : ''} ${isHighlighted ? 'is-highlighted' : ''} ${isDimmed ? 'is-dimmed' : ''}`}
            style={{
              ...styleVars,
              left: `${item.cx}px`,
              top: `${item.cy}px`,
              zIndex: zVal,
            }}
            onClick={() => onSelectHub(item.hub)}
            onMouseEnter={() => setHoveredHubId(item.hub.id)}
            onMouseLeave={() => setHoveredHubId((prev) => (prev === item.hub.id ? null : prev))}
          >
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
            {isHovered && (extraPreview.length > 0 || item.hub.keywords.length > 0) && (
              <div className="onmap-preview-extra">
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
      viewStateRef.current = { centerLng: target.lng, centerLat: target.lat, zoom: 2.3 };
    } else {
      viewStateRef.current = { centerLng: target.lng, centerLat: target.lat, zoom: 4.2 };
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

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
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

    // Subtle graticule
    ctx.beginPath();
    pathGen(GRATICULE_GEO);
    ctx.strokeStyle = pal.graticule;
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Land & coastlines
    ctx.beginPath();
    pathGen(LAND_GEO as unknown as GeoPermissibleObjects);
    ctx.fillStyle = pal.land;
    ctx.fill();
    ctx.strokeStyle = pal.coastline;
    ctx.lineWidth = 0.95;
    ctx.stroke();

    // Country borders
    ctx.beginPath();
    pathGen(BORDERS_GEO as unknown as GeoPermissibleObjects);
    ctx.strokeStyle = pal.borders;
    ctx.lineWidth = 0.65;
    ctx.stroke();

    // Subtle highlight for currently selected country
    if (selectedHub?.countryCode) {
      const selectedFeat = getCountryFeatureByIso2(selectedHub.countryCode);
      if (selectedFeat) {
        ctx.beginPath();
        pathGen(selectedFeat.feature);
        ctx.fillStyle = monotoneTheme === 'DARK' ? 'rgba(255, 255, 255, 0.055)' : 'rgba(15, 23, 42, 0.05)';
        ctx.fill();
        ctx.strokeStyle = monotoneTheme === 'DARK' ? 'rgba(255, 255, 255, 0.24)' : 'rgba(15, 23, 42, 0.28)';
        ctx.lineWidth = 1.15;
        ctx.stroke();
      }
    }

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

    // Project all 73 hubs: draw precision pinpoints for every hub, then 3-tier declutter
    const rightInset = rightSidebarOpen && w >= 960 ? 434 : 0;
    const marginX = w < 640 ? 90 : 112;
    const maxRight = Math.max(marginX + 60, w - rightInset - marginX);
    const topBound = w < 640 ? 196 : 86;
    const bottomBound = h - 86;
    const nextCards: ProjectedCard[] = [];
    const nextAnchors: Array<{ hub: GlobalHub; gx: number; gy: number }> = [];
    const hlSet = new Set(highlightedHubIds || []);

    hubs.forEach((hub, index) => {
      const pt = proj([hub.position.lng, hub.position.lat]);
      if (!pt) return;
      const [gx, gy] = pt;
      if (gx < -100 || gx > w + 100 || gy < -100 || gy > h + 100) return;

      nextAnchors.push({ hub, gx, gy });

      const catTheme = CATEGORY_THEME[hub.dominantCategory] ?? CATEGORY_THEME.BREAKING;
      const isSelected = selectedHub?.id === hub.id;
      const isHl = hlSet.has(hub.id);
      ctx.beginPath();
      ctx.arc(gx, gy, isSelected || isHl ? 6.5 : 4.8, 0, Math.PI * 2);
      ctx.strokeStyle = catTheme.color;
      ctx.globalAlpha = isSelected || isHl ? 0.85 : 0.36;
      ctx.lineWidth = isSelected || isHl ? 1.3 : 0.9;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(gx, gy, isSelected || isHl ? 3.2 : 2.3, 0, Math.PI * 2);
      ctx.fillStyle = catTheme.color;
      ctx.globalAlpha = isSelected || isHl ? 1 : 0.86;
      ctx.fill();
      ctx.globalAlpha = 1;

      nextCards.push({
        hub,
        rank: hub.rank ?? index + 1,
        tier: 'SPOTLIGHT',
        gx,
        gy,
        cx: Math.min(Math.max(gx, marginX), maxRight),
        cy: Math.min(Math.max(gy - 36, topBound), bottomBound),
      });
    });

    projectedAnchorsRef.current = nextAnchors;

    const zoomT = Math.max(0, Math.min(1, (zoom - 1.0) / 2.6));
    const availW = Math.max(260, w - rightInset - (leftSummaryOpen && w >= 960 ? 340 : 0));
    const decluttered = selectDeclutteredCards(
      nextCards,
      selectedHub?.id,
      displayDensity,
      zoomT,
      w,
      highlightedHubIds,
      availW
    );

    setProjectedCards(
      repelProjectedCards(decluttered, w, h, rightInset, leftSummaryOpen, selectedHub?.id)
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
    viewStateRef.current.zoom = Math.max(1.0, Math.min(8.0, viewStateRef.current.zoom * factor));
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
    atmosphereMaterial: THREE.MeshBasicMaterial;
    ambientLight: THREE.AmbientLight;
    dirLight: THREE.DirectionalLight;
    stars: THREE.Points;
    overlaysGroup: THREE.Group;
    pulseRings: THREE.Mesh[];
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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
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

    // Simple-Tone Earth Sphere
    const earthGeom = new THREE.SphereGeometry(EARTH_RADIUS, 96, 64);
    const earthMaterial = new THREE.MeshPhongMaterial({
      map: getEarthTexture(monotoneTheme),
      shininess: 8,
      specular: new THREE.Color(0x1e293b),
    });
    const earthMesh = new THREE.Mesh(earthGeom, earthMaterial);
    scene.add(earthMesh);

    // Subtle Atmosphere Rim Halo
    const atmoGeom = new THREE.SphereGeometry(EARTH_RADIUS * 1.036, 64, 48);
    const atmosphereMaterial = new THREE.MeshBasicMaterial({
      color: pal.atmosphere,
      side: THREE.BackSide,
      transparent: true,
      opacity: pal.atmosphereOpacity,
    });
    const atmoMesh = new THREE.Mesh(atmoGeom, atmosphereMaterial);
    scene.add(atmoMesh);

    // Precision 3D Overlays Group (Needle Beacons, Resonance Arcs, Ground Target Rings)
    const overlaysGroup = new THREE.Group();
    scene.add(overlaysGroup);

    sceneRefs.current = {
      scene,
      camera,
      renderer,
      earthMesh,
      earthMaterial,
      atmosphereMaterial,
      ambientLight,
      dirLight,
      stars,
      overlaysGroup,
      pulseRings: [],
    };
    setStageSize({ w, h });
    setIs3DReady(true);

    // Pointer Drag, Hover Telemetry, Tap-to-Select Country/Beacon & Wheel Zoom Controls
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

      // 2. Check clickable 3D hub beacons & ring targets on the visible hemisphere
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
      camStateRef.current.distance = Math.max(130, Math.min(370, camStateRef.current.distance + step));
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

    // Real-Time Animation & 3D-to-2D Card Projection Loop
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

      // Gentle ambient pulse on surface target rings
      const rings = sceneRefs.current?.pulseRings ?? [];
      if (rings.length > 0) {
        const pulse = 1 + 0.1 * Math.sin(now * 0.0028);
        for (const r of rings) {
          r.scale.set(pulse, pulse, 1);
        }
      }

      renderer.render(scene, camera);

      // Recompute 2D screen positions of 3-tier topic markers only when camera/viewport/sidebar/density/theme/hubs change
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
        const rightInset = rightSidebarOpenRef.current && curW >= 960 ? 434 : 0;
        const marginX = curW < 640 ? 90 : 112;
        const maxRight = Math.max(marginX + 60, curW - rightInset - marginX);
        const topBound = curW < 640 ? 196 : 86;
        const bottomBound = curH - 86;
        const visible: ProjectedCard[] = [];

        curHubs.forEach((hub, index) => {
          const rank = hub.rank ?? index + 1;
          const surface = latLngToVec3(hub.position.lat, hub.position.lng, EARTH_RADIUS + 0.4);
          const normal = surface.clone().normalize();
          toCamDir.copy(camPos).sub(surface).normalize();

          // Hide back-hemisphere hubs cleanly behind the horizon
          if (normal.dot(toCamDir) < 0.13) return;

          tempVec.copy(surface).project(camera);
          if (tempVec.z > 1) return;
          const gx = ((tempVec.x + 1) / 2) * curW;
          const gy = ((1 - tempVec.y) / 2) * curH;
          if (gx < -110 || gx > curW + 110 || gy < -110 || gy > curH + 110) return;

          const stemH = 3.2 + (hub.buzzScore / 100) * 8.5;
          const elev = latLngToVec3(hub.position.lat, hub.position.lng, EARTH_RADIUS + stemH + 5);
          tempVec.copy(elev).project(camera);
          const ex = ((tempVec.x + 1) / 2) * curW;
          const ey = ((1 - tempVec.y) / 2) * curH;

          visible.push({
            hub,
            rank,
            tier: 'SPOTLIGHT',
            gx,
            gy,
            cx: Math.min(Math.max(ex, marginX), maxRight),
            cy: Math.min(Math.max(ey - 22, topBound), bottomBound),
          });
        });

        const zoomT = Math.max(0, Math.min(1, (295 - st.distance) / 150));
        const availW = Math.max(
          260,
          curW - rightInset - (leftSummaryOpenRef.current && curW >= 960 ? 340 : 0)
        );
        const decluttered = selectDeclutteredCards(
          visible,
          selectedHubIdRef.current,
          displayDensityRef.current,
          zoomT,
          curW,
          highlightedHubIdsRef.current,
          availW
        );

        setProjectedCards(
          repelProjectedCards(
            decluttered,
            curW,
            curH,
            rightInset,
            leftSummaryOpenRef.current,
            selectedHubIdRef.current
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

  // Dynamically switch simple map tone (Slate / Paper) without remounting WebGL scene
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || viewMode !== '3D') return;
    const pal = MAP_PALETTE[monotoneTheme];
    refs.scene.background = new THREE.Color(pal.bgHex);
    refs.earthMaterial.map = getEarthTexture(monotoneTheme);
    refs.earthMaterial.needsUpdate = true;
    refs.atmosphereMaterial.color.setHex(pal.atmosphere);
    refs.atmosphereMaterial.opacity = pal.atmosphereOpacity;
    refs.ambientLight.intensity = pal.ambientIntensity;
    refs.dirLight.intensity = pal.dirIntensity;
    (refs.stars.material as THREE.PointsMaterial).opacity = monotoneTheme === 'DARK' ? 0.15 : 0;
  }, [monotoneTheme, viewMode]);

  // Smooth Camera Flights (ORBIT / REGIONAL / CITY_3D)
  useEffect(() => {
    if (viewMode !== '3D' || !is3DReady || cameraCommand.seq === 0) return;
    const target = cameraCommand.target ?? selectedHub?.position ?? { lat: 25.0, lng: 122.0 };
    const distByPreset: Record<CameraPreset, number> = {
      ORBIT: 278,
      REGIONAL: 196,
      CITY_3D: 140,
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

  // Rebuild Vivid 3D Pillars, Ground Ring Beacons & Geodesic Resonance Arcs (incl. Dynamic Theme Arcs)
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || viewMode !== '3D' || !is3DReady) return;

    const { overlaysGroup } = refs;
    while (overlaysGroup.children.length > 0) {
      const child = overlaysGroup.children[0];
      overlaysGroup.remove(child);
      disposeObject3D(child);
    }

    const pulseRings: THREE.Mesh[] = [];
    const upVec = new THREE.Vector3(0, 1, 0);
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

    // 2. Precision 3D Needle Beacons, Invisible Wide Hit Cylinders & Ground Target Rings (Tiered for 196 Hubs)
    hubs.forEach((hub, idx) => {
      const rank = hub.rank ?? idx + 1;
      const isSelected = selectedHub?.id === hub.id;
      const isHighlighted = hlSet.has(hub.id);
      const isEmphasized = isSelected || isHighlighted;
      const isSecondary = !isEmphasized && rank > 65;
      const theme = CATEGORY_THEME[hub.dominantCategory] ?? CATEGORY_THEME.BREAKING;
      const tipColor = new THREE.Color(isSelected ? '#ffffff' : theme.color);
      const accentColor = new THREE.Color(theme.color);

      const normal = latLngToVec3(hub.position.lat, hub.position.lng, 1).normalize();
      const stemH =
        (isSecondary ? 2.1 + (hub.buzzScore / 100) * 4.2 : 3.2 + (hub.buzzScore / 100) * 8.5) +
        (isHighlighted ? 2.2 : 0);

      // Slender smooth precision stem
      const stemRadius = isEmphasized ? 0.22 : isSecondary ? 0.095 : 0.14;
      const stemGeom = new THREE.CylinderGeometry(stemRadius, stemRadius, stemH, 10);
      const stemMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: isEmphasized ? 0.96 : hlSet.size > 0 ? 0.28 : isSecondary ? 0.62 : 0.84,
      });
      const stemMesh = new THREE.Mesh(stemGeom, stemMat);
      stemMesh.userData = { hubId: hub.id };
      stemMesh.position.copy(normal).multiplyScalar(EARTH_RADIUS + stemH / 2);
      stemMesh.quaternion.setFromUnitVectors(upVec, normal);
      overlaysGroup.add(stemMesh);

      // Invisible wide raycast hit cylinder (opacity: 0, NOT visible: false so Raycaster hits it)
      const hitRadius = isSecondary ? 0.95 : 1.3;
      const hitGeom = new THREE.CylinderGeometry(hitRadius, hitRadius, stemH + 2, 6);
      const hitMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const hitMesh = new THREE.Mesh(hitGeom, hitMat);
      hitMesh.userData = { hubId: hub.id };
      hitMesh.position.copy(normal).multiplyScalar(EARTH_RADIUS + (stemH + 2) / 2);
      hitMesh.quaternion.setFromUnitVectors(upVec, normal);
      overlaysGroup.add(hitMesh);

      // Crisp pinpoint tip sphere
      const capRadius = isEmphasized ? 0.62 : isSecondary ? 0.28 : 0.4;
      const capGeom = new THREE.SphereGeometry(capRadius, 12, 12);
      const capMat = new THREE.MeshBasicMaterial({ color: tipColor });
      const capMesh = new THREE.Mesh(capGeom, capMat);
      capMesh.userData = { hubId: hub.id };
      capMesh.position.copy(normal).multiplyScalar(EARTH_RADIUS + stemH + 0.22);
      overlaysGroup.add(capMesh);

      // Delicate ground target ring
      const ringGeom = new THREE.RingGeometry(
        isEmphasized ? 1.05 : isSecondary ? 0.44 : 0.65,
        isEmphasized ? 1.36 : isSecondary ? 0.6 : 0.86,
        24
      );
      const ringMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: isEmphasized ? 0.92 : hlSet.size > 0 ? 0.22 : isSecondary ? 0.4 : 0.56,
      });
      const ringMesh = new THREE.Mesh(ringGeom, ringMat);
      ringMesh.userData = { hubId: hub.id };
      ringMesh.position.copy(normal).multiplyScalar(EARTH_RADIUS + 0.34);
      ringMesh.quaternion.setFromUnitVectors(zAxis, normal);
      overlaysGroup.add(ringMesh);
      if (isEmphasized || rank <= 48) {
        pulseRings.push(ringMesh);
      }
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
      {/* Standalone Three.js WebGL 3D Globe (Editorial Cartographic Tone + Precision Needle Beacons) */}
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
