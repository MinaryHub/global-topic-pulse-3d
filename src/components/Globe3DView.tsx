import React, { useEffect, useRef, useState } from 'react';
import { Map as GoogleMap2D, AdvancedMarker, useMapsLibrary } from '@vis.gl/react-google-maps';
import { CATEGORY_THEME, UI_COPY } from '../i18n';
import type { GlobalHub, Lang, MonotoneTheme, ResonanceArc } from '../types';

export type CameraPreset = 'ORBIT' | 'REGIONAL' | 'CITY_3D';

interface Globe3DViewProps {
  hubs: GlobalHub[];
  arcs: ResonanceArc[];
  selectedHub: GlobalHub | null;
  onSelectHub: (hub: GlobalHub) => void;
  mapId: string;
  viewMode: '3D' | '2D';
  monotoneTheme: MonotoneTheme;
  lang: Lang;
  onViewModeFallback: () => void;
  showArcs: boolean;
  isOrbiting: boolean;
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
  depth: number;
}

type Vec3 = [number, number, number];

const EARTH_RADIUS_M = 6378137;
const toRad = (deg: number) => (deg * Math.PI) / 180;

const toECEF = (latDeg: number, lngDeg: number, altM = 0): Vec3 => {
  const lat = toRad(latDeg);
  const lng = toRad(lngDeg);
  const r = EARTH_RADIUS_M + altM;
  return [r * Math.cos(lat) * Math.cos(lng), r * Math.cos(lat) * Math.sin(lng), r * Math.sin(lat)];
};

const dot3 = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub3 = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add3 = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale3 = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const cross3 = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm3 = (a: Vec3): Vec3 => {
  const len = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / len, a[1] / len, a[2] / len];
};

function createHexagonFootprint(lat: number, lng: number, radiusDeg: number, altitudeMeters: number) {
  const pts: Array<{ lat: number; lng: number; altitude: number }> = [];
  const cosLat = Math.max(0.22, Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= 6; i++) {
    const angle = ((i % 6) * 60 * Math.PI) / 180;
    pts.push({
      lat: lat + radiusDeg * Math.sin(angle),
      lng: lng + (radiusDeg * Math.cos(angle)) / cosLat,
      altitude: altitudeMeters,
    });
  }
  return pts;
}

function buildElevatedArcPath(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
  peakAltitude: number
) {
  const steps = 20;
  const coords: Array<{ lat: number; lng: number; altitude: number }> = [];
  let dLng = to.lng - from.lng;
  if (dLng > 180) dLng -= 360;
  if (dLng < -180) dLng += 360;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const lat = from.lat + (to.lat - from.lat) * t;
    let lng = from.lng + dLng * t;
    if (lng > 180) lng -= 360;
    if (lng < -180) lng += 360;
    const altitude = Math.round(Math.sin(Math.PI * t) * peakAltitude);
    coords.push({ lat, lng, altitude });
  }
  return coords;
}

interface Maps3DRuntimeLibrary {
  Map3DElement: new (options?: Record<string, unknown>) => HTMLElement & {
    center: { lat: number; lng: number; altitude?: number };
    range: number;
    tilt: number;
    heading: number;
    roll: number;
    fov?: number;
    mode: string;
    flyCameraTo?: (opts: {
      endCamera: {
        center: { lat: number; lng: number; altitude: number };
        range?: number;
        tilt?: number;
        heading?: number;
      };
      durationMillis?: number;
    }) => void;
    flyCameraAround?: (opts: {
      camera: {
        center: { lat: number; lng: number; altitude: number };
        range?: number;
        tilt?: number;
        heading?: number;
      };
      durationMillis?: number;
      rounds?: number;
    }) => void;
    stopCameraAnimation?: () => void;
  };
  Marker3DInteractiveElement?: new (options?: Record<string, unknown>) => HTMLElement;
  Marker3DElement: new (options?: Record<string, unknown>) => HTMLElement;
  Polygon3DElement?: new (options?: Record<string, unknown>) => HTMLElement;
  Polyline3DElement?: new (options?: Record<string, unknown>) => HTMLElement;
}

function projectHubsToScreen(
  hubs: GlobalHub[],
  cam: {
    lat: number;
    lng: number;
    altitude: number;
    range: number;
    tilt: number;
    heading: number;
    roll: number;
    fov: number;
  },
  width: number,
  height: number
): ProjectedCard[] {
  if (width < 40 || height < 40 || hubs.length === 0) return [];

  const lat0 = toRad(cam.lat);
  const lng0 = toRad(cam.lng);
  const T = toECEF(cam.lat, cam.lng, cam.altitude || 0);
  const E: Vec3 = [-Math.sin(lng0), Math.cos(lng0), 0];
  const N: Vec3 = [-Math.sin(lat0) * Math.cos(lng0), -Math.sin(lat0) * Math.sin(lng0), Math.cos(lat0)];
  const U: Vec3 = [Math.cos(lat0) * Math.cos(lng0), Math.cos(lat0) * Math.sin(lng0), Math.sin(lat0)];

  const hRad = toRad(cam.heading);
  const tRad = toRad(cam.tilt);
  const rRad = toRad(cam.roll);

  const horizFwd = add3(scale3(E, Math.sin(hRad)), scale3(N, Math.cos(hRad)));
  const offsetDir = add3(scale3(horizFwd, -Math.sin(tRad)), scale3(U, Math.cos(tRad)));
  const C = add3(T, scale3(offsetDir, Math.max(100, cam.range)));

  const fwd = norm3(sub3(T, C));
  const right0 = norm3(cross3(horizFwd, U));
  const up0 = norm3(cross3(right0, fwd));
  const camRight = norm3(add3(scale3(right0, Math.cos(rRad)), scale3(up0, Math.sin(rRad))));
  const camUp = norm3(add3(scale3(up0, Math.cos(rRad)), scale3(right0, -Math.sin(rRad))));

  const fovDeg = cam.fov && cam.fov >= 5 && cam.fov <= 100 ? cam.fov : 35;
  const f = height / 2 / Math.tan(toRad(fovDeg) / 2);

  const isCloseCityZoom = cam.range < 120000;
  const isMidRegionalZoom = cam.range >= 120000 && cam.range < 4000000;
  const anchorAlt = isCloseCityZoom ? 220 : isMidRegionalZoom ? 45000 : 280000;

  const projectPoint = (P: Vec3) => {
    const rel = sub3(P, C);
    const z = dot3(rel, fwd);
    if (z <= 0) return null;
    const x = dot3(rel, camRight);
    const y = dot3(rel, camUp);
    return {
      sx: width / 2 + (x / z) * f,
      sy: height / 2 - (y / z) * f,
      z,
    };
  };

  const visible: ProjectedCard[] = [];
  const marginX = width < 640 ? 92 : 106;
  const topBound = width < 640 ? 170 : 94;
  const bottomBound = height - 78;

  hubs.forEach((hub, index) => {
    const rank = hub.rank ?? index + 1;
    const groundP = toECEF(hub.position.lat, hub.position.lng, 0);

    // Horizon occlusion check on global/orbital views
    if (cam.range > 900000) {
      const vis = dot3(norm3(groundP), norm3(sub3(C, groundP)));
      if (vis < 0.08) return;
    }

    const groundProj = projectPoint(groundP);
    if (!groundProj) return;
    if (
      groundProj.sx < -120 ||
      groundProj.sx > width + 120 ||
      groundProj.sy < -120 ||
      groundProj.sy > height + 120
    ) {
      return;
    }

    const elevatedP = toECEF(hub.position.lat, hub.position.lng, anchorAlt);
    const elevProj = projectPoint(elevatedP) ?? groundProj;

    const initCx = Math.min(Math.max(elevProj.sx, marginX), width - marginX);
    const initCy = Math.min(Math.max(elevProj.sy - 26, topBound), bottomBound);

    visible.push({
      hub,
      rank,
      gx: groundProj.sx,
      gy: groundProj.sy,
      cx: initCx,
      cy: initCy,
      depth: groundProj.z,
    });
  });

  // 6-pass 2D collision repulsion solver so cards stay crisp and never stack on each other
  const boxW = width < 640 ? 158 : 178;
  const boxH = 66;
  for (let iter = 0; iter < 6; iter++) {
    for (let i = 0; i < visible.length; i++) {
      for (let j = i + 1; j < visible.length; j++) {
        const a = visible[i];
        const b = visible[j];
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
    for (const item of visible) {
      item.cx = Math.min(Math.max(item.cx, marginX), width - marginX);
      item.cy = Math.min(Math.max(item.cy, topBound), bottomBound);
    }
  }

  return visible;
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

export const Globe3DView: React.FC<Globe3DViewProps> = ({
  hubs,
  arcs,
  selectedHub,
  onSelectHub,
  mapId,
  viewMode,
  monotoneTheme,
  lang,
  onViewModeFallback,
  showArcs,
  isOrbiting,
  cameraCommand,
}) => {
  const copy = UI_COPY[lang];
  const maps3dLib = useMapsLibrary('maps3d') as unknown as Maps3DRuntimeLibrary | null;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const map3dRef = useRef<InstanceType<Maps3DRuntimeLibrary['Map3DElement']> | null>(null);
  const overlayNodesRef = useRef<HTMLElement[]>([]);
  const hubsRef = useRef<GlobalHub[]>(hubs);
  hubsRef.current = hubs;

  const [currentRange, setCurrentRange] = useState<number>(15200000);
  const [is3DReady, setIs3DReady] = useState(false);
  const [zoom2D, setZoom2D] = useState<number>(2.5);
  const [projectedCards, setProjectedCards] = useState<ProjectedCard[]>([]);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  // Mount Map3DElement as default 3D Globe without unsupported defaultLabelsDisabled option
  useEffect(() => {
    if (viewMode !== '3D' || !maps3dLib || !containerRef.current) return;

    let mapEl: InstanceType<Maps3DRuntimeLibrary['Map3DElement']> | null = null;
    try {
      mapEl = new maps3dLib.Map3DElement({
        center: { lat: 25.0, lng: 122.0, altitude: 0 },
        range: 15200000,
        tilt: 22,
        heading: 0,
        mode: 'SATELLITE',
      });
      mapEl.setAttribute('internal-usage-attribution-ids', 'gmp_git_agentskills_v1');
      mapEl.style.width = '100%';
      mapEl.style.height = '100%';
      mapEl.style.display = 'block';

      const handleRangeChange = () => {
        if (mapEl && typeof mapEl.range === 'number') {
          setCurrentRange(mapEl.range);
        }
      };
      mapEl.addEventListener('gmp-rangechange', handleRangeChange);

      containerRef.current.innerHTML = '';
      containerRef.current.appendChild(mapEl);
      map3dRef.current = mapEl;
      setIs3DReady(true);

      return () => {
        mapEl?.removeEventListener('gmp-rangechange', handleRangeChange);
        overlayNodesRef.current.forEach((n) => n.remove());
        overlayNodesRef.current = [];
        mapEl?.remove();
        map3dRef.current = null;
        setIs3DReady(false);
        setProjectedCards([]);
      };
    } catch {
      onViewModeFallback();
      return undefined;
    }
  }, [viewMode, maps3dLib, onViewModeFallback]);

  // Real-time 3D-to-2D screen projection watcher (events + ResizeObserver + smooth rAF sync during camera flights)
  useEffect(() => {
    const mapEl = map3dRef.current;
    const hostEl = containerRef.current;
    if (viewMode !== '3D' || !is3DReady || !mapEl || !hostEl) return;

    let rafId = 0;
    let lastSig = '';

    const recompute = (force = false) => {
      const w = hostEl.clientWidth;
      const h = hostEl.clientHeight;
      if (w < 40 || h < 40) return;

      const c = mapEl.center;
      const lat = typeof c?.lat === 'number' ? c.lat : 25.0;
      const lng = typeof c?.lng === 'number' ? c.lng : 122.0;
      const altitude = typeof c?.altitude === 'number' ? c.altitude : 0;
      const range = typeof mapEl.range === 'number' && mapEl.range > 0 ? mapEl.range : 15200000;
      const tilt = typeof mapEl.tilt === 'number' ? mapEl.tilt : 22;
      const heading = typeof mapEl.heading === 'number' ? mapEl.heading : 0;
      const roll = typeof mapEl.roll === 'number' ? mapEl.roll : 0;
      const fov = typeof mapEl.fov === 'number' && mapEl.fov > 0 ? mapEl.fov : 35;

      const sig = `${lat.toFixed(4)}|${lng.toFixed(4)}|${altitude.toFixed(1)}|${Math.round(range)}|${tilt.toFixed(2)}|${heading.toFixed(2)}|${roll.toFixed(2)}|${fov.toFixed(1)}|${w}x${h}|${hubsRef.current.length}`;
      if (!force && sig === lastSig) return;
      lastSig = sig;

      setStageSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      setProjectedCards(
        projectHubsToScreen(
          hubsRef.current,
          { lat, lng, altitude, range, tilt, heading, roll, fov },
          w,
          h
        )
      );
    };

    const onCameraEvent = () => recompute(false);
    const events = [
      'gmp-centerchange',
      'gmp-rangechange',
      'gmp-tiltchange',
      'gmp-headingchange',
      'gmp-rollchange',
      'gmp-fovchange',
    ];
    events.forEach((ev) => mapEl.addEventListener(ev, onCameraEvent));

    const ro = new ResizeObserver(() => recompute(true));
    ro.observe(hostEl);

    recompute(true);

    const tick = () => {
      recompute(false);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      events.forEach((ev) => mapEl.removeEventListener(ev, onCameraEvent));
    };
  }, [viewMode, is3DReady, hubs]);

  // Camera Flight Controller
  useEffect(() => {
    const mapEl = map3dRef.current;
    if (viewMode !== '3D' || !is3DReady || !mapEl || cameraCommand.seq === 0) return;

    try {
      mapEl.stopCameraAnimation?.();
    } catch {
      // ignore
    }

    const target = cameraCommand.target ?? selectedHub?.position ?? { lat: 25.0, lng: 122.0 };

    const presets = {
      ORBIT: {
        center: { lat: target.lat, lng: target.lng, altitude: 0 },
        range: 15200000,
        tilt: 22,
        heading: 0,
        duration: 1800,
      },
      REGIONAL: {
        center: { lat: target.lat, lng: target.lng, altitude: 0 },
        range: 3600000,
        tilt: 38,
        heading: 6,
        duration: 1700,
      },
      CITY_3D: {
        center: { lat: target.lat, lng: target.lng, altitude: 45 },
        range: 2600,
        tilt: 65,
        heading: 24,
        duration: 2200,
      },
    };

    const p = presets[cameraCommand.preset];
    if (typeof mapEl.flyCameraTo === 'function') {
      mapEl.flyCameraTo({
        endCamera: {
          center: p.center,
          range: p.range,
          tilt: p.tilt,
          heading: p.heading,
        },
        durationMillis: p.duration,
      });
    } else {
      mapEl.center = p.center;
      mapEl.range = p.range;
      mapEl.tilt = p.tilt;
    }
  }, [cameraCommand, viewMode, is3DReady]);

  // 360 Orbital Rotation
  useEffect(() => {
    const mapEl = map3dRef.current;
    if (viewMode !== '3D' || !is3DReady || !mapEl) return;

    if (!isOrbiting) {
      try {
        mapEl.stopCameraAnimation?.();
      } catch {
        // ignore
      }
      return;
    }

    const c = mapEl.center || { lat: 22, lng: 122, altitude: 0 };
    if (typeof mapEl.flyCameraAround === 'function') {
      mapEl.flyCameraAround({
        camera: {
          center: { lat: c.lat ?? 22, lng: c.lng ?? 122, altitude: 0 },
          range: mapEl.range || 15200000,
          tilt: Math.max(24, mapEl.tilt || 36),
          heading: mapEl.heading || 0,
        },
        durationMillis: 80000,
        rounds: 1,
      });
    }
  }, [isOrbiting, viewMode, is3DReady]);

  // Render subtle 3D spatial geometry inside Map3DElement (hexagonal pulse pillars, resonance arcs, ground beacons)
  useEffect(() => {
    const mapEl = map3dRef.current;
    if (viewMode !== '3D' || !is3DReady || !mapEl || !maps3dLib) return;

    overlayNodesRef.current.forEach((node) => node.remove());
    overlayNodesRef.current = [];

    const isCloseCityZoom = currentRange < 120000;
    const isMidRegionalZoom = currentRange >= 120000 && currentRange < 4000000;

    // 1. Elevated 3D Geodesic Resonance Arcs
    if (showArcs && !isCloseCityZoom && maps3dLib.Polyline3DElement) {
      for (const arc of arcs) {
        try {
          const theme = CATEGORY_THEME[arc.category] ?? CATEGORY_THEME.BREAKING;
          const peakAlt = isMidRegionalZoom ? 220000 : 760000;
          const arcLine = new maps3dLib.Polyline3DElement({
            coordinates: buildElevatedArcPath(arc.from, arc.to, peakAlt),
            strokeColor: theme.color,
            outerColor: '#ffffff',
            strokeWidth: 2.4,
            outerWidth: 0.25,
            altitudeMode: 'RELATIVE_TO_GROUND',
            geodesic: false,
            drawsOccludedSegments: false,
          });
          mapEl.appendChild(arcLine);
          overlayNodesRef.current.push(arcLine);
        } catch {
          // ignore
        }
      }
    }

    // 2. Extruded 3D Hexagonal Pulse Columns + Ground Beacons
    const MarkerCtor = maps3dLib.Marker3DInteractiveElement || maps3dLib.Marker3DElement;

    hubs.forEach((hub, index) => {
      const rank = hub.rank ?? index + 1;
      const isSelected = selectedHub?.id === hub.id;
      const theme = CATEGORY_THEME[hub.dominantCategory] ?? CATEGORY_THEME.BREAKING;

      const markerAltitude = isCloseCityZoom
        ? Math.round(130 + hub.buzzScore * 2.2)
        : isMidRegionalZoom
          ? Math.round(25000 + hub.buzzScore * 950)
          : Math.round(130000 + hub.buzzScore * 4200);

      if (!isCloseCityZoom && maps3dLib.Polygon3DElement) {
        try {
          const hexRadius = isMidRegionalZoom ? 0.14 : 0.56;
          const column = new maps3dLib.Polygon3DElement({
            outerCoordinates: createHexagonFootprint(
              hub.position.lat,
              hub.position.lng,
              hexRadius,
              Math.round(markerAltitude * 0.62)
            ),
            fillColor: isSelected ? 'rgba(255, 255, 255, 0.35)' : theme.glow,
            strokeColor: isSelected ? '#ffffff' : theme.color,
            strokeWidth: isSelected ? 2.5 : 1.4,
            altitudeMode: 'RELATIVE_TO_GROUND',
            extruded: true,
          });
          mapEl.appendChild(column);
          overlayNodesRef.current.push(column);
        } catch {
          // ignore
        }
      }

      try {
        const beacon = new MarkerCtor({
          position: {
            lat: hub.position.lat,
            lng: hub.position.lng,
            altitude: isCloseCityZoom ? 80 : 12000,
          },
          altitudeMode: 'RELATIVE_TO_GROUND',
          extruded: false,
          title: `#${rank} ${hub.name}: ${hub.topTrendTitle}`,
        });
        beacon.addEventListener('gmp-click', () => onSelectHub(hub));
        mapEl.appendChild(beacon);
        overlayNodesRef.current.push(beacon);
      } catch {
        // ignore
      }
    });
  }, [
    hubs,
    arcs,
    selectedHub,
    showArcs,
    viewMode,
    is3DReady,
    maps3dLib,
    onSelectHub,
    currentRange < 120000,
    currentRange < 4000000,
  ]);

  if (viewMode === '2D') {
    const WORLD_OFFSET_PX: Record<string, [number, number]> =
      zoom2D < 4.5
        ? {
            'ca-toronto': [-52, -34],
            'us-newyork': [48, 12],
            'us-sf': [-38, 0],
            'gb-london': [-68, -42],
            'fr-paris': [-66, 14],
            'de-berlin': [68, -36],
            'es-madrid': [-60, 56],
            'tr-istanbul': [62, 14],
            'ae-dubai': [52, 26],
            'kr-seoul': [-56, -32],
            'jp-tokyo': [66, -12],
            'tw-taipei': [-32, 30],
            'sg-singapore': [-16, 28],
          }
        : {};

    return (
      <div className={`map-stage monotone-2d-stage theme-${monotoneTheme.toLowerCase()}`}>
        <GoogleMap2D
          defaultCenter={selectedHub?.position ?? { lat: 22, lng: 14 }}
          defaultZoom={2.5}
          mapId={mapId}
          colorScheme={monotoneTheme === 'SILVER' ? 'LIGHT' : 'DARK'}
          gestureHandling="greedy"
          disableDefaultUI={true}
          onCameraChanged={(ev) => setZoom2D(ev.detail.zoom)}
          internalUsageAttributionIds={['gmp_git_agentskills_v1']}
          style={{ width: '100%', height: '100%' }}
        >
          {hubs.map((hub, idx) => {
            const rank = hub.rank ?? idx + 1;
            const isSelected = selectedHub?.id === hub.id;
            const [dx, dy] = WORLD_OFFSET_PX[hub.id] ?? [0, 0];
            const styleVars = getTrendStyleVars(hub);
            return (
              <AdvancedMarker
                key={hub.id}
                position={hub.position}
                zIndex={isSelected ? 100 : 50 - idx}
                onClick={() => onSelectHub(hub)}
              >
                <div
                  className={`onmap-trend-card ${isSelected ? 'selected' : ''} ${rank <= 4 ? 'top-tier' : ''}`}
                  style={{
                    ...styleVars,
                    ...(dx || dy ? { transform: `translate(${dx}px, ${dy}px)` } : {}),
                  }}
                >
                  <div className="onmap-card-head">
                    <span className="onmap-rank">#{rank}</span>
                    <span className="onmap-city">{hub.name}</span>
                    <span className="onmap-cc">{hub.countryCode}</span>
                    <span className="onmap-score">{hub.buzzScore}</span>
                  </div>
                  <div className="onmap-trend-headline">{hub.topTrendTitle || hub.leadHeadline}</div>
                  {hub.keywords.length > 0 && (
                    <div className="onmap-tags-row">
                      {hub.keywords.slice(0, 2).map((kw) => (
                        <span key={kw} className="onmap-tag">
                          #{kw}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </AdvancedMarker>
            );
          })}
        </GoogleMap2D>
      </div>
    );
  }

  return (
    <div className={`map-stage monotone-3d-stage theme-${monotoneTheme.toLowerCase()}`}>
      {/* Simple-tone muted 3D Globe surface */}
      <div ref={containerRef} className="gmp-3d-host" />

      {/* Unfiltered Vibrant Colorful Trend Cards & Leader Lines projected live onto 3D Globe */}
      {is3DReady && stageSize.w > 0 && projectedCards.length > 0 && (
        <div className="globe-3d-trend-overlay" aria-label="Live 3D global trend overlays">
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
                    strokeOpacity={isSelected ? 0.95 : 0.62}
                    strokeWidth={isSelected ? 2 : 1.3}
                    strokeDasharray={isSelected ? undefined : '3 3'}
                  />
                  <circle
                    cx={item.gx}
                    cy={item.gy}
                    r={isSelected ? 8 : 5.5}
                    fill={theme.glow}
                    stroke={theme.color}
                    strokeWidth="1.2"
                  />
                  <circle cx={item.gx} cy={item.gy} r={isSelected ? 3.8 : 2.8} fill={theme.color} />
                </g>
              );
            })}
          </svg>

          {projectedCards.map((item) => {
            const isSelected = selectedHub?.id === item.hub.id;
            const styleVars = getTrendStyleVars(item.hub);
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
                  <span className="onmap-rank">#{item.rank}</span>
                  <span className="onmap-city">{item.hub.name}</span>
                  <span className="onmap-cc">{item.hub.countryCode}</span>
                  <span className="onmap-score">{item.hub.buzzScore}</span>
                </div>
                <div className="onmap-trend-headline">
                  {item.hub.topTrendTitle || item.hub.leadHeadline}
                </div>
                {item.hub.keywords.length > 0 && (
                  <div className="onmap-tags-row">
                    {item.hub.keywords.slice(0, 2).map((kw) => (
                      <span key={kw} className="onmap-tag">
                        #{kw}
                      </span>
                    ))}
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
