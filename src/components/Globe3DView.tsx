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

function repelProjectedCards(
  items: ProjectedCard[],
  width: number,
  height: number,
  rightInset = 0
): ProjectedCard[] {
  const marginX = width < 640 ? 94 : 116;
  const maxRight = Math.max(marginX + 60, width - rightInset - marginX);
  const topBound = width < 640 ? 196 : 86;
  const bottomBound = height - 82;
  const boxW = width < 640 ? 172 : 208;
  const boxH = 72;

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

    // 2D Resonance Arcs (Hidden by default; shown only when toggled on)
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
        ctx.globalAlpha = 0.52;
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // Project hubs for Top-1 on-map editorial callout cards
    const rightInset = rightSidebarOpen && w >= 960 ? 434 : 0;
    const marginX = w < 640 ? 94 : 116;
    const maxRight = Math.max(marginX + 60, w - rightInset - marginX);
    const topBound = w < 640 ? 196 : 86;
    const bottomBound = h - 82;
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
  }, [hubs, arcs, selectedHub, monotoneTheme, showArcs, rightSidebarOpen, stageSize, renderTick]);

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
        onPointerLeave={handlePointerLeave}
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
                    strokeOpacity={isSelected ? 0.85 : 0.36}
                    strokeWidth={isSelected ? 1.4 : 1}
                  />
                  <circle
                    cx={item.gx}
                    cy={item.gy}
                    r={isSelected ? 7 : 5.5}
                    fill="none"
                    stroke={theme.color}
                    strokeOpacity={isSelected ? 0.85 : 0.45}
                    strokeWidth="1"
                  />
                  <circle cx={item.gx} cy={item.gy} r={isSelected ? 3.2 : 2.4} fill={theme.color} />
                </g>
              );
            })}
          </svg>

          {projectedCards.map((item) => {
            const isSelected = selectedHub?.id === item.hub.id;
            const catTheme = CATEGORY_THEME[item.hub.dominantCategory] ?? CATEGORY_THEME.BREAKING;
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
                  <span className="onmap-cat-dot" style={{ background: catTheme.color }} />
                  <span className="onmap-city">{item.hub.name}</span>
                  <span className="onmap-cc">{item.hub.countryCode}</span>
                  <span className="onmap-rank">{copy.top1Badge}</span>
                </div>
                <div className="onmap-trans-line">
                  {top?.translatedLabel || item.hub.topTrendTitle || item.hub.leadHeadline}
                </div>
                {showDual && top && (
                  <div className="onmap-orig-line">
                    <span className="onmap-orig-lang">{top.sourceLang}</span>
                    <span>{top.originalLabel}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {hoverReadout && (
        <div className="map-telemetry-pill" aria-live="polite">
          <span className="telemetry-coords">{formatTelemetryCoords(hoverReadout.lat, hoverReadout.lng)}</span>
          <span className="telemetry-sep">·</span>
          <span className="telemetry-country">{hoverReadout.countryName}</span>
          <span className="telemetry-cc">{hoverReadout.countryCode}</span>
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

      // Recompute 2D screen positions of Top-1 callout cards only when camera/viewport/sidebar/hubs change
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
        const marginX = curW < 640 ? 94 : 116;
        const maxRight = Math.max(marginX + 60, curW - rightInset - marginX);
        const topBound = curW < 640 ? 196 : 86;
        const bottomBound = curH - 82;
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

    // 1. Geodesic Resonance Arcs (hidden by default; sleek 0.22 tube when enabled)
    if (showArcs) {
      for (const arc of arcs) {
        const theme = CATEGORY_THEME[arc.category] ?? CATEGORY_THEME.BREAKING;
        const pts = buildSphericalArcPoints(arc.from, arc.to, 48);
        const curve = new THREE.CatmullRomCurve3(pts);
        const tubeGeom = new THREE.TubeGeometry(curve, 48, 0.22, 8, false);
        const tubeMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(theme.color),
          transparent: true,
          opacity: 0.72,
        });
        overlaysGroup.add(new THREE.Mesh(tubeGeom, tubeMat));
      }
    }

    // 2. Precision 3D Needle Beacons, Invisible Wide Hit Cylinders & Ground Target Rings
    hubs.forEach((hub) => {
      const isSelected = selectedHub?.id === hub.id;
      const theme = CATEGORY_THEME[hub.dominantCategory] ?? CATEGORY_THEME.BREAKING;
      const tipColor = new THREE.Color(isSelected ? '#ffffff' : theme.color);
      const accentColor = new THREE.Color(theme.color);

      const normal = latLngToVec3(hub.position.lat, hub.position.lng, 1).normalize();
      const stemH = 3.2 + (hub.buzzScore / 100) * 8.5;

      // Slender smooth precision stem
      const stemGeom = new THREE.CylinderGeometry(
        isSelected ? 0.22 : 0.15,
        isSelected ? 0.22 : 0.15,
        stemH,
        16
      );
      const stemMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: isSelected ? 0.96 : 0.84,
      });
      const stemMesh = new THREE.Mesh(stemGeom, stemMat);
      stemMesh.userData = { hubId: hub.id };
      stemMesh.position.copy(normal).multiplyScalar(EARTH_RADIUS + stemH / 2);
      stemMesh.quaternion.setFromUnitVectors(upVec, normal);
      overlaysGroup.add(stemMesh);

      // Invisible wide raycast hit cylinder (opacity: 0, NOT visible: false so Raycaster hits it)
      const hitGeom = new THREE.CylinderGeometry(1.3, 1.3, stemH + 2, 8);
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
      const capGeom = new THREE.SphereGeometry(isSelected ? 0.62 : 0.42, 20, 20);
      const capMat = new THREE.MeshBasicMaterial({ color: tipColor });
      const capMesh = new THREE.Mesh(capGeom, capMat);
      capMesh.userData = { hubId: hub.id };
      capMesh.position.copy(normal).multiplyScalar(EARTH_RADIUS + stemH + 0.25);
      overlaysGroup.add(capMesh);

      // Delicate ground target ring
      const ringGeom = new THREE.RingGeometry(
        isSelected ? 1.05 : 0.68,
        isSelected ? 1.36 : 0.88,
        40
      );
      const ringMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: isSelected ? 0.9 : 0.56,
      });
      const ringMesh = new THREE.Mesh(ringGeom, ringMat);
      ringMesh.userData = { hubId: hub.id };
      ringMesh.position.copy(normal).multiplyScalar(EARTH_RADIUS + 0.34);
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
      {/* Standalone Three.js WebGL 3D Globe (Editorial Cartographic Tone + Precision Needle Beacons) */}
      <div ref={containerRef} className="webgl-globe-host" />

      {/* Editorial Bilingual Top-1 Callout Cards & Hairline Leader Lines projected live onto 3D Globe */}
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
                    strokeOpacity={isSelected ? 0.85 : 0.36}
                    strokeWidth={isSelected ? 1.4 : 1}
                  />
                  <circle
                    cx={item.gx}
                    cy={item.gy}
                    r={isSelected ? 7 : 5.5}
                    fill="none"
                    stroke={theme.color}
                    strokeOpacity={isSelected ? 0.85 : 0.45}
                    strokeWidth="1"
                  />
                  <circle cx={item.gx} cy={item.gy} r={isSelected ? 3.2 : 2.4} fill={theme.color} />
                </g>
              );
            })}
          </svg>

          {projectedCards.map((item) => {
            const isSelected = selectedHub?.id === item.hub.id;
            const catTheme = CATEGORY_THEME[item.hub.dominantCategory] ?? CATEGORY_THEME.BREAKING;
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
                  <span className="onmap-cat-dot" style={{ background: catTheme.color }} />
                  <span className="onmap-city">{item.hub.name}</span>
                  <span className="onmap-cc">{item.hub.countryCode}</span>
                  <span className="onmap-rank">{copy.top1Badge}</span>
                </div>
                <div className="onmap-trans-line">
                  {top?.translatedLabel || item.hub.topTrendTitle || item.hub.leadHeadline}
                </div>
                {showDual && top && (
                  <div className="onmap-orig-line">
                    <span className="onmap-orig-lang">{top.sourceLang}</span>
                    <span>{top.originalLabel}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {hoverReadout && (
        <div className="map-telemetry-pill" aria-live="polite">
          <span className="telemetry-coords">{formatTelemetryCoords(hoverReadout.lat, hoverReadout.lng)}</span>
          <span className="telemetry-sep">·</span>
          <span className="telemetry-country">{hoverReadout.countryName}</span>
          <span className="telemetry-cc">{hoverReadout.countryCode}</span>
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
