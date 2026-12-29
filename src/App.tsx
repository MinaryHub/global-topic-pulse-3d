import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  Activity,
  AlertTriangle,
  Building2,
  Compass,
  Flame,
  Globe,
  Layers,
  Map as MapIcon,
  Orbit,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  RefreshCw,
  Share2,
} from 'lucide-react';
import { Globe3DView, type CameraPreset } from './components/Globe3DView';
import { CitySearchBar } from './components/CitySearchBar';
import { TopicDetailDrawer, formatRelativeTimeKo } from './components/TopicDetailDrawer';
import type { GlobalHub, PulseResponse, RegionGroup, TopicCategory } from './types';

type CategoryFilter = 'ALL' | TopicCategory;

const REGION_TABS: Array<{ id: RegionGroup; label: string; center?: { lat: number; lng: number } }> = [
  { id: 'ALL', label: '전 세계' },
  { id: 'APAC', label: '아시아·태평양', center: { lat: 25.0, lng: 124.0 } },
  { id: 'EUR', label: '유럽', center: { lat: 48.8, lng: 10.5 } },
  { id: 'AMER_N', label: '북미', center: { lat: 40.5, lng: -96.0 } },
  { id: 'AMER_S', label: '중남미', center: { lat: -12.0, lng: -62.0 } },
  { id: 'MEA', label: '중동·아프리카', center: { lat: 15.0, lng: 32.0 } },
];

const CATEGORY_FILTERS: Array<{ id: CategoryFilter; label: string; dotColor: string }> = [
  { id: 'ALL', label: '전체 토픽', dotColor: '#f8fafc' },
  { id: 'BREAKING', label: '뉴스 속보', dotColor: '#38bdf8' },
  { id: 'SNS', label: 'SNS · 바이럴', dotColor: '#e879f9' },
  { id: 'TECH', label: '테크 · AI', dotColor: '#34d399' },
  { id: 'ECONOMY', label: '경제 · 시장', dotColor: '#fbbf24' },
  { id: 'CULTURE', label: '문화 · 스포츠', dotColor: '#fb7185' },
];

export default function App() {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const mapId = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID';

  const [pulse, setPulse] = useState<PulseResponse | null>(null);
  const [customHubs, setCustomHubs] = useState<GlobalHub[]>([]);
  const [selectedHub, setSelectedHub] = useState<GlobalHub | null>(null);
  const [loadingPulse, setLoadingPulse] = useState<boolean>(true);
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);

  const [regionFilter, setRegionFilter] = useState<RegionGroup>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
  const [leftPanelOpen, setLeftPanelOpen] = useState<boolean>(true);

  const [viewMode, setViewMode] = useState<'3D' | '2D'>('3D');
  const [mapStyle3D, setMapStyle3D] = useState<'HYBRID' | 'SATELLITE'>('HYBRID');
  const [showArcs, setShowArcs] = useState<boolean>(true);
  const [isOrbiting, setIsOrbiting] = useState<boolean>(false);
  const [cameraCommand, setCameraCommand] = useState<{
    seq: number;
    preset: CameraPreset;
    target?: { lat: number; lng: number };
  }>({ seq: 0, preset: 'ORBIT' });

  const [alertMessage, setAlertMessage] = useState<string | null>(null);

  useEffect(() => {
    (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
      setAlertMessage(
        'Google Maps 인증 오류(gm_authFailure)가 발생했습니다. API 키의 HTTP 리퍼러 제한 및 활성화된 서비스를 확인해 주세요.'
      );
    };
  }, []);

  const triggerCamera = useCallback((preset: CameraPreset, target?: { lat: number; lng: number }) => {
    setIsOrbiting(false);
    setCameraCommand((prev) => ({
      seq: prev.seq + 1,
      preset,
      target,
    }));
  }, []);

  const loadPulse = useCallback(async (opts?: { manual?: boolean; retryMaps?: boolean }) => {
    if (opts?.manual || opts?.retryMaps) {
      setLoadingPulse(true);
    }
    try {
      const qs = new URLSearchParams();
      if (opts?.manual) qs.set('refresh', '1');
      if (opts?.retryMaps) qs.set('retryMaps', '1');

      const resp = await fetch(`/api/topics/pulse?${qs.toString()}`);
      const data: PulseResponse & { error?: string } = await resp.json().catch(() => ({
        updatedAt: new Date().toISOString(),
        hubs: [],
        arcs: [],
        globalSnsTags: [],
        ticker: [],
        error: '서버 응답을 해석할 수 없습니다.',
      }));

      if (!resp.ok) {
        setAlertMessage(data.mapsError || data.error || `실시간 토픽 조회 오류 (${resp.status})`);
        return;
      }

      if (data.mapsError) {
        setAlertMessage(data.mapsError);
      } else if (opts?.retryMaps) {
        setAlertMessage(null);
      }

      setPulse(data);
    } catch {
      setAlertMessage('실시간 글로벌 토픽 서버와 통신할 수 없습니다.');
    } finally {
      setLoadingPulse(false);
    }
  }, []);

  // Initial pulse load
  useEffect(() => {
    void loadPulse();
  }, [loadPulse]);

  // Real-time auto-refresh every 45 seconds (refreshes News/SNS/Trends while reusing server-cached coordinates)
  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      void loadPulse();
    }, 45_000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, loadPulse]);

  const fetchHubDeepDetail = useCallback(
    async (hub: GlobalHub, flyPreset: CameraPreset = 'REGIONAL') => {
      setSelectedHub(hub);
      triggerCamera(flyPreset, hub.position);
      setLoadingDetail(true);
      try {
        const param = hub.id.startsWith('custom-')
          ? `placeId=${encodeURIComponent(hub.placeId)}`
          : `hubId=${encodeURIComponent(hub.id)}`;
        const resp = await fetch(`/api/topics/location?${param}`);
        const detail = await resp.json().catch(() => null);
        if (!resp.ok) {
          setAlertMessage(detail?.error || `지역 상세 토픽 조회 오류 (${resp.status})`);
          return;
        }
        setSelectedHub(detail);
      } catch {
        setAlertMessage('지역 상세 뉴스·SNS 브리핑을 불러오는 중 오류가 발생했습니다.');
      } finally {
        setLoadingDetail(false);
      }
    },
    [triggerCamera]
  );

  // Handle selecting any arbitrary city or country in the world from Places Autocomplete
  const handleSelectSearchedPlace = useCallback(
    async (placeId: string, label: string, sessionToken: string) => {
      setLoadingDetail(true);
      try {
        const qs = new URLSearchParams({
          placeId,
          sessionToken,
        });
        const resp = await fetch(`/api/topics/location?${qs.toString()}`);
        const detail: GlobalHub & { error?: string } = await resp.json().catch(() => ({} as GlobalHub & { error?: string }));
        if (!resp.ok || !detail?.position) {
          setAlertMessage(detail?.error || `'${label}' 위치의 실시간 토픽을 불러오지 못했습니다.`);
          return;
        }
        setCustomHubs((prev) => [detail, ...prev.filter((h) => h.placeId !== detail.placeId)]);
        setSelectedHub(detail);
        triggerCamera('CITY_3D', detail.position);
      } catch {
        setAlertMessage(`'${label}' 검색 결과를 처리하는 중 네트워크 오류가 발생했습니다.`);
      } finally {
        setLoadingDetail(false);
      }
    },
    [triggerCamera]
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

  const totalLiveItems = useMemo(
    () => allHubs.reduce((sum, h) => sum + (h.counts?.total || 0), 0),
    [allHubs]
  );

  const handleViewModeFallback = useCallback((reason: string) => {
    setViewMode('2D');
    setAlertMessage(reason);
  }, []);

  return (
    <div className="app-shell">
      {/* Visible accessible alert banner for missing key or any Google Maps / API error */}
      {(!apiKey || alertMessage) && (
        <div role="alert" className="maps-alert-banner">
          <AlertTriangle size={16} />
          <span>
            {!apiKey
              ? 'VITE_GOOGLE_MAPS_API_KEY가 설정되어 있지 않습니다. 클라이언트 지도를 렌더링하려면 제한된 API 키가 필요합니다.'
              : alertMessage}
          </span>
          {apiKey && (
            <div className="alert-actions">
              <button
                type="button"
                onClick={() => void loadPulse({ manual: true, retryMaps: true })}
                className="alert-retry-btn"
              >
                다시 시도
              </button>
              <button
                type="button"
                onClick={() => setAlertMessage(null)}
                className="alert-dismiss-btn"
              >
                닫기
              </button>
            </div>
          )}
        </div>
      )}

      {/* Full-viewport 3D Globe / Map Stage */}
      {apiKey ? (
        <APIProvider apiKey={apiKey} language="ko" region="KR">
          <Globe3DView
            hubs={filteredHubs}
            arcs={pulse?.arcs ?? []}
            selectedHub={selectedHub}
            onSelectHub={(hub) => void fetchHubDeepDetail(hub, 'REGIONAL')}
            mapId={mapId}
            viewMode={viewMode}
            onViewModeFallback={handleViewModeFallback}
            mapStyle3D={mapStyle3D}
            showArcs={showArcs}
            isOrbiting={isOrbiting}
            cameraCommand={cameraCommand}
          />
        </APIProvider>
      ) : (
        <div className="map-stage missing-key-stage" />
      )}

      {/* Top Floating Command Header */}
      <header className="top-command-bar">
        <div className="brand-cluster">
          <button
            type="button"
            className="panel-toggle-btn"
            onClick={() => setLeftPanelOpen((v) => !v)}
            title={leftPanelOpen ? '좌측 랭킹 패널 접기' : '좌측 랭킹 패널 열기'}
          >
            {leftPanelOpen ? <PanelLeftClose size={17} /> : <PanelLeftOpen size={17} />}
          </button>
          <div className="brand-badge">
            <Globe size={18} className="brand-globe-icon" />
          </div>
          <div>
            <h1 className="brand-title">글로벌 토픽 펄스 3D</h1>
            <div className="live-status-line">
              <span className="live-dot" />
              <span>
                {loadingPulse
                  ? '전 세계 피드 동기화 중…'
                  : `${allHubs.length}개 국가·도시 · 실시간 토픽 ${totalLiveItems}건`}
              </span>
              {pulse?.updatedAt && (
                <span className="updated-clock">
                  ({formatRelativeTimeKo(pulse.updatedAt)} 갱신)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* World Country & City Search */}
        <CitySearchBar
          onSelectPlaceId={handleSelectSearchedPlace}
          onError={(msg) => setAlertMessage(msg)}
        />

        {/* 3D Camera & Layer Controls */}
        <div className="camera-controls-bar">
          <button
            type="button"
            className={`ctrl-chip ${viewMode === '3D' ? 'active' : ''}`}
            onClick={() => setViewMode(viewMode === '3D' ? '2D' : '3D')}
            title="3D 지구본 / 2D 벡터 지도 전환"
          >
            {viewMode === '3D' ? <Globe size={14} /> : <MapIcon size={14} />}
            <span>{viewMode === '3D' ? '3D 지구본' : '2D 다크 맵'}</span>
          </button>

          {viewMode === '3D' && (
            <>
              <button
                type="button"
                className="ctrl-chip"
                onClick={() =>
                  triggerCamera('ORBIT', selectedHub?.position ?? { lat: 24.0, lng: 126.5 })
                }
                title="우주 궤도 전체 보기"
              >
                <Compass size={14} />
                <span>궤도 뷰</span>
              </button>

              {selectedHub && (
                <button
                  type="button"
                  className="ctrl-chip accent"
                  onClick={() => triggerCamera('CITY_3D', selectedHub.position)}
                  title="선택한 도시의 포토리얼리스틱 3D 건물 스카이라인으로 비행"
                >
                  <Building2 size={14} />
                  <span>3D 도시</span>
                </button>
              )}

              <button
                type="button"
                className={`ctrl-chip ${isOrbiting ? 'active' : ''}`}
                onClick={() => setIsOrbiting((v) => !v)}
                title="360도 자동 궤도 회전"
              >
                <Orbit size={14} />
                <span>자동 회전</span>
              </button>

              <button
                type="button"
                className={`ctrl-chip ${showArcs ? 'active' : ''}`}
                onClick={() => setShowArcs((v) => !v)}
                title="공통 이슈 도시 간 3D 공명 아크 표시"
              >
                <Share2 size={14} />
                <span>공명 아크</span>
              </button>

              <button
                type="button"
                className="ctrl-chip"
                onClick={() => setMapStyle3D((m) => (m === 'HYBRID' ? 'SATELLITE' : 'HYBRID'))}
                title="지명 라벨 표시 전환"
              >
                <Layers size={14} />
                <span>{mapStyle3D === 'HYBRID' ? '위성+지명' : '순수 위성'}</span>
              </button>
            </>
          )}

          <button
            type="button"
            className={`ctrl-chip ${autoRefresh ? 'active' : ''}`}
            onClick={() => setAutoRefresh((v) => !v)}
            title="45초 간격 실시간 자동 갱신"
          >
            <Radio size={14} />
            <span>{autoRefresh ? '실시간 ON' : '일시정지'}</span>
          </button>

          <button
            type="button"
            className="ctrl-chip"
            onClick={() => void loadPulse({ manual: true })}
            disabled={loadingPulse}
            title="즉시 새로고침"
          >
            <RefreshCw size={14} className={loadingPulse ? 'spin-icon' : ''} />
          </button>
        </div>
      </header>

      {/* Filter Ribbon (Regions + Topic Categories) */}
      <nav className="filter-ribbon" aria-label="대륙 및 토픽 카테고리 필터">
        <div className="region-pills">
          {REGION_TABS.map((r) => (
            <button
              key={r.id}
              type="button"
              className={`ribbon-pill ${regionFilter === r.id ? 'active' : ''}`}
              onClick={() => {
                setRegionFilter(r.id);
                if (r.id === 'ALL') {
                  triggerCamera('ORBIT', { lat: 24.0, lng: 126.5 });
                } else if (r.center) {
                  triggerCamera('REGIONAL', r.center);
                }
              }}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="category-pills">
          {CATEGORY_FILTERS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`ribbon-pill cat-pill ${categoryFilter === cat.id ? 'active' : ''}`}
              onClick={() => setCategoryFilter(cat.id)}
            >
              <span className="cat-dot" style={{ background: cat.dotColor }} />
              <span>{cat.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Left Live Global Hotspot Ranking Panel */}
      {leftPanelOpen && (
        <section className="left-hotspot-panel" aria-label="전 세계 주요 국가·도시 화제성 순위">
          <div className="panel-section-header">
            <div className="panel-heading-row">
              <Activity size={15} className="cyan-accent" />
              <h2>국가·주요 도시 실시간 핫스팟</h2>
            </div>
            <span className="panel-count-badge">{filteredHubs.length}개 거점</span>
          </div>

          {/* Global Trending SNS Hashtags Bar */}
          {pulse && pulse.globalSnsTags.length > 0 && (
            <div className="global-sns-strip">
              <span className="sns-strip-label">글로벌 SNS 해시태그</span>
              <div className="sns-tags-scroll">
                {pulse.globalSnsTags.slice(0, 8).map((tag) => (
                  <a
                    key={tag.name}
                    href={tag.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="sns-trend-chip"
                  >
                    #{tag.name}
                    {tag.uses > 0 && <small>{tag.uses}</small>}
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className="hotspot-cards-scroll">
            {loadingPulse && filteredHubs.length === 0 && (
              <div className="skeleton-list">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="skeleton-card" />
                ))}
              </div>
            )}

            {filteredHubs.map((hub, index) => {
              const isSelected = selectedHub?.id === hub.id;
              return (
                <button
                  key={hub.id}
                  type="button"
                  className={`hotspot-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => void fetchHubDeepDetail(hub, 'REGIONAL')}
                >
                  <div className="hotspot-card-top">
                    <div className="hotspot-rank-name">
                      <span className="rank-num">{index + 1}</span>
                      <strong>{hub.name}</strong>
                      <span className="hotspot-country">{hub.countryName}</span>
                    </div>
                    <div className="hotspot-buzz-badge">
                      <Flame size={12} />
                      <span>{hub.buzzScore}</span>
                    </div>
                  </div>

                  <p className="hotspot-headline">{hub.leadHeadline}</p>

                  <div className="hotspot-bottom-row">
                    <div className="hotspot-mini-keywords">
                      {hub.keywords.slice(0, 3).map((kw) => (
                        <span key={kw} className="mini-kw">
                          #{kw}
                        </span>
                      ))}
                    </div>
                    <div className="hotspot-source-counts">
                      <span>뉴스 {hub.counts.news}</span>
                      <span>SNS {hub.counts.sns}</span>
                      {hub.counts.trends > 0 && <span>트렌드 {hub.counts.trends}</span>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Right Deep City/Country Intelligence Drawer */}
      <TopicDetailDrawer
        hub={selectedHub}
        loadingDetail={loadingDetail}
        onClose={() => setSelectedHub(null)}
        onZoomToCity3D={(hub) => triggerCamera('CITY_3D', hub.position)}
        onRefreshHub={(hub) => void fetchHubDeepDetail(hub, 'CITY_3D')}
      />

      {/* Bottom Live Global Breaking & SNS Ticker + Terms Links */}
      <footer className="bottom-ticker-bar">
        <div className="ticker-badge">
          <span className="live-dot" />
          <span>LIVE FEED</span>
        </div>

        <div className="ticker-track-viewport">
          <div className="ticker-track">
            {(pulse?.ticker ?? []).map((item) => (
              <button
                key={item.id}
                type="button"
                className="ticker-item"
                onClick={() => {
                  const targetHub = allHubs.find((h) => h.id === item.hubId);
                  if (targetHub) void fetchHubDeepDetail(targetHub, 'REGIONAL');
                }}
              >
                <span className={`ticker-type type-${item.sourceType.toLowerCase()}`}>
                  {item.cityName}
                </span>
                <span className="ticker-title">{item.title}</span>
                <span className="ticker-age">{formatRelativeTimeKo(item.publishedAt)}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="legal-links">
          <a
            href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_git_agentskills_v1"
            target="_blank"
            rel="noopener noreferrer"
          >
            지도 약관
          </a>
          <a
            href="https://policies.google.com/privacy?utm_campaign=gmp_git_agentskills_v1"
            target="_blank"
            rel="noopener noreferrer"
          >
            개인정보처리방침
          </a>
        </div>
      </footer>
    </div>
  );
}
