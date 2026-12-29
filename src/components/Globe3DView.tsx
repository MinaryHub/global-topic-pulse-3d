import React, { useEffect, useRef, useState } from 'react';
import { Map as GoogleMap2D, AdvancedMarker, InfoWindow, useMapsLibrary } from '@vis.gl/react-google-maps';
import type { GlobalHub, ResonanceArc, TopicCategory } from '../types';

export type CameraPreset = 'ORBIT' | 'REGIONAL' | 'CITY_3D';

interface Globe3DViewProps {
  hubs: GlobalHub[];
  arcs: ResonanceArc[];
  selectedHub: GlobalHub | null;
  onSelectHub: (hub: GlobalHub) => void;
  mapId: string;
  viewMode: '3D' | '2D';
  onViewModeFallback: (reason: string) => void;
  mapStyle3D: 'HYBRID' | 'SATELLITE';
  showArcs: boolean;
  isOrbiting: boolean;
  cameraCommand: {
    seq: number;
    preset: CameraPreset;
    target?: { lat: number; lng: number };
  };
}

const CATEGORY_COLORS: Record<TopicCategory, { hex: string; border: string; glow: string; label: string }> = {
  BREAKING: { hex: '#38bdf8', border: '#e0f2fe', glow: 'rgba(56, 189, 248, 0.42)', label: '뉴스 속보' },
  SNS: { hex: '#e879f9', border: '#fae8ff', glow: 'rgba(232, 121, 249, 0.45)', label: 'SNS 화제' },
  TECH: { hex: '#34d399', border: '#d1fae5', glow: 'rgba(52, 211, 153, 0.42)', label: '테크·과학' },
  ECONOMY: { hex: '#fbbf24', border: '#fef3c7', glow: 'rgba(251, 191, 36, 0.42)', label: '경제·시장' },
  CULTURE: { hex: '#fb7185', border: '#ffe4e6', glow: 'rgba(251, 113, 133, 0.42)', label: '문화·스포츠' },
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

// Type-safe runtime subset for Maps 3D library constructors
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
  PopoverElement?: new (options?: Record<string, unknown>) => HTMLElement & { open?: boolean };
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
  onViewModeFallback,
  mapStyle3D,
  showArcs,
  isOrbiting,
  cameraCommand,
}) => {
  const maps3dLib = useMapsLibrary('maps3d') as unknown as Maps3DRuntimeLibrary | null;
  const markerLib = useMapsLibrary('marker') as unknown as {
    PinElement?: new (opts?: Record<string, unknown>) => HTMLElement;
  } | null;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const map3dRef = useRef<InstanceType<Maps3DRuntimeLibrary['Map3DElement']> | null>(null);
  const overlayNodesRef = useRef<HTMLElement[]>([]);
  const [currentRange, setCurrentRange] = useState<number>(16500000);
  const [is3DReady, setIs3DReady] = useState(false);

  // Check WebGL2 support upfront to avoid CF3 crash in headless / restricted GPU environments
  useEffect(() => {
    if (viewMode !== '3D') return;
    try {
      const canvas = document.createElement('canvas');
      const gl2 = canvas.getContext('webgl2');
      if (!gl2) {
        onViewModeFallback('현재 브라우저 환경에서 WebGL2 3D 가속을 사용할 수 없어 2D 인터랙티브 지도로 자동 전환되었습니다.');
      }
    } catch {
      onViewModeFallback('WebGL2 초기화 중 제한이 감지되어 2D 지도로 전환되었습니다.');
    }
  }, [viewMode, onViewModeFallback]);

  // Mount Map3DElement inside container when in 3D mode
  useEffect(() => {
    if (viewMode !== '3D' || !maps3dLib || !containerRef.current) return;

    let mapEl: InstanceType<Maps3DRuntimeLibrary['Map3DElement']> | null = null;
    try {
      mapEl = new maps3dLib.Map3DElement({
        center: { lat: 24.0, lng: 126.5, altitude: 0 },
        range: 16500000,
        tilt: 22,
        heading: 0,
        mode: mapStyle3D,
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
      onViewModeFallback('3D 지구본 렌더러 초기화에 실패하여 2D 지도로 전환합니다.');
      return undefined;
    }
  }, [viewMode, maps3dLib]);

  // Sync 3D map mode (HYBRID / SATELLITE)
  useEffect(() => {
    if (map3dRef.current) {
      map3dRef.current.mode = mapStyle3D;
    }
  }, [mapStyle3D]);

  // Execute smooth 3D camera flights on command or hub selection
  useEffect(() => {
    const mapEl = map3dRef.current;
    if (viewMode !== '3D' || !is3DReady || !mapEl || cameraCommand.seq === 0) return;

    try {
      mapEl.stopCameraAnimation?.();
    } catch {
      // ignore if no animation active
    }

    const target = cameraCommand.target ?? selectedHub?.position ?? { lat: 24.0, lng: 126.5 };

    if (cameraCommand.preset === 'ORBIT') {
      const endCam = {
        center: { lat: target.lat, lng: target.lng, altitude: 0 },
        range: 16500000,
        tilt: 22,
        heading: 0,
      };
      if (typeof mapEl.flyCameraTo === 'function') {
        mapEl.flyCameraTo({ endCamera: endCam, durationMillis: 2000 });
      } else {
        mapEl.center = endCam.center;
        mapEl.range = endCam.range;
        mapEl.tilt = endCam.tilt;
      }
    } else if (cameraCommand.preset === 'REGIONAL') {
      const endCam = {
        center: { lat: target.lat, lng: target.lng, altitude: 0 },
        range: 2400000,
        tilt: 42,
        heading: 8,
      };
      if (typeof mapEl.flyCameraTo === 'function') {
        mapEl.flyCameraTo({ endCamera: endCam, durationMillis: 1900 });
      } else {
        mapEl.center = endCam.center;
        mapEl.range = endCam.range;
        mapEl.tilt = endCam.tilt;
      }
    } else if (cameraCommand.preset === 'CITY_3D') {
      const endCam = {
        center: { lat: target.lat, lng: target.lng, altitude: 45 },
        range: 2800,
        tilt: 66,
        heading: 24,
      };
      if (typeof mapEl.flyCameraTo === 'function') {
        mapEl.flyCameraTo({ endCamera: endCam, durationMillis: 2400 });
      } else {
        mapEl.center = endCam.center;
        mapEl.range = endCam.range;
        mapEl.tilt = endCam.tilt;
      }
    }
  }, [cameraCommand, viewMode, is3DReady]);

  // Continuous 360-degree orbital rotation toggle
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

    const c = mapEl.center || { lat: 22, lng: 126.5, altitude: 0 };
    const lat = typeof c.lat === 'number' ? c.lat : 22;
    const lng = typeof c.lng === 'number' ? c.lng : 126.5;
    const range = typeof mapEl.range === 'number' ? mapEl.range : 15500000;
    const tilt = typeof mapEl.tilt === 'number' ? Math.max(25, mapEl.tilt) : 45;

    if (typeof mapEl.flyCameraAround === 'function') {
      mapEl.flyCameraAround({
        camera: {
          center: { lat, lng, altitude: 0 },
          range,
          tilt,
          heading: mapEl.heading || 0,
        },
        durationMillis: 75000,
        rounds: 1,
      });
    }
  }, [isOrbiting, viewMode, is3DReady]);

  // Render interactive 3D Markers, 3D Popover, extruded 3D topic pulse pillars, and geodesic 3D signal arcs
  useEffect(() => {
    const mapEl = map3dRef.current;
    if (viewMode !== '3D' || !is3DReady || !mapEl || !maps3dLib) return;

    overlayNodesRef.current.forEach((node) => node.remove());
    overlayNodesRef.current = [];

    const isCloseCityZoom = currentRange < 120000;
    const isMidRegionalZoom = currentRange >= 120000 && currentRange < 3500000;

    // 1. Render 3D Geodesic Resonance Arcs between cities sharing hot global topics
    if (showArcs && !isCloseCityZoom && maps3dLib.Polyline3DElement) {
      for (const arc of arcs) {
        try {
          const theme = CATEGORY_COLORS[arc.category] || CATEGORY_COLORS.BREAKING;
          const peakAlt = isMidRegionalZoom ? 220000 : 780000;
          const arcLine = new maps3dLib.Polyline3DElement({
            coordinates: buildElevatedArcPath(arc.from, arc.to, peakAlt),
            strokeColor: theme.hex,
            outerColor: '#ffffff',
            strokeWidth: 3,
            outerWidth: 0.25,
            altitudeMode: 'RELATIVE_TO_GROUND',
            geodesic: false,
            drawsOccludedSegments: false,
          });
          mapEl.appendChild(arcLine);
          overlayNodesRef.current.push(arcLine);
        } catch {
          // skip unsupported polyline options silently
        }
      }
    }

    // 2. Render Interactive 3D Markers + Extruded 3D Buzz Pillars for each Country/City Hub
    const MarkerCtor = maps3dLib.Marker3DInteractiveElement || maps3dLib.Marker3DElement;

    for (const hub of hubs) {
      const isSelected = selectedHub?.id === hub.id;
      const theme = CATEGORY_COLORS[hub.dominantCategory] || CATEGORY_COLORS.BREAKING;
      const topKeyword = hub.keywords[0] ? `#${hub.keywords[0]}` : theme.label;

      const markerAltitude = isCloseCityZoom
        ? Math.round(140 + hub.buzzScore * 2.6)
        : isMidRegionalZoom
          ? Math.round(28000 + hub.buzzScore * 1100)
          : Math.round(140000 + hub.buzzScore * 5200);

      // Extruded 3D hexagonal buzz column visible from space & regional views
      if (!isCloseCityZoom && maps3dLib.Polygon3DElement) {
        try {
          const hexRadius = isMidRegionalZoom ? 0.16 : 0.68;
          const column = new maps3dLib.Polygon3DElement({
            outerCoordinates: createHexagonFootprint(
              hub.position.lat,
              hub.position.lng,
              hexRadius,
              Math.round(markerAltitude * 0.72)
            ),
            fillColor: theme.glow,
            strokeColor: isSelected ? '#ffffff' : theme.hex,
            strokeWidth: isSelected ? 3 : 1.5,
            altitudeMode: 'RELATIVE_TO_GROUND',
            extruded: true,
          });
          mapEl.appendChild(column);
          overlayNodesRef.current.push(column);
        } catch {
          // skip if polygon 3d options differ
        }
      }

      // Optional 3D Popover for the selected city marker
      let popoverEl: (HTMLElement & { open?: boolean }) | null = null;
      if (isSelected && maps3dLib.PopoverElement) {
        try {
          popoverEl = new maps3dLib.PopoverElement({ open: true });
          const card = document.createElement('div');
          card.style.cssText =
            'padding:10px 12px;max-width:250px;background:#091224;color:#f8fafc;border-radius:10px;font-family:Noto Sans KR,sans-serif;line-height:1.4;';
          const header = document.createElement('div');
          header.style.cssText = 'font-size:12px;font-weight:700;color:#38bdf8;margin-bottom:4px;';
          header.textContent = `${hub.name} (${hub.countryName}) · 화제성 ${hub.buzzScore}`;
          const body = document.createElement('div');
          body.style.cssText = 'font-size:12px;color:#e2e8f0;';
          body.textContent = hub.leadHeadline;
          card.appendChild(header);
          card.appendChild(body);
          popoverEl.appendChild(card);
        } catch {
          popoverEl = null;
        }
      }

      const markerOptions: Record<string, unknown> = {
        position: {
          lat: hub.position.lat,
          lng: hub.position.lng,
          altitude: markerAltitude,
        },
        altitudeMode: 'RELATIVE_TO_GROUND',
        extruded: true,
        label: `${hub.name} · ${topKeyword}`,
        title: `${hub.name} (${hub.countryName}) — ${hub.leadHeadline}`,
        collisionBehavior: isSelected || hub.buzzScore >= 80 ? 'REQUIRED' : 'REQUIRED_AND_HIDES_OPTIONAL',
      };
      if (popoverEl) {
        markerOptions.gmpPopoverTargetElement = popoverEl;
      }

      const markerEl = new MarkerCtor(markerOptions);

      // Customize 3D Pin appearance with category color and buzz score glyph
      if (markerLib?.PinElement) {
        try {
          const pin = new markerLib.PinElement({
            background: isSelected ? '#ffffff' : theme.hex,
            borderColor: isSelected ? theme.hex : theme.border,
            glyphColor: '#040814',
            glyphText: String(hub.buzzScore),
            scale: isSelected ? 1.32 : 1.05,
          });
          markerEl.appendChild(pin);
        } catch {
          // default 3D pin fallback
        }
      }

      const handleMarkerClick = () => {
        onSelectHub(hub);
      };
      markerEl.addEventListener('gmp-click', handleMarkerClick);

      mapEl.appendChild(markerEl);
      overlayNodesRef.current.push(markerEl);

      if (popoverEl) {
        mapEl.appendChild(popoverEl);
        overlayNodesRef.current.push(popoverEl);
      }
    }
  }, [hubs, arcs, selectedHub, showArcs, viewMode, is3DReady, maps3dLib, markerLib, currentRange < 120000, currentRange < 3500000]);

  if (viewMode === '2D') {
    return (
      <div className="map-stage">
        <GoogleMap2D
          defaultCenter={selectedHub?.position ?? { lat: 25, lng: 126.5 }}
          defaultZoom={3}
          mapId={mapId}
          colorScheme="DARK"
          gestureHandling="greedy"
          disableDefaultUI={false}
          internalUsageAttributionIds={['gmp_git_agentskills_v1']}
          style={{ width: '100%', height: '100%' }}
        >
          {hubs.map((hub) => {
            const theme = CATEGORY_COLORS[hub.dominantCategory] || CATEGORY_COLORS.BREAKING;
            const isSelected = selectedHub?.id === hub.id;
            return (
              <AdvancedMarker
                key={hub.id}
                position={hub.position}
                title={`${hub.name} — ${hub.leadHeadline}`}
                onClick={() => onSelectHub(hub)}
              >
                <div
                  className={`marker-2d-pill ${isSelected ? 'selected' : ''}`}
                  style={{
                    borderColor: theme.hex,
                    boxShadow: `0 0 18px ${theme.glow}`,
                  }}
                >
                  <span className="marker-2d-score" style={{ background: theme.hex }}>
                    {hub.buzzScore}
                  </span>
                  <span className="marker-2d-city">{hub.name}</span>
                  {hub.keywords[0] && <span className="marker-2d-tag">#{hub.keywords[0]}</span>}
                </div>
              </AdvancedMarker>
            );
          })}

          {selectedHub && (
            <InfoWindow position={selectedHub.position} onCloseClick={() => {}}>
              <div style={{ color: '#0f172a', maxWidth: 240, padding: '2px 4px' }}>
                <strong style={{ fontSize: 13 }}>
                  {selectedHub.name} ({selectedHub.countryName})
                </strong>
                <p style={{ margin: '4px 0 0', fontSize: 12, lineHeight: 1.4 }}>
                  {selectedHub.leadHeadline}
                </p>
              </div>
            </InfoWindow>
          )}
        </GoogleMap2D>
      </div>
    );
  }

  return (
    <div className="map-stage">
      <div ref={containerRef} className="gmp-3d-host" />
      {!is3DReady && (
        <div className="globe-loading-overlay">
          <div className="pulse-ring" />
          <span>3D 지구본 지형 및 실시간 글로벌 토픽 레이어 동기화 중…</span>
        </div>
      )}
    </div>
  );
};
