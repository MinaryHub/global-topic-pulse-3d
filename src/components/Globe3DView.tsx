import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { geoEquirectangular, geoGraticule10, geoPath, type GeoPermissibleObjects } from 'd3-geo';
import * as topojson from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import countriesAtlas from 'world-atlas/countries-110m.json';
import landAtlas from 'world-atlas/land-110m.json';
import { CATEGORY_THEME, UI_COPY } from '../i18n';
import { findCountryAtLatLng } from '../countryGeo';
import type {
  AutocompletePrediction,
  GlobalHub,
  Lang,
  MonotoneTheme,
  ResonanceArc,
} from '../types';

export type CameraPreset = 'ORBIT' | 'REGIONAL' | 'CITY_3D';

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
  cameraCommand: {
    seq: number;
    preset: CameraPreset;
    target?: { lat: number; lng: number };
  };
}

interface ProjectedCard {
  hub: GlobalHub;
  rank: number;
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
    bgHex: 0x070b12,
    bgCss: '#070b12',
    ocean: '#0c1424',
    graticule: 'rgba(148, 163, 184, 0.085)',
    land: '#1e2c42',
    coastline: 'rgba(94, 122, 162, 0.72)',
    borders: 'rgba(64, 86, 120, 0.75)',
    atmosphere: 0x64748b,
    atmosphereOpacity: 0.22,
    ambientIntensity: 1.55,
    dirIntensity: 1.15,
  },
  SILVER: {
    bgHex: 0xdce3ed,
    bgCss: '#dce3ed',
    ocean: '#cfd9e6',
    graticule: 'rgba(71, 85, 105, 0.095)',
    land: '#f5f8fc',
    coastline: 'rgba(128, 146, 170, 0.78)',
    borders: 'rgba(170, 184, 204, 0.85)',
    atmosphere: 0x94a3b8,
    atmosphereOpacity: 0.24,
    ambientIntensity: 1.85,
    dirIntensity: 0.85,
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
    ctx.lineWidth = 1;
    ctx.stroke();

    // Continents & islands
    ctx.beginPath();
    pathGen(LAND_GEO as unknown as GeoPermissibleObjects);
    ctx.fillStyle = pal.land;
    ctx.fill();
    ctx.strokeStyle = pal.coastline;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Internal country borders
    ctx.beginPath();
    pathGen(BORDERS_GEO as unknown as GeoPermissibleObjects);
    ctx.strokeStyle = pal.borders;
    ctx.lineWidth = 0.85;
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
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

function repelProjectedCards(
  items: ProjectedCard[],
  width: number,
  height: number,
  rightInset = 0
): ProjectedCard[] {
  const marginX = width < 640 ? 92 : 112;
  const maxRight = Math.max(marginX + 60, width - rightInset - marginX);
  const topBound = width < 640 ? 228 : 94;
  const bottomBound = height - 78;
  const boxW = width < 640 ? 168 : 196;
  const boxH = 74;

  for (let iter = 0; iter < 6; iter++) {
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        const dx = b.cx - a.cx;
        const dy = b.cy - a.cy;
        const overlapX = boxW - Math.abs(dx);
        const overlapY = boxH - Math.abs(dy);
        if (overlapX > 0 && overlapY > 0) {
          if (overlapY <= overlapX) {
            const push = (overlapY / 2 + 2) * (dy >= 0 ? 1 : -1);
            a.cy -= push;
            b.cy += push;
          } else {
            const push = (overlapX / 2 + 2) * (dx >= 0 ? 1 : -1);
            a.cx -= push;
            b.cx += push;
          }
        }
      }
    }
    for (const item of items) {
      item.cx = Math.min(Math.max(item.cx, marginX), maxRight);
      item.cy = Math.min(Math.max(item.cy, topBound), bottomBound);
    }
  }
  return items;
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
  cameraCommand,
}) => {
  const copy = UI_COPY[lang];
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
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
    ctx.lineWidth = 1;
    ctx.stroke();

    // Land & coastlines
    ctx.beginPath();
    pathGen(LAND_GEO as unknown as GeoPermissibleObjects);
    ctx.fillStyle = pal.land;
    ctx.fill();
    ctx.strokeStyle = pal.coastline;
    ctx.lineWidth = 1.15;
    ctx.stroke();

    // Country borders
    ctx.beginPath();
    pathGen(BORDERS_GEO as unknown as GeoPermissibleObjects);
    ctx.strokeStyle = pal.borders;
    ctx.lineWidth = 0.75;
    ctx.stroke();

    // Vivid 2D Resonance Arcs (Hidden by default; shown only when toggled on)
    if (showArcs) {
      for (const arc of arcs) {
        const p1 = proj([arc.from.lng, arc.from.lat]);
        const p2 = proj([arc.to.lng, arc.to.lat]);
        if (!p1 || !p2) continue;
        if (Math.abs(p2[0] - p1[0]) > w * 0.65) continue;
        const theme = CATEGORY_THEME[arc.category] ?? CATEGORY_THEME.BREAKING;
        const midX = (p1[0] + p2[0]) / 2;
        const dist = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
        const midY = (p1[1] + p2[1]) / 2 - Math.min(72, dist * 0.22);

        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]);
        ctx.quadraticCurveTo(midX, midY, p2[0], p2[1]);
        ctx.strokeStyle = theme.color;
        ctx.globalAlpha = 0.62;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // Project hubs for vivid Top-1 on-map trend cards
    const rightInset = rightSidebarOpen && w >= 960 ? 434 : 0;
    const marginX = w < 640 ? 92 : 112;
    const maxRight = Math.max(marginX + 60, w - rightInset - marginX);
    const topBound = w < 640 ? 228 : 94;
    const bottomBound = h - 78;
    const nextCards: ProjectedCard[] = [];

    hubs.forEach((hub, index) => {
      const pt = proj([hub.position.lng, hub.position.lat]);
      if (!pt) return;
      const [gx, gy] = pt;
      if (gx < -100 || gx > w + 100 || gy < -100 || gy > h + 100) return;
      nextCards.push({
        hub,
        rank: hub.rank ?? index + 1,
        gx,
        gy,
        cx: Math.min(Math.max(gx, marginX), maxRight),
        cy: Math.min(Math.max(gy - 42, topBound), bottomBound),
      });
    });

    setProjectedCards(repelProjectedCards(nextCards, w, h, rightInset));
  }, [hubs, arcs, monotoneTheme, showArcs, rightSidebarOpen, stageSize, renderTick]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      active: true,
      x: e.clientX,
      y: e.clientY,
      downX: e.clientX,
      downY: e.clientY,
      maxMove: 0,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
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
  };

  const handlePointerCancel = () => {
    dragRef.current.active = false;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasActive = dragRef.current.active;
    const maxMove = dragRef.current.maxMove;
    dragRef.current.active = false;
    if (!wasActive || maxMove >= 6) return;

    const { w, h } = stageSize;
    if (w < 40 || h < 40) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;

    // 1. Check if user clicked near a hub's ground anchor dot
    let closestCard: ProjectedCard | null = null;
    let closestPx = 14;
    for (const item of projectedCards) {
      const dist = Math.hypot(localX - item.gx, localY - item.gy);
      if (dist <= closestPx) {
        closestPx = dist;
        closestCard = item;
      }
    }
    if (closestCard) {
      onSelectHub(closestCard.hub);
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

  return (
    <div ref={hostRef} className={`map-stage vector-2d-stage theme-${monotoneTheme.toLowerCase()}`}>
      <canvas
        ref={canvasRef}
        className="vector-2d-host"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onWheel={handleWheel}
      />

      {stageSize.w > 0 && projectedCards.length > 0 && (
        <div className="globe-3d-trend-overlay" aria-label="Live 2D global Top 1 trend overlays">
          <svg
            className="globe-leader-svg"
            width={stageSize.w}
            height={stageSize.h}
            viewBox={`0 0 ${stageSize.w} ${stageSize.h}`}
          >
            {projectedCards.map((item) => {
              const theme = CATEGORY_THEME[item.hub.dominantCategory] ?? CATEGORY_THEME.BREAKING;
              const isSelected = selectedHub?.id === item.hub.id;
              return (
                <g key={`leader2d-${item.hub.id}`}>
                  <line
                    x1={item.gx}
                    y1={item.gy}
                    x2={item.cx}
                    y2={item.cy}
                    stroke={theme.color}
                    strokeOpacity={isSelected ? 0.95 : 0.65}
                    strokeWidth={isSelected ? 2 : 1.3}
                    strokeDasharray={isSelected ? undefined : '3 3'}
                  />
                  <circle
                    cx={item.gx}
                    cy={item.gy}
                    r={isSelected ? 8 : 5.5}
                    fill={theme.glow}
                    stroke={theme.color}
                    strokeWidth="1.25"
                  />
                  <circle cx={item.gx} cy={item.gy} r={isSelected ? 3.8 : 2.8} fill={theme.color} />
                </g>
              );
            })}
          </svg>

          {projectedCards.map((item) => {
            const isSelected = selectedHub?.id === item.hub.id;
            const styleVars = getTrendStyleVars(item.hub);
            const top = item.hub.topTopic;
            const showDual = Boolean(
              top?.isTranslated &&
                top.originalLabel &&
                top.translatedLabel &&
                top.originalLabel !== top.translatedLabel
            );
            return (
              <button
                key={`card2d-${item.hub.id}`}
                type="button"
                className={`onmap-trend-card card-3d-floating ${isSelected ? 'selected' : ''} ${item.rank <= 4 ? 'top-tier' : ''}`}
                style={{
                  ...styleVars,
                  left: `${item.cx}px`,
                  top: `${item.cy}px`,
                  zIndex: isSelected ? 40 : Math.max(1, 30 - item.rank),
                }}
                onClick={() => onSelectHub(item.hub)}
              >
                <div className="onmap-card-head">
                  <span className="onmap-rank">{copy.top1Badge}</span>
                  <span className="onmap-city">{item.hub.name}</span>
                  <span className="onmap-cc">{item.hub.countryCode}</span>
                  <span className="onmap-lang-chip">
                    {top?.sourceLang || item.hub.countryCode}
                  </span>
                </div>
                {showDual && top ? (
                  <>
                    <div className="onmap-orig-line">{top.originalLabel}</div>
                    <div className="onmap-trans-line">{top.translatedLabel}</div>
                  </>
                ) : (
                  <div className="onmap-trans-line">
                    {top?.translatedLabel || item.hub.topTrendTitle || item.hub.leadHeadline}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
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
  cameraCommand,
}) => {
  const copy = UI_COPY[lang];

  const containerRef = useRef<HTMLDivElement | null>(null);
  const hubsRef = useRef<GlobalHub[]>(hubs);
  const isOrbitingRef = useRef<boolean>(isOrbiting);
  const rightSidebarOpenRef = useRef<boolean>(rightSidebarOpen);
  const onSelectHubRef = useRef(onSelectHub);
  const onSelectCountryRef = useRef(onSelectCountry);
  const langRef = useRef<Lang>(lang);
  hubsRef.current = hubs;
  isOrbitingRef.current = isOrbiting;
  rightSidebarOpenRef.current = rightSidebarOpen;
  onSelectHubRef.current = onSelectHub;
  onSelectCountryRef.current = onSelectCountry;
  langRef.current = lang;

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

    // Subtle background starfield (visible in Slate mode)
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
      size: 1.4,
      transparent: true,
      opacity: monotoneTheme === 'DARK' ? 0.36 : 0,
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

    // Vivid 3D Overlays Group (Pillars, Resonance Arcs, Ground Ring Beacons)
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

    // Pointer Drag, Tap-to-Select Country/Pillar & Wheel Zoom Controls
    const domEl = renderer.domElement;
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let downMs = 0;
    let maxMove = 0;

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
      domEl.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!camStateRef.current.dragging) return;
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
    };

    const onPointerCancel = () => {
      camStateRef.current.dragging = false;
    };

    const onPointerUp = (e: PointerEvent) => {
      const wasDragging = camStateRef.current.dragging;
      camStateRef.current.dragging = false;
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

      // 2. Check clickable 3D hub pillars, caps & ring beacons on the visible hemisphere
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

      // Gentle ambient pulse on surface beacons
      const rings = sceneRefs.current?.pulseRings ?? [];
      if (rings.length > 0) {
        const pulse = 1 + 0.14 * Math.sin(now * 0.0032);
        for (const r of rings) {
          r.scale.set(pulse, pulse, 1);
        }
      }

      renderer.render(scene, camera);

      // Recompute 2D screen positions of Top-1 trend cards only when camera/viewport/sidebar/hubs change
      const curW = host.clientWidth;
      const curH = host.clientHeight;
      const curHubs = hubsRef.current;
      const sidebarFlag = rightSidebarOpenRef.current ? 1 : 0;
      const hubIdsSig = curHubs
        .map(
          (h) =>
            `${h.id}:${h.name}:${h.topTopic?.originalLabel || ''}:${h.topTopic?.translatedLabel || h.topTrendTitle}:${h.topTopic?.sourceLang || ''}`
        )
        .join(',');
      const sig = `${st.lat.toFixed(3)}|${st.lng.toFixed(3)}|${st.distance.toFixed(1)}|${curW}x${curH}|sb=${sidebarFlag}|${hubIdsSig}`;

      if (sig !== lastProjSig && curW >= 40 && curH >= 40) {
        lastProjSig = sig;
        const rightInset = rightSidebarOpenRef.current && curW >= 960 ? 434 : 0;
        const marginX = curW < 640 ? 92 : 112;
        const maxRight = Math.max(marginX + 60, curW - rightInset - marginX);
        const topBound = curW < 640 ? 228 : 94;
        const bottomBound = curH - 78;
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

          const pillarH = 3.5 + (hub.buzzScore / 100) * 10.5;
          const elev = latLngToVec3(hub.position.lat, hub.position.lng, EARTH_RADIUS + pillarH + 5);
          tempVec.copy(elev).project(camera);
          const ex = ((tempVec.x + 1) / 2) * curW;
          const ey = ((1 - tempVec.y) / 2) * curH;

          visible.push({
            hub,
            rank,
            gx,
            gy,
            cx: Math.min(Math.max(ex, marginX), maxRight),
            cy: Math.min(Math.max(ey - 22, topBound), bottomBound),
          });
        });

        setProjectedCards(repelProjectedCards(visible, curW, curH, rightInset));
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
    };
  }, [viewMode, onViewModeFallback]);

  // Dynamically switch simple map tone (Slate / Light) without remounting WebGL scene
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
    (refs.stars.material as THREE.PointsMaterial).opacity = monotoneTheme === 'DARK' ? 0.36 : 0;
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

  // Rebuild Vivid 3D Pillars, Ground Ring Beacons & Geodesic Resonance Arcs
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

    // 1. Vivid 3D Geodesic Resonance Arcs
    if (showArcs) {
      for (const arc of arcs) {
        const theme = CATEGORY_THEME[arc.category] ?? CATEGORY_THEME.BREAKING;
        const pts = buildSphericalArcPoints(arc.from, arc.to, 44);
        const curve = new THREE.CatmullRomCurve3(pts);
        const tubeGeom = new THREE.TubeGeometry(curve, 44, 0.34, 8, false);
        const tubeMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(theme.color),
          transparent: true,
          opacity: 0.85,
        });
        overlaysGroup.add(new THREE.Mesh(tubeGeom, tubeMat));
      }
    }

    // 2. Vivid 3D Hexagonal Pulse Pillars & Ground Ring Beacons
    hubs.forEach((hub) => {
      const isSelected = selectedHub?.id === hub.id;
      const theme = CATEGORY_THEME[hub.dominantCategory] ?? CATEGORY_THEME.BREAKING;
      const color = new THREE.Color(isSelected ? '#ffffff' : theme.color);
      const accentColor = new THREE.Color(theme.color);

      const normal = latLngToVec3(hub.position.lat, hub.position.lng, 1).normalize();
      const pillarH = 3.5 + (hub.buzzScore / 100) * 10.5;

      // Hexagonal Pulse Column
      const colGeom = new THREE.CylinderGeometry(
        isSelected ? 0.72 : 0.56,
        isSelected ? 0.96 : 0.78,
        pillarH,
        6
      );
      const colMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: isSelected ? 0.96 : 0.86,
      });
      const colMesh = new THREE.Mesh(colGeom, colMat);
      colMesh.userData = { hubId: hub.id };
      colMesh.position.copy(normal).multiplyScalar(EARTH_RADIUS + pillarH / 2);
      colMesh.quaternion.setFromUnitVectors(upVec, normal);
      overlaysGroup.add(colMesh);

      // Glowing Tip Cap
      const capGeom = new THREE.SphereGeometry(isSelected ? 1.15 : 0.82, 12, 12);
      const capMat = new THREE.MeshBasicMaterial({ color });
      const capMesh = new THREE.Mesh(capGeom, capMat);
      capMesh.userData = { hubId: hub.id };
      capMesh.position.copy(normal).multiplyScalar(EARTH_RADIUS + pillarH + 0.35);
      overlaysGroup.add(capMesh);

      // Ground Ring Beacon
      const ringGeom = new THREE.RingGeometry(1.15, isSelected ? 2.4 : 1.9, 24);
      const ringMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: isSelected ? 0.92 : 0.65,
      });
      const ringMesh = new THREE.Mesh(ringGeom, ringMat);
      ringMesh.userData = { hubId: hub.id };
      ringMesh.position.copy(normal).multiplyScalar(EARTH_RADIUS + 0.38);
      ringMesh.quaternion.setFromUnitVectors(zAxis, normal);
      overlaysGroup.add(ringMesh);
      pulseRings.push(ringMesh);
    });

    refs.pulseRings = pulseRings;
  }, [hubs, arcs, selectedHub, showArcs, viewMode, is3DReady]);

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
        cameraCommand={cameraCommand}
      />
    );
  }

  return (
    <div className={`map-stage monotone-3d-stage theme-${monotoneTheme.toLowerCase()}`}>
      {/* Standalone Three.js WebGL 3D Globe (Simple Map Tone + Vivid 3D Pillars; Arcs hidden by default) */}
      <div ref={containerRef} className="webgl-globe-host" />

      {/* Vibrant Colorful Bilingual Top-1 Trend Cards & SVG Leader Lines projected live onto 3D Globe */}
      {is3DReady && stageSize.w > 0 && projectedCards.length > 0 && (
        <div className="globe-3d-trend-overlay" aria-label="Live 3D global Top 1 trend overlays">
          <svg
            className="globe-leader-svg"
            width={stageSize.w}
            height={stageSize.h}
            viewBox={`0 0 ${stageSize.w} ${stageSize.h}`}
          >
            {projectedCards.map((item) => {
              const theme = CATEGORY_THEME[item.hub.dominantCategory] ?? CATEGORY_THEME.BREAKING;
              const isSelected = selectedHub?.id === item.hub.id;
              return (
                <g key={`leader-${item.hub.id}`}>
                  <line
                    x1={item.gx}
                    y1={item.gy}
                    x2={item.cx}
                    y2={item.cy}
                    stroke={theme.color}
                    strokeOpacity={isSelected ? 0.96 : 0.68}
                    strokeWidth={isSelected ? 2 : 1.35}
                    strokeDasharray={isSelected ? undefined : '3 3'}
                  />
                  <circle
                    cx={item.gx}
                    cy={item.gy}
                    r={isSelected ? 8 : 5.5}
                    fill={theme.glow}
                    stroke={theme.color}
                    strokeWidth="1.25"
                  />
                  <circle cx={item.gx} cy={item.gy} r={isSelected ? 3.8 : 2.8} fill={theme.color} />
                </g>
              );
            })}
          </svg>

          {projectedCards.map((item) => {
            const isSelected = selectedHub?.id === item.hub.id;
            const styleVars = getTrendStyleVars(item.hub);
            const top = item.hub.topTopic;
            const showDual = Boolean(
              top?.isTranslated &&
                top.originalLabel &&
                top.translatedLabel &&
                top.originalLabel !== top.translatedLabel
            );
            return (
              <button
                key={`card3d-${item.hub.id}`}
                type="button"
                className={`onmap-trend-card card-3d-floating ${isSelected ? 'selected' : ''} ${item.rank <= 4 ? 'top-tier' : ''}`}
                style={{
                  ...styleVars,
                  left: `${item.cx}px`,
                  top: `${item.cy}px`,
                  zIndex: isSelected ? 40 : Math.max(1, 30 - item.rank),
                }}
                onClick={() => onSelectHub(item.hub)}
              >
                <div className="onmap-card-head">
                  <span className="onmap-rank">{copy.top1Badge}</span>
                  <span className="onmap-city">{item.hub.name}</span>
                  <span className="onmap-cc">{item.hub.countryCode}</span>
                  <span className="onmap-lang-chip">
                    {top?.sourceLang || item.hub.countryCode}
                  </span>
                </div>
                {showDual && top ? (
                  <>
                    <div className="onmap-orig-line">{top.originalLabel}</div>
                    <div className="onmap-trans-line">{top.translatedLabel}</div>
                  </>
                ) : (
                  <div className="onmap-trans-line">
                    {top?.translatedLabel || item.hub.topTrendTitle || item.hub.leadHeadline}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {!is3DReady && (
        <div className="globe-loading-overlay">
          <div className="pulse-ring" />
          <span>{copy.globeLoading}</span>
        </div>
      )}
    </div>
  );
};
