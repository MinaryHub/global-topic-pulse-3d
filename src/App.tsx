import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { GlobalSummaryPanel } from './components/GlobalSummaryPanel';
import { MapTrendPopover } from './components/TopicDetailDrawer';
import { VersionModal } from './components/VersionModal';
import { CATEGORY_THEME, UI_COPY } from './i18n';
import type {
  AutocompletePrediction,
  GlobalHub,
  GlobalThemeItem,
  Lang,
  MapDisplayDensity,
  MonotoneTheme,
  PulseResponse,
  RegionGroup,
  TopicCategory,
  TopicItem,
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
const LOCAL_SNAP_PREFIX = 'pulse3d:v220:snap:';
const LOCAL_SNAP_MAX_AGE_MS = 6 * 60 * 60 * 1000;
const DETAIL_CACHE_TTL_MS = 120_000;

function readStoredPulseLocal(targetLang: Lang): PulseResponse | null {
  try {
    const raw = window.localStorage.getItem(`${LOCAL_SNAP_PREFIX}${targetLang}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts?: number; data?: PulseResponse };
    if (
      typeof parsed?.ts !== 'number' ||
      Date.now() - parsed.ts > LOCAL_SNAP_MAX_AGE_MS ||
      !Array.isArray(parsed?.data?.hubs) ||
      parsed.data.hubs.length === 0
    ) {
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function writeStoredPulseLocal(targetLang: Lang, data: PulseResponse): void {
  try {
    window.localStorage.setItem(
      `${LOCAL_SNAP_PREFIX}${targetLang}`,
      JSON.stringify({ ts: Date.now(), data })
    );
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

function createCleanHubShell(hub: GlobalHub, preserveTop1: boolean): GlobalHub {
  const seedTop1: TopicItem[] =
    preserveTop1 && hub.topTopic
      ? [
          {
            id: `${hub.id}::${hub.topTopic.id}`,
            rank: 1,
            title: hub.topTopic.translatedTitle,
            originalTitle: hub.topTopic.originalTitle,
            translatedTitle: hub.topTopic.translatedTitle,
            sourceLang: hub.topTopic.sourceLang,
            isTranslated: hub.topTopic.isTranslated,
            traffic: hub.topTopic.traffic,
            channel: hub.topTopic.channel,
            publisher: hub.topTopic.publisher,
            url: hub.topTopic.url,
            publishedAt: hub.topTopic.publishedAt,
            sourceType: hub.topTopic.sourceType,
            platform: hub.topTopic.platform,
            category: hub.topTopic.category,
            subDomain: hub.topTopic.subDomain,
            tone: hub.topTopic.tone,
            toneLabel: hub.topTopic.toneLabel,
            corroborationCount: hub.topTopic.corroborationCount,
            crossVerified: hub.topTopic.crossVerified,
            impactScore: hub.topTopic.impactScore,
          },
        ]
      : [];

  return {
    ...hub,
    topTopics: seedTop1,
    previewTopics: [],
    news: [],
    sns: [],
    trends: [],
    keywords: hub.keywords ?? [],
    intelligence: hub.intelligence ?? null,
    weather: hub.weather ?? null,
  };
}

export default function App() {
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

  // 0ms frame-1 bootstrap from localStorage snapshot if available
  const initialBootPulseRef = useRef<PulseResponse | null | undefined>(undefined);
  if (initialBootPulseRef.current === undefined) {
    initialBootPulseRef.current = readStoredPulseLocal(lang);
  }
  const [pulse, setPulse] = useState<PulseResponse | null>(initialBootPulseRef.current);
  const [customHubs, setCustomHubs] = useState<GlobalHub[]>([]);
  const [selectedHub, setSelectedHub] = useState<GlobalHub | null>(null);
  const [loadingPulse, setLoadingPulse] = useState<boolean>(!initialBootPulseRef.current);
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);
  const [versionModalOpen, setVersionModalOpen] = useState<boolean>(false);
  const [summaryOpen, setSummaryOpen] = useState<boolean>(() => window.innerWidth >= 960);
  const [displayDensity, setDisplayDensity] = useState<MapDisplayDensity>('AUTO');
  const [activeTheme, setActiveTheme] = useState<GlobalThemeItem | null>(null);

  const [regionFilter, setRegionFilter] = useState<RegionGroup>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');

  const [showArcs, setShowArcs] = useState<boolean>(false);
  const [isOrbiting, setIsOrbiting] = useState<boolean>(false);
  const [cameraCommand, setCameraCommand] = useState<{
    seq: number;
    preset: CameraPreset;
    target?: { lat: number; lng: number };
  }>({ seq: 0, preset: 'ORBIT' });

  const [alertMessage, setAlertMessage] = useState<string | null>(null);

  const detailAbortRef = useRef<AbortController | null>(null);
  const detailReqSeqRef = useRef<number>(0);
  const prevLangRef = useRef<Lang>(lang);
  const currentLangRef = useRef<Lang>(lang);
  currentLangRef.current = lang;
  const selectedHubRef = useRef<GlobalHub | null>(selectedHub);
  selectedHubRef.current = selectedHub;

  const pulseMemCacheRef = useRef<Partial<Record<Lang, { ts: number; data: PulseResponse }>>>(
    initialBootPulseRef.current
      ? { [lang]: { ts: Date.now(), data: initialBootPulseRef.current } }
      : {}
  );
  const detailCacheRef = useRef<Map<string, { ts: number; hub: GlobalHub }>>(new Map());
  const detailInFlightRef = useRef<Map<string, Promise<GlobalHub | null>>>(new Map());

  useEffect(() => {
    setActiveTheme(null);
    document.documentElement.lang = lang;
    document.title =
      lang === 'ko'
        ? '펄스 3D — 전 세계 실시간 트렌드 3D 지도'
        : 'PULSE 3D — Real-Time Global Trends 3D Map';
  }, [lang]);

  const triggerCamera = useCallback((preset: CameraPreset, target?: { lat: number; lng: number }) => {
    setIsOrbiting(false);
    setCameraCommand((prev) => ({
      seq: prev.seq + 1,
      preset,
      target,
    }));
  }, []);

  const loadPulse = useCallback(async (activeLang: Lang, opts?: { manual?: boolean; silent?: boolean }) => {
    if (!opts?.silent) {
      setLoadingPulse(true);
    }
    try {
      const qs = new URLSearchParams({ lang: activeLang });
      if (opts?.manual) qs.set('refresh', '1');

      const resp = await fetch(`/api/topics/pulse?${qs.toString()}`, {
        cache: opts?.manual ? 'no-store' : 'default',
      });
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
        if (!opts?.silent) {
          setAlertMessage(data.error || `Error (${resp.status})`);
        }
        return;
      }

      if (Array.isArray(data.hubs) && data.hubs.length > 0) {
        pulseMemCacheRef.current[activeLang] = { ts: Date.now(), data };
        writeStoredPulseLocal(activeLang, data);
      }

      if (activeLang === currentLangRef.current) {
        setAlertMessage(null);
        setPulse(data);
      }
    } catch {
      if (!opts?.silent && activeLang === currentLangRef.current) {
        setAlertMessage(UI_COPY[activeLang].networkError);
      }
    } finally {
      if (!opts?.silent) {
        setLoadingPulse(false);
      }
    }
  }, []);

  useEffect(() => {
    // Instant hydration on language toggle from in-memory or localStorage before background sync
    const cached = pulseMemCacheRef.current[lang]?.data ?? readStoredPulseLocal(lang);
    if (cached && cached.hubs.length > 0) {
      setPulse(cached);
    }
    void loadPulse(lang, { silent: Boolean(cached) });
  }, [lang, loadPulse]);

  // Idle background preload of alternate language (EN <-> KO) for 0ms language switches
  useEffect(() => {
    const otherLang: Lang = lang === 'en' ? 'ko' : 'en';
    const existing = pulseMemCacheRef.current[otherLang];
    if (existing && Date.now() - existing.ts < 180_000) return;

    const timer = window.setTimeout(() => {
      void loadPulse(otherLang, { silent: true });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [lang, loadPulse]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void loadPulse(lang, { silent: true });
    }, 45_000);
    return () => window.clearInterval(timer);
  }, [lang, loadPulse]);

  const prefetchHubDetail = useCallback(
    (hub: GlobalHub) => {
      if (!hub || hub.id.startsWith('custom-')) return;
      const cacheKey = `${hub.id}:${lang}`;
      const cached = detailCacheRef.current.get(cacheKey);
      if (cached && Date.now() - cached.ts < DETAIL_CACHE_TTL_MS) return;
      if (detailInFlightRef.current.has(cacheKey)) return;

      const qs = new URLSearchParams({ lang, hubId: hub.id });
      const promise = fetch(`/api/topics/location?${qs.toString()}`, { cache: 'default' })
        .then(async (resp) => {
          if (!resp.ok) return null;
          const detail = (await resp.json().catch(() => null)) as GlobalHub | null;
          if (!detail) return null;
          const enriched: GlobalHub = {
            ...detail,
            rank: hub.rank,
            velocity: detail.velocity ?? hub.velocity,
            momentumScore: detail.momentumScore ?? hub.momentumScore,
          };
          detailCacheRef.current.set(cacheKey, { ts: Date.now(), hub: enriched });
          return enriched;
        })
        .catch(() => null)
        .finally(() => {
          detailInFlightRef.current.delete(cacheKey);
        });
      detailInFlightRef.current.set(cacheKey, promise);
    },
    [lang]
  );

  const inspectHubOnMap = useCallback(
    async (
      hub: GlobalHub,
      flyPreset: CameraPreset = 'REGIONAL',
      opts?: { clearTop1?: boolean; forceRefresh?: boolean }
    ) => {
      detailAbortRef.current?.abort();
      const controller = new AbortController();
      detailAbortRef.current = controller;
      const reqSeq = ++detailReqSeqRef.current;

      setAlertMessage(null);
      if (window.innerWidth < 960) {
        setSummaryOpen(false);
      }
      if (!hub.id.startsWith('custom-')) {
        setCustomHubs([]);
      }

      const cacheKey = `${hub.id}:${lang}`;
      if (!hub.id.startsWith('custom-') && !opts?.forceRefresh) {
        const cached = detailCacheRef.current.get(cacheKey);
        if (cached && Date.now() - cached.ts < DETAIL_CACHE_TTL_MS) {
          setLoadingDetail(false);
          setSelectedHub({
            ...cached.hub,
            rank: hub.rank ?? cached.hub.rank,
            velocity: cached.hub.velocity ?? hub.velocity,
            momentumScore: cached.hub.momentumScore ?? hub.momentumScore,
          });
          triggerCamera(flyPreset, hub.position);
          return;
        }
      }

      setLoadingDetail(true);
      setSelectedHub(createCleanHubShell(hub, !opts?.clearTop1));
      triggerCamera(flyPreset, hub.position);

      try {
        // Reuse in-flight hover prefetch if available and not forcing refresh
        if (!hub.id.startsWith('custom-') && !opts?.forceRefresh) {
          const inFlight = detailInFlightRef.current.get(cacheKey);
          if (inFlight) {
            const prefetched = await inFlight;
            if (controller.signal.aborted || reqSeq !== detailReqSeqRef.current) return;
            if (prefetched) {
              setSelectedHub(prefetched);
              return;
            }
          }
        }

        const qs = new URLSearchParams({ lang });
        if (opts?.forceRefresh) {
          qs.set('refresh', '1');
        }
        if (hub.id.startsWith('custom-')) {
          qs.set('placeId', hub.placeId);
          qs.set('name', hub.name);
          qs.set('lat', String(hub.position.lat));
          qs.set('lng', String(hub.position.lng));
          qs.set('cc', hub.countryCode);
          qs.set('country', hub.countryName);
          if (hub.weather?.timeZoneId) qs.set('tz', hub.weather.timeZoneId);
        } else {
          qs.set('hubId', hub.id);
        }
        const resp = await fetch(`/api/topics/location?${qs.toString()}`, {
          signal: controller.signal,
          cache: opts?.forceRefresh ? 'no-store' : 'default',
        });
        if (controller.signal.aborted || reqSeq !== detailReqSeqRef.current) return;

        const detail = await resp.json().catch(() => null);
        if (controller.signal.aborted || reqSeq !== detailReqSeqRef.current) return;

        if (!resp.ok || !detail) {
          setAlertMessage(detail?.error || `Error (${resp.status})`);
          return;
        }
        const nextHub: GlobalHub = {
          ...detail,
          rank: hub.rank,
          velocity: detail.velocity ?? hub.velocity,
          momentumScore: detail.momentumScore ?? hub.momentumScore,
        };
        if (!nextHub.id.startsWith('custom-')) {
          detailCacheRef.current.set(cacheKey, { ts: Date.now(), hub: nextHub });
        }
        setSelectedHub(nextHub);
        if (nextHub.id.startsWith('custom-')) {
          setCustomHubs([nextHub]);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError' || controller.signal.aborted) {
          return;
        }
        if (reqSeq === detailReqSeqRef.current) {
          setAlertMessage(copy.networkError);
        }
      } finally {
        if (reqSeq === detailReqSeqRef.current) {
          setLoadingDetail(false);
        }
      }
    },
    [lang, triggerCamera, copy.networkError]
  );

  useEffect(() => {
    if (prevLangRef.current === lang) return;
    prevLangRef.current = lang;
    const current = selectedHubRef.current;
    if (!current) return;
    void inspectHubOnMap(current, 'REGIONAL', { clearTop1: true });
  }, [lang, inspectHubOnMap]);

  const handleSelectSearchedPlace = useCallback(
    async (pred: AutocompletePrediction) => {
      const existingHub = pulse?.hubs.find(
        (h) => h.id === pred.placeId || h.placeId === pred.placeId
      );
      if (existingHub) {
        await inspectHubOnMap(existingHub, 'REGIONAL');
        return;
      }

      detailAbortRef.current?.abort();
      const controller = new AbortController();
      detailAbortRef.current = controller;
      const reqSeq = ++detailReqSeqRef.current;

      const cc = (pred.countryCode || 'US').toUpperCase();
      const placeholderHub: GlobalHub = {
        id: `custom-${cc.toLowerCase()}-${pred.placeId}`,
        placeId: pred.placeId,
        name: pred.mainText,
        countryName: pred.countryName || pred.mainText,
        countryCode: cc,
        formattedAddress: pred.fullText || pred.mainText,
        position: pred.position,
        viewport: null,
        region: 'CUSTOM',
        buzzScore: 70,
        dominantCategory: 'BREAKING',
        leadHeadline: copy.loadingTop10,
        topTrendTitle: pred.mainText,
        topTopic: null,
        topTopics: [],
        keywords: [],
        counts: { news: 0, sns: 0, trends: 0, total: 0 },
        previewTopics: [],
        weather: null,
        news: [],
        sns: [],
        trends: [],
      };

      setAlertMessage(null);
      if (window.innerWidth < 960) {
        setSummaryOpen(false);
      }
      setLoadingDetail(true);
      setCustomHubs([placeholderHub]);
      setSelectedHub(placeholderHub);
      triggerCamera(pred.placeId.startsWith('country-') ? 'REGIONAL' : 'CITY_3D', pred.position);

      try {
        const qs = new URLSearchParams({
          placeId: pred.placeId,
          name: pred.mainText,
          lat: String(pred.position.lat),
          lng: String(pred.position.lng),
          cc,
          country: pred.countryName,
          tz: pred.timeZone || '',
          lang,
        });
        const resp = await fetch(`/api/topics/location?${qs.toString()}`, {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (controller.signal.aborted || reqSeq !== detailReqSeqRef.current) return;

        const detail: GlobalHub & { error?: string } = await resp
          .json()
          .catch(() => ({} as GlobalHub & { error?: string }));
        if (controller.signal.aborted || reqSeq !== detailReqSeqRef.current) return;

        if (!resp.ok || !detail?.position) {
          setAlertMessage(detail?.error || `Could not load trends for '${pred.fullText}'.`);
          return;
        }
        setCustomHubs([detail]);
        setSelectedHub(detail);
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError' || controller.signal.aborted) {
          return;
        }
        if (reqSeq === detailReqSeqRef.current) {
          setAlertMessage(copy.networkError);
        }
      } finally {
        if (reqSeq === detailReqSeqRef.current) {
          setLoadingDetail(false);
        }
      }
    },
    [pulse, inspectHubOnMap, lang, triggerCamera, copy.loadingTop10, copy.networkError]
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
    <div
      className={`app-shell theme-${monotoneTheme.toLowerCase()} ${selectedHub ? 'sidebar-open' : ''}`}
    >
      {alertMessage && (
        <div role="alert" className="maps-alert-banner">
          <AlertTriangle size={15} />
          <span>{alertMessage}</span>
          <div className="alert-actions">
            <button
              type="button"
              onClick={() => void loadPulse(lang, { manual: true })}
              className="alert-btn"
            >
              {copy.retry}
            </button>
            <button type="button" onClick={() => setAlertMessage(null)} className="alert-btn">
              {copy.dismiss}
            </button>
          </div>
        </div>
      )}

      {/* Full-Viewport Standalone Key-Free 3D WebGL Globe (Default) / 2D Vector Map + 3-Tier Bilingual Trends */}
      <Globe3DView
        hubs={filteredHubs}
        arcs={pulse?.arcs ?? []}
        selectedHub={selectedHub}
        onSelectHub={(hub) => void inspectHubOnMap(hub, 'REGIONAL')}
        onPrefetchHub={prefetchHubDetail}
        onSelectCountry={(pred) => void handleSelectSearchedPlace(pred)}
        viewMode={viewMode}
        monotoneTheme={monotoneTheme}
        lang={lang}
        onViewModeFallback={handleViewModeFallback}
        showArcs={showArcs}
        isOrbiting={isOrbiting}
        rightSidebarOpen={Boolean(selectedHub)}
        leftSummaryOpen={summaryOpen}
        displayDensity={displayDensity}
        onChangeDisplayDensity={setDisplayDensity}
        highlightedHubIds={activeTheme?.hubIds}
        activeThemeKeyword={activeTheme?.keyword ?? null}
        cameraCommand={cameraCommand}
      />

      {/* Spatial 3-Module Perimeter Header (Masthead+Search | Category Rail | Instrument Cluster) */}
      <header className="floating-top-hud">
        <div className="hud-left-cluster">
          <div className="hud-brand">
            <img src="/icon.svg" alt="PULSE 3D icon" className="hud-app-icon" />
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
          </div>

          <span className="hud-sep" aria-hidden="true" />

          <CitySearchBar
            lang={lang}
            onSelectPlace={(pred) => void handleSelectSearchedPlace(pred)}
            onError={(msg) => setAlertMessage(msg)}
          />
        </div>

        {/* Clean Segmented Category Rail with Hairline Active Indicator */}
        <nav className="hud-category-group" role="group" aria-label="Topic categories">
          {CATEGORY_KEYS.map((cat) => {
            const isActive = categoryFilter === cat;
            const catTheme = cat !== 'ALL' ? CATEGORY_THEME[cat] : null;
            return (
              <button
                key={cat}
                type="button"
                className={`hud-pill ${isActive ? 'active' : ''}`}
                style={
                  catTheme
                    ? ({ '--cat-accent': catTheme.color } as React.CSSProperties)
                    : undefined
                }
                onClick={() => setCategoryFilter(cat)}
              >
                {catTheme && (
                  <span className="hud-cat-dot" style={{ background: catTheme.color }} />
                )}
                <span>{copy.categories[cat]}</span>
              </button>
            );
          })}
        </nav>

        {/* Architectural Map & Language Instrument Cluster */}
        <div className="hud-controls">
          <button
            type="button"
            className="hud-ctrl-btn lang-switch-btn"
            onClick={() => setLang((prev) => (prev === 'en' ? 'ko' : 'en'))}
            title="Switch Language (English / 한국어)"
          >
            <Languages size={13} />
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
            {viewMode === '3D' ? <Globe size={13} /> : <MapIcon size={13} />}
            <span>{viewMode === '3D' ? copy.view3D : copy.view2D}</span>
          </button>

          <button
            type="button"
            className="hud-ctrl-btn"
            onClick={() => setMonotoneTheme((t) => (t === 'DARK' ? 'SILVER' : 'DARK'))}
            title="Switch Simple Map Tone"
          >
            <Contrast size={13} />
            <span>{monotoneTheme === 'DARK' ? copy.toneDark : copy.toneSilver}</span>
          </button>

          <span className="hud-ctrl-sep" aria-hidden="true" />

          {viewMode === '3D' && (
            <>
              <button
                type="button"
                className="hud-ctrl-btn icon-only"
                onClick={() => triggerCamera('ORBIT', { lat: 25.0, lng: 122.0 })}
                title={copy.orbitView}
                aria-label={copy.orbitView}
              >
                <Compass size={14} />
              </button>
              <button
                type="button"
                className={`hud-ctrl-btn icon-only ${isOrbiting ? 'active' : ''}`}
                onClick={() => setIsOrbiting((v) => !v)}
                title={copy.autoOrbit}
                aria-label={copy.autoOrbit}
              >
                <Orbit size={14} />
              </button>
            </>
          )}

          <button
            type="button"
            className={`hud-ctrl-btn icon-only ${showArcs ? 'active' : ''}`}
            onClick={() => setShowArcs((v) => !v)}
            title={copy.arcsLabel}
            aria-label={copy.arcsLabel}
          >
            <Share2 size={14} />
          </button>

          <button
            type="button"
            className="hud-ctrl-btn icon-only"
            onClick={() => void loadPulse(lang, { manual: true })}
            disabled={loadingPulse}
            title={copy.refresh}
            aria-label={copy.refresh}
          >
            <RefreshCw size={13} className={loadingPulse ? 'spin-icon' : ''} />
          </button>
        </div>
      </header>

      {/* Collapsible Top-Left Overall Global Trend Summary & 6-Source Architecture Briefing */}
      <GlobalSummaryPanel
        summary={pulse?.summary}
        lang={lang}
        open={summaryOpen}
        onToggle={() => setSummaryOpen((v) => !v)}
        activeCategory={categoryFilter}
        onSelectCategory={(cat) =>
          setCategoryFilter((prev) => (prev === cat ? 'ALL' : cat))
        }
        activeTheme={activeTheme?.keyword ?? null}
        onSelectTheme={(theme) => setActiveTheme(theme)}
        onSelectHubById={(id) => {
          const targetHub = allHubs.find((x) => x.id === id);
          if (targetHub) {
            if (window.innerWidth < 960) {
              setSummaryOpen(false);
            }
            void inspectHubOnMap(targetHub, 'REGIONAL');
          }
        }}
      />

      {/* Editorial Bottom Dispatch Strip (Regions | Live #1 Ticker | Signal Telemetry) */}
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

        <span className="dock-sep" aria-hidden="true" />

        <div className="dock-top-trends" aria-label="Top global trends">
          {filteredHubs.slice(0, 20).map((hub) => {
            const isSelected = selectedHub?.id === hub.id;
            const headline = hub.topTopic?.translatedLabel || hub.topTrendTitle;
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
                <span className="dock-chip-city">{hub.name}</span>
                <span className="dock-chip-tag">{headline}</span>
              </button>
            );
          })}
        </div>

        <span className="dock-sep dock-sep-right" aria-hidden="true" />

        <div className="dock-legal">
          <span className="dock-live-status">
            <span className="mono-live-dot" />
            {loadingPulse ? copy.liveSyncing : copy.spotsActive(allHubs.length, totalSignals)}
          </span>
          <a
            href="https://github.com/MinaryHub/global-topic-pulse-3d"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub ↗
          </a>
        </div>
      </footer>

      {/* Right Sidebar: Ranked Top 1–10 Live Topics (Original + English / Korean) */}
      <MapTrendPopover
        key={selectedHub?.id ?? 'closed'}
        hub={selectedHub}
        lang={lang}
        loadingDetail={loadingDetail}
        onClose={() => {
          detailAbortRef.current?.abort();
          detailReqSeqRef.current += 1;
          setLoadingDetail(false);
          setSelectedHub(null);
          setCustomHubs([]);
        }}
        onZoomToCity3D={(hub) => {
          setViewMode('3D');
          triggerCamera('CITY_3D', hub.position);
        }}
        onRefreshHub={(hub) => void inspectHubOnMap(hub, 'REGIONAL', { forceRefresh: true })}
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
