import React, { useEffect, useRef, useState } from 'react';
import { Map as GoogleMap2D, AdvancedMarker, useMapsLibrary } from '@vis.gl/react-google-maps';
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

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function truncateText(text: string, maxChars: number): string {
  const clean = text.trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars - 1).trim()}…`;
}

// Build an ultra-legible, monochrome editorial SVG Trend Card rendered directly on the 3D Globe
function buildMonotone3DTrendCardSvg(
  hub: GlobalHub,
  rank: number,
  isSelected: boolean,
  theme: MonotoneTheme,
  lang: Lang
): string {
  const isLight = theme === 'SILVER';
  const bg = isSelected
    ? isLight
      ? '#09090b'
      : '#fafafa'
    : isLight
      ? 'rgba(250,250,250,0.95)'
      : 'rgba(10,10,13,0.94)';
  const fgPrimary = isSelected
    ? isLight
      ? '#fafafa'
      : '#09090b'
    : isLight
      ? '#09090b'
      : '#fafafa';
  const fgMuted = isSelected
    ? isLight
      ? '#a1a1aa'
      : '#52525b'
    : isLight
      ? '#52525b'
      : '#a1a1aa';
  const border = isSelected
    ? isLight
      ? '#09090b'
      : '#ffffff'
    : rank <= 5
      ? isLight
        ? '#27272a'
        : '#d4d4d8'
      : isLight
        ? '#a1a1aa'
        : '#52525b';

  const cityLine = escapeXml(truncateText(`${hub.name.toUpperCase()} · ${hub.countryCode}`, 20));
  const trendLine = escapeXml(truncateText(hub.topTrendTitle || hub.leadHeadline, 27));
  const tagsRaw = hub.keywords
    .slice(0, 2)
    .map((k) => `#${k}`)
    .join('  ');
  const countSuffix = lang === 'ko' ? `${hub.counts.total}건` : `${hub.counts.total} live`;
  const subLine = escapeXml(truncateText(tagsRaw ? `${tagsRaw} · ${countSuffix}` : countSuffix, 30));

  const activeBars = Math.max(1, Math.min(5, Math.round(hub.buzzScore / 20)));
  const barsSvg = [0, 1, 2, 3, 4]
    .map((idx) => {
      const h = 5 + idx * 2;
      const x = 186 + idx * 4;
      const y = 21 - h;
      const barFill = idx < activeBars ? fgPrimary : fgMuted;
      const barOpacity = idx < activeBars ? '1' : '0.32';
      return `<rect x="${x}" y="${y}" width="2.6" height="${h}" rx="1" fill="${barFill}" opacity="${barOpacity}" />`;
    })
    .join('');

  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="236" height="82" viewBox="0 0 236 82">
      <rect x="3" y="3" width="230" height="68" rx="12" fill="${bg}" stroke="${border}" stroke-width="${isSelected || rank <= 3 ? '2' : '1.2'}" />
      <polygon points="111,71 125,71 118,80" fill="${border}" />
      <rect x="12" y="10" width="24" height="15" rx="4" fill="${fgPrimary}" />
      <text x="24" y="21" text-anchor="middle" font-family="Inter, Noto Sans KR, sans-serif" font-size="10" font-weight="800" fill="${bg}">#${rank}</text>
      <text x="42" y="21.5" font-family="Inter, Noto Sans KR, sans-serif" font-size="10.5" font-weight="700" letter-spacing="0.4" fill="${fgMuted}">${cityLine}</text>
      ${barsSvg}
      <text x="223" y="21" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="700" fill="${fgPrimary}">${hub.buzzScore}</text>
      <text x="13" y="42" font-family="Inter, Noto Sans KR, sans-serif" font-size="12.5" font-weight="800" fill="${fgPrimary}">${trendLine}</text>
      <text x="13" y="59" font-family="Inter, Noto Sans KR, sans-serif" font-size="10.5" font-weight="600" fill="${fgMuted}">${subLine}</text>
    </svg>
  `.trim();
}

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
    center: { lat: number; lng: number; altitude: number };
    range: number;
    tilt: number;
    heading: number;
    roll: number;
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
  const maps3dLib = useMapsLibrary('maps3d') as unknown as Maps3DRuntimeLibrary | null;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const map3dRef = useRef<InstanceType<Maps3DRuntimeLibrary['Map3DElement']> | null>(null);
  const overlayNodesRef = useRef<HTMLElement[]>([]);
  const [currentRange, setCurrentRange] = useState<number>(16800000);
  const [is3DReady, setIs3DReady] = useState(false);
  const [zoom2D, setZoom2D] = useState<number>(2.5);

  // Detect WebGL2 availability upfront (CF3 guardrail)
  useEffect(() => {
    if (viewMode !== '3D') return;
    try {
      const canvas = document.createElement('canvas');
      const gl2 = canvas.getContext('webgl2');
      if (!gl2) {
        onViewModeFallback();
      }
    } catch {
      onViewModeFallback();
    }
  }, [viewMode, onViewModeFallback]);

  // Mount Map3DElement inside monotone-filtered container
  useEffect(() => {
    if (viewMode !== '3D' || !maps3dLib || !containerRef.current) return;

    let mapEl: InstanceType<Maps3DRuntimeLibrary['Map3DElement']> | null = null;
    try {
      mapEl = new maps3dLib.Map3DElement({
        center: { lat: 24.0, lng: 15.0, altitude: 0 },
        range: 16800000,
        tilt: 20,
        heading: 0,
        mode: 'SATELLITE',
        defaultLabelsDisabled: true,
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
      };
    } catch {
      onViewModeFallback();
      return undefined;
    }
  }, [viewMode, maps3dLib, onViewModeFallback]);

  // Camera Flight Controller
  useEffect(() => {
    const mapEl = map3dRef.current;
    if (viewMode !== '3D' || !is3DReady || !mapEl || cameraCommand.seq === 0) return;

    try {
      mapEl.stopCameraAnimation?.();
    } catch {
      // ignore
    }

    const target = cameraCommand.target ?? selectedHub?.position ?? { lat: 24.0, lng: 15.0 };

    const presets = {
      ORBIT: {
        center: { lat: target.lat, lng: target.lng, altitude: 0 },
        range: 16800000,
        tilt: 20,
        heading: 0,
        duration: 1800,
      },
      REGIONAL: {
        center: { lat: target.lat, lng: target.lng, altitude: 0 },
        range: 3400000,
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

    const c = mapEl.center || { lat: 22, lng: 15, altitude: 0 };
    if (typeof mapEl.flyCameraAround === 'function') {
      mapEl.flyCameraAround({
        camera: {
          center: { lat: c.lat ?? 22, lng: c.lng ?? 15, altitude: 0 },
          range: mapEl.range || 16000000,
          tilt: Math.max(24, mapEl.tilt || 36),
          heading: mapEl.heading || 0,
        },
        durationMillis: 80000,
        rounds: 1,
      });
    }
  }, [isOrbiting, viewMode, is3DReady]);

  // Render On-Map 3D SVG Trend Cards, Monochrome Pulse Towers & Resonance Arcs
  useEffect(() => {
    const mapEl = map3dRef.current;
    if (viewMode !== '3D' || !is3DReady || !mapEl || !maps3dLib) return;

    overlayNodesRef.current.forEach((node) => node.remove());
    overlayNodesRef.current = [];

    const isCloseCityZoom = currentRange < 120000;
    const isMidRegionalZoom = currentRange >= 120000 && currentRange < 4000000;

    // 1. Monochrome Geodesic Resonance Arcs
    if (showArcs && !isCloseCityZoom && maps3dLib.Polyline3DElement) {
      for (const arc of arcs) {
        try {
          const peakAlt = isMidRegionalZoom ? 220000 : 760000;
          const arcLine = new maps3dLib.Polyline3DElement({
            coordinates: buildElevatedArcPath(arc.from, arc.to, peakAlt),
            strokeColor: monotoneTheme === 'SILVER' ? '#27272a' : '#e4e4e7',
            outerColor: monotoneTheme === 'SILVER' ? '#ffffff' : '#52525b',
            strokeWidth: 2.2,
            outerWidth: 0.3,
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

    // 2. Direct On-Map 3D Trend Card Markers + Monochrome Pulse Columns
    const MarkerCtor = maps3dLib.Marker3DInteractiveElement || maps3dLib.Marker3DElement;

    hubs.forEach((hub, index) => {
      const rank = hub.rank ?? index + 1;
      const isSelected = selectedHub?.id === hub.id;

      const markerAltitude = isCloseCityZoom
        ? Math.round(130 + hub.buzzScore * 2.2)
        : isMidRegionalZoom
          ? Math.round(25000 + hub.buzzScore * 950)
          : Math.round(130000 + hub.buzzScore * 4500);

      if (!isCloseCityZoom && maps3dLib.Polygon3DElement) {
        try {
          const hexRadius = isMidRegionalZoom ? 0.15 : 0.62;
          const column = new maps3dLib.Polygon3DElement({
            outerCoordinates: createHexagonFootprint(
              hub.position.lat,
              hub.position.lng,
              hexRadius,
              Math.round(markerAltitude * 0.68)
            ),
            fillColor: isSelected
              ? 'rgba(255, 255, 255, 0.38)'
              : 'rgba(228, 228, 231, 0.16)',
            strokeColor: isSelected ? '#ffffff' : '#a1a1aa',
            strokeWidth: isSelected ? 2.5 : 1.2,
            altitudeMode: 'RELATIVE_TO_GROUND',
            extruded: true,
          });
          mapEl.appendChild(column);
          overlayNodesRef.current.push(column);
        } catch {
          // ignore
        }
      }

      const markerEl = new MarkerCtor({
        position: {
          lat: hub.position.lat,
          lng: hub.position.lng,
          altitude: markerAltitude,
        },
        altitudeMode: 'RELATIVE_TO_GROUND',
        extruded: true,
        title: `#${rank} ${hub.name}: ${hub.topTrendTitle}`,
        collisionBehavior: isSelected || rank <= 10 ? 'REQUIRED' : 'REQUIRED_AND_HIDES_OPTIONAL',
      });

      // Attach custom SVG Trend Callout Card directly onto the 3D marker
      try {
        const template = document.createElement('template');
        template.innerHTML = buildMonotone3DTrendCardSvg(hub, rank, isSelected, monotoneTheme, lang);
        markerEl.appendChild(template);
      } catch {
        // fallback if template rejected
      }

      markerEl.addEventListener('gmp-click', () => {
        onSelectHub(hub);
      });

      mapEl.appendChild(markerEl);
      overlayNodesRef.current.push(markerEl);
    });
  }, [
    hubs,
    arcs,
    selectedHub,
    showArcs,
    viewMode,
    monotoneTheme,
    lang,
    is3DReady,
    maps3dLib,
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
            return (
              <AdvancedMarker
                key={hub.id}
                position={hub.position}
                zIndex={isSelected ? 100 : 50 - idx}
                onClick={() => onSelectHub(hub)}
              >
                <div
                  className={`onmap-trend-card ${isSelected ? 'selected' : ''} ${rank <= 4 ? 'top-tier' : ''}`}
                  style={dx || dy ? { transform: `translate(${dx}px, ${dy}px)` } : undefined}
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
      <div ref={containerRef} className="gmp-3d-host" />
      {!is3DReady && (
        <div className="globe-loading-overlay">
          <div className="pulse-ring" />
          <span>{lang === 'ko' ? '모노톤 3D 지구본 초기화 중…' : 'Initializing Monotone 3D Globe…'}</span>
        </div>
      )}
    </div>
  );
};
