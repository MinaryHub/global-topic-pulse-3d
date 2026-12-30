import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Compass,
  Contrast,
  Globe,
  Languages,
  Map as MapIcon,
  Orbit,
  RefreshCw,
  Share2,
} from 'lucide-react';
import { Globe3DView, type CameraPreset } from './components/Globe3DView';
import { CitySearchBar } from './components/CitySearchBar';
import { MapTrendPopover } from './components/TopicDetailDrawer';
import { VersionModal } from './components/VersionModal';
import { CATEGORY_THEME, UI_COPY } from './i18n';
import type {
  GlobalHub,
  Lang,
  MonotoneTheme,
  PulseResponse,
  RegionGroup,
  TopicCategory,
} from './types';

declare const __APP_VERSION__: string;

type CategoryFilter = 'ALL' | TopicCategory;

const REGION_CENTERS: Array<{ id: RegionGroup; center?: { lat: number; lng: number } }> = [
  { id: 'ALL' },
  { id: 'AMER_N', center: { lat: 39.5, lng: -95.0 } },
  { id: 'EUR', center: { lat: 48.8, lng: 10.0 } },
  { id: 'APAC', center: { lat: 26.0, lng: 124.0 } },
  { id: 'AMER_S', center: { lat: -14.0, lng: -60.0 } },
  { id: 'MEA', center: { lat: 18.0, lng: 34.0 } },
];

const CATEGORY_KEYS: CategoryFilter[] = ['ALL', 'BREAKING', 'SNS', 'TECH', 'ECONOMY', 'CULTURE'];

export default function App() {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const mapId = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID';

  // English is the default language; support ?lang=ko URL override
  const [lang, setLang] = useState<Lang>(() => {
    const param = new URLSearchParams(window.location.search).get('lang');
    return param === 'ko' ? 'ko' : 'en';
  });
  const copy = UI_COPY[lang];

  const [monotoneTheme, setMonotoneTheme] = useState<MonotoneTheme>('DARK');
  // 3D Globe is always the default view mode unless ?view=2d is explicitly passed
  const [viewMode, setViewMode] = useState<'3D' | '2D'>(() => {
    const m = new URLSearchParams(window.location.search).get('view');
    return m === '2d' ? '2D' : '3D';
  });

  const [pulse, setPulse] = useState<PulseResponse | null>(null);
  const [customHubs, setCustomHubs] = useState<GlobalHub[]>([]);
  const [selectedHub, setSelectedHub] = useState<GlobalHub | null>(null);
  const [loadingPulse, setLoadingPulse] = useState<boolean>(true);
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);
  const [versionModalOpen, setVersionModalOpen] = useState<boolean>(false);

  const [regionFilter, setRegionFilter] = useState<RegionGroup>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');

  const [showArcs, setShowArcs] = useState<boolean>(true);
  const [isOrbiting, setIsOrbiting] = useState<boolean>(false);
  const [cameraCommand, setCameraCommand] = useState<{
    seq: number;
    preset: CameraPreset;
    target?: { lat: number; lng: number };
  }>({ seq: 0, preset: 'ORBIT' });

  const [alertMessage, setAlertMessage] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title =
      lang === 'ko'
        ? '펄스 3D — 전 세계 실시간 트렌드 3D 지도'
        : 'PULSE 3D — Real-Time Global Trends 3D Map';
  }, [lang]);

  useEffect(() => {
    (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
      setAlertMessage(UI_COPY[lang].authFailure);
    };
  }, [lang]);

  const triggerCamera = useCallback((preset: CameraPreset, target?: { lat: number; lng: number }) => {
    setIsOrbiting(false);
    setCameraCommand((prev) => ({
      seq: prev.seq + 1,
      preset,
      target,
    }));
  }, []);

  const loadPulse = useCallback(
    async (activeLang: Lang, opts?: { manual?: boolean; retryMaps?: boolean }) => {
      setLoadingPulse(true);
      try {
        const qs = new URLSearchParams({ lang: activeLang });
        if (opts?.manual) qs.set('refresh', '1');
        if (opts?.retryMaps) qs.set('retryMaps', '1');

        const resp = await fetch(`/api/topics/pulse?${qs.toString()}`);
        const data: PulseResponse & { error?: string } = await resp.json().catch(() => ({
          version: __APP_VERSION__,
          lang: activeLang,
          updatedAt: new Date().toISOString(),
          hubs: [],
          arcs: [],
          globalSnsTags: [],
          error: UI_COPY[activeLang].networkError,
        }));

        if (!resp.ok) {
          setAlertMessage(data.mapsError || data.error || `Error (${resp.status})`);
          return;
        }

        if (data.mapsError) {
          setAlertMessage(data.mapsError);
        } else if (opts?.retryMaps) {
          setAlertMessage(null);
        }

        setPulse(data);
      } catch {
        setAlertMessage(UI_COPY[activeLang].networkError);
      } finally {
        setLoadingPulse(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadPulse(lang);
  }, [lang, loadPulse]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void loadPulse(lang);
    }, 45_000);
    return () => window.clearInterval(timer);
  }, [lang, loadPulse]);

  const inspectHubOnMap = useCallback(
    async (hub: GlobalHub, flyPreset: CameraPreset = 'REGIONAL') => {
      setSelectedHub(hub);
      triggerCamera(flyPreset, hub.position);
      setLoadingDetail(true);
      try {
        const qs = new URLSearchParams({ lang });
        if (hub.id.startsWith('custom-')) {
          qs.set('placeId', hub.placeId);
        } else {
          qs.set('hubId', hub.id);
        }
        const resp = await fetch(`/api/topics/location?${qs.toString()}`);
        const detail = await resp.json().catch(() => null);
        if (!resp.ok) {
          setAlertMessage(detail?.error || `Error (${resp.status})`);
          return;
        }
        setSelectedHub({ ...detail, rank: hub.rank });
      } catch {
        setAlertMessage(copy.networkError);
      } finally {
        setLoadingDetail(false);
      }
    },
    [lang, triggerCamera, copy.networkError]
  );

  useEffect(() => {
    if (!selectedHub) return;
    void inspectHubOnMap(selectedHub, 'REGIONAL');
  }, [lang]);

  const handleSelectSearchedPlace = useCallback(
    async (placeId: string, label: string, sessionToken: string) => {
      setLoadingDetail(true);
      try {
        const qs = new URLSearchParams({ placeId, sessionToken, lang });
        const resp = await fetch(`/api/topics/location?${qs.toString()}`);
        const detail: GlobalHub & { error?: string } = await resp
          .json()
          .catch(() => ({} as GlobalHub & { error?: string }));
        if (!resp.ok || !detail?.position) {
          setAlertMessage(detail?.error || `Could not load trends for '${label}'.`);
          return;
        }
        setCustomHubs((prev) => [detail, ...prev.filter((h) => h.placeId !== detail.placeId)]);
        setSelectedHub(detail);
        setViewMode('3D');
        triggerCamera('CITY_3D', detail.position);
      } catch {
        setAlertMessage(copy.networkError);
      } finally {
        setLoadingDetail(false);
      }
    },
    [lang, triggerCamera, copy.networkError]
  );

  const allHubs = useMemo(() => {
    const base = pulse?.hubs ?? [];
    const existingPlaceIds = new Set(base.map((h) => h.placeId));
    const extras = customHubs.filter((c) => !existingPlaceIds.has(c.placeId));
    return [...extras, ...base];
  }, [pulse, customHubs]);

  const filteredHubs = useMemo(() => {
    return allHubs.filter((h) => {
      const regionMatch =
        regionFilter === 'ALL' || h.region === regionFilter || h.region === 'CUSTOM';
      if (!regionMatch) return false;
      if (categoryFilter === 'ALL') return true;
      if (h.dominantCategory === categoryFilter) return true;
      return h.previewTopics.some((t) => t.category === categoryFilter);
    });
  }, [allHubs, regionFilter, categoryFilter]);

  const totalSignals = useMemo(
    () => allHubs.reduce((sum, h) => sum + (h.counts?.total || 0), 0),
    [allHubs]
  );

  const handleViewModeFallback = useCallback(() => {
    setViewMode('2D');
  }, []);

  return (
    <div className={`app-shell theme-${monotoneTheme.toLowerCase()}`}>
      {(!apiKey || alertMessage) && (
        <div role="alert" className="maps-alert-banner">
          <AlertTriangle size={15} />
          <span>{!apiKey ? copy.missingKey : alertMessage}</span>
          {apiKey && (
            <div className="alert-actions">
              <button
                type="button"
                onClick={() => void loadPulse(lang, { manual: true, retryMaps: true })}
                className="alert-btn"
              >
                {copy.retry}
              </button>
              <button type="button" onClick={() => setAlertMessage(null)} className="alert-btn">
                {copy.dismiss}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Full-Viewport Simple-Tone 3D Globe (Default) / 2D Map Stage + Colorful Trends */}
      {apiKey ? (
        <APIProvider
          key={`gmp-${lang}`}
          apiKey={apiKey}
          language={lang}
          region={lang === 'ko' ? 'KR' : 'US'}
        >
          <Globe3DView
            hubs={filteredHubs}
            arcs={pulse?.arcs ?? []}
            selectedHub={selectedHub}
            onSelectHub={(hub) => void inspectHubOnMap(hub, 'REGIONAL')}
            mapId={mapId}
            viewMode={viewMode}
            monotoneTheme={monotoneTheme}
            lang={lang}
            onViewModeFallback={handleViewModeFallback}
            showArcs={showArcs}
            isOrbiting={isOrbiting}
            cameraCommand={cameraCommand}
          />
        </APIProvider>
      ) : (
        <div className="map-stage" />
      )}

      {/* Minimal Floating Top Command Capsule (No Side Menus) */}
      <header className="floating-top-hud">
        <div className="hud-brand">
          <img src="/icon.svg" alt="PULSE 3D icon" className="hud-app-icon" />
          <div className="hud-brand-text">
            <div className="hud-title-row">
              <h1>{copy.brandName}</h1>
              <button
                type="button"
                className="version-badge-btn"
                onClick={() => setVersionModalOpen(true)}
                title={copy.versionTitle}
              >
                v{pulse?.version ?? __APP_VERSION__}
              </button>
            </div>
            <span className="hud-sub-status">
              <span className="mono-live-dot" />
              {loadingPulse ? copy.liveSyncing : copy.spotsActive(allHubs.length, totalSignals)}
            </span>
          </div>
        </div>

        <CitySearchBar
          lang={lang}
          onSelectPlaceId={handleSelectSearchedPlace}
          onError={(msg) => setAlertMessage(msg)}
        />

        {/* Inline Category Pills with Vivid Category Accent Dots */}
        <div className="hud-category-group" role="group" aria-label="Topic categories">
          {CATEGORY_KEYS.map((cat) => {
            const isActive = categoryFilter === cat;
            const catTheme = cat !== 'ALL' ? CATEGORY_THEME[cat] : null;
            return (
              <button
                key={cat}
                type="button"
                className={`hud-pill ${isActive ? 'active' : ''}`}
                style={
                  isActive && catTheme
                    ? {
                        background: catTheme.color,
                        color: catTheme.textOnFill,
                        boxShadow: `0 0 14px ${catTheme.glow}`,
                      }
                    : undefined
                }
                onClick={() => setCategoryFilter(cat)}
              >
                {catTheme && (
                  <span
                    className="hud-cat-dot"
                    style={{
                      background: isActive ? catTheme.textOnFill : catTheme.color,
                    }}
                  />
                )}
                <span>{copy.categories[cat]}</span>
              </button>
            );
          })}
        </div>

        {/* Map & Language Controls */}
        <div className="hud-controls">
          <button
            type="button"
            className="hud-ctrl-btn lang-switch-btn"
            onClick={() => setLang((prev) => (prev === 'en' ? 'ko' : 'en'))}
            title="Switch Language (English / 한국어)"
          >
            <Languages size={14} />
            <span className={lang === 'en' ? 'lang-active' : 'lang-dim'}>EN</span>
            <span className="lang-sep">/</span>
            <span className={lang === 'ko' ? 'lang-active' : 'lang-dim'}>한</span>
          </button>

          <button
            type="button"
            className={`hud-ctrl-btn ${viewMode === '3D' ? 'active' : ''}`}
            onClick={() => setViewMode((m) => (m === '3D' ? '2D' : '3D'))}
            title="Toggle 3D Globe / 2D Map"
          >
            {viewMode === '3D' ? <Globe size={14} /> : <MapIcon size={14} />}
            <span>{viewMode === '3D' ? copy.view3D : copy.view2D}</span>
          </button>

          <button
            type="button"
            className="hud-ctrl-btn"
            onClick={() => setMonotoneTheme((t) => (t === 'DARK' ? 'SILVER' : 'DARK'))}
            title="Switch Simple Map Tone"
          >
            <Contrast size={14} />
            <span>{monotoneTheme === 'DARK' ? copy.toneDark : copy.toneSilver}</span>
          </button>

          {viewMode === '3D' && (
            <>
              <button
                type="button"
                className="hud-ctrl-btn icon-only"
                onClick={() => triggerCamera('ORBIT', { lat: 25.0, lng: 122.0 })}
                title={copy.orbitView}
              >
                <Compass size={14} />
              </button>
              <button
                type="button"
                className={`hud-ctrl-btn icon-only ${isOrbiting ? 'active' : ''}`}
                onClick={() => setIsOrbiting((v) => !v)}
                title={copy.autoOrbit}
              >
                <Orbit size={14} />
              </button>
              <button
                type="button"
                className={`hud-ctrl-btn icon-only ${showArcs ? 'active' : ''}`}
                onClick={() => setShowArcs((v) => !v)}
                title={copy.arcsLabel}
              >
                <Share2 size={14} />
              </button>
            </>
          )}

          <button
            type="button"
            className="hud-ctrl-btn icon-only"
            onClick={() => void loadPulse(lang, { manual: true })}
            disabled={loadingPulse}
            title={copy.refresh}
          >
            <RefreshCw size={14} className={loadingPulse ? 'spin-icon' : ''} />
          </button>
        </div>
      </header>

      {/* Bottom Compact Floating Trend Dock (Quick Jump Across Regions & Vivid Top Spots) */}
      <footer className="floating-bottom-dock">
        <div className="dock-regions">
          {REGION_CENTERS.map((r) => (
            <button
              key={r.id}
              type="button"
              className={`dock-region-btn ${regionFilter === r.id ? 'active' : ''}`}
              onClick={() => {
                setRegionFilter(r.id);
                if (r.id === 'ALL') {
                  triggerCamera('ORBIT', { lat: 25.0, lng: 122.0 });
                } else if (r.center) {
                  triggerCamera('REGIONAL', r.center);
                }
              }}
            >
              {copy.regions[r.id]}
            </button>
          ))}
        </div>

        <div className="dock-top-trends" aria-label="Top global trends">
          {filteredHubs.slice(0, 8).map((hub, idx) => {
            const rank = hub.rank ?? idx + 1;
            const isSelected = selectedHub?.id === hub.id;
            const tag = hub.keywords[0] ? `#${hub.keywords[0]}` : hub.topTrendTitle;
            const catTheme = CATEGORY_THEME[hub.dominantCategory] ?? CATEGORY_THEME.BREAKING;
            return (
              <button
                key={hub.id}
                type="button"
                className={`dock-trend-chip ${isSelected ? 'active' : ''}`}
                style={
                  {
                    '--trend-color': catTheme.color,
                    '--trend-bg': catTheme.bg,
                    '--trend-border': catTheme.border,
                    '--trend-text-on-fill': catTheme.textOnFill,
                  } as React.CSSProperties
                }
                onClick={() => void inspectHubOnMap(hub, 'REGIONAL')}
              >
                <span className="dock-chip-dot" style={{ background: catTheme.color }} />
                <span className="dock-chip-rank">#{rank}</span>
                <span className="dock-chip-city">{hub.name}</span>
                <span className="dock-chip-tag">{tag}</span>
              </button>
            );
          })}
        </div>

        <div className="dock-legal">
          <a
            href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_git_agentskills_v1"
            target="_blank"
            rel="noopener noreferrer"
          >
            {copy.terms}
          </a>
          <a
            href="https://policies.google.com/privacy?utm_campaign=gmp_git_agentskills_v1"
            target="_blank"
            rel="noopener noreferrer"
          >
            {copy.privacy}
          </a>
        </div>
      </footer>

      {/* Compact In-Map Floating Trend Popover (Opens on marker click) */}
      <MapTrendPopover
        hub={selectedHub}
        lang={lang}
        loadingDetail={loadingDetail}
        onClose={() => setSelectedHub(null)}
        onZoomToCity3D={(hub) => {
          setSelectedHub(null);
          setViewMode('3D');
          triggerCamera('CITY_3D', hub.position);
        }}
        onRefreshHub={(hub) => void inspectHubOnMap(hub, 'REGIONAL')}
      />

      {/* Version & Release Notes Modal */}
      <VersionModal
        open={versionModalOpen}
        lang={lang}
        onClose={() => setVersionModalOpen(false)}
      />
    </div>
  );
}
