import React, { useMemo, useState } from 'react';
import {
  ExternalLink,
  Flame,
  Globe2,
  MessageSquare,
  Newspaper,
  TrendingUp,
  Clock,
  CloudSun,
  Building2,
  X,
  RefreshCw,
} from 'lucide-react';
import type { GlobalHub, TopicItem } from '../types';

interface TopicDetailDrawerProps {
  hub: GlobalHub | null;
  loadingDetail: boolean;
  onClose: () => void;
  onZoomToCity3D: (hub: GlobalHub) => void;
  onRefreshHub: (hub: GlobalHub) => void;
}

type DetailTab = 'ALL' | 'NEWS' | 'SNS' | 'TREND';

export function formatRelativeTimeKo(iso: string): string {
  const diffMs = Date.now() - Date.parse(iso);
  if (!Number.isFinite(diffMs) || diffMs < 60_000) return '방금 전';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}분 전`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}시간 전`;
  const days = Math.floor(hours / 24);
  return `${days}일 전`;
}

function formatLocalClock(timeZoneId?: string | null): string | null {
  if (!timeZoneId) return null;
  try {
    return new Intl.DateTimeFormat('ko-KR', {
      timeZone: timeZoneId,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return null;
  }
}

export const TopicDetailDrawer: React.FC<TopicDetailDrawerProps> = ({
  hub,
  loadingDetail,
  onClose,
  onZoomToCity3D,
  onRefreshHub,
}) => {
  const [activeTab, setActiveTab] = useState<DetailTab>('ALL');

  const items: TopicItem[] = useMemo(() => {
    if (!hub) return [];
    const newsKo = hub.newsKo ?? [];
    const newsLocal = hub.newsLocal ?? [];
    const sns = hub.sns ?? [];
    const trends = hub.trends ?? [];

    if (newsKo.length === 0 && newsLocal.length === 0 && sns.length === 0 && trends.length === 0) {
      return hub.previewTopics ?? [];
    }

    if (activeTab === 'NEWS') return [...newsKo, ...newsLocal];
    if (activeTab === 'SNS') return sns;
    if (activeTab === 'TREND') return trends;

    return [...trends.slice(0, 3), ...newsKo, ...sns, ...newsLocal].sort(
      (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)
    );
  }, [hub, activeTab]);

  if (!hub) return null;

  const localTime = formatLocalClock(hub.weather?.timeZoneId);

  return (
    <aside className="detail-drawer" aria-label={`${hub.name} 실시간 토픽 브리핑`}>
      <div className="drawer-header">
        <div>
          <div className="drawer-country-row">
            <span className="country-pill">{hub.countryName}</span>
            <span className="coords-mono">
              {hub.position.lat.toFixed(3)}°, {hub.position.lng.toFixed(3)}°
            </span>
          </div>
          <h2 className="drawer-city-title">{hub.name}</h2>
          {hub.formattedAddress && <p className="drawer-address">{hub.formattedAddress}</p>}
        </div>

        <button type="button" className="icon-close-btn" onClick={onClose} aria-label="브리핑 패널 닫기">
          <X size={18} />
        </button>
      </div>

      <div className="drawer-meta-strip">
        <div className="buzz-meter-chip">
          <Flame size={14} className="flame-icon" />
          <span>화제성 지수</span>
          <strong>{hub.buzzScore}</strong>
        </div>

        {localTime && (
          <div className="env-chip">
            <Clock size={13} />
            <span>현지 {localTime}</span>
          </div>
        )}

        {hub.weather && hub.weather.temperatureC !== null && (
          <div className="env-chip">
            <CloudSun size={13} />
            <span>
              {hub.weather.temperatureC}°C {hub.weather.conditionText}
            </span>
          </div>
        )}
      </div>

      <div className="drawer-action-row">
        <button type="button" className="action-btn primary" onClick={() => onZoomToCity3D(hub)}>
          <Building2 size={14} />
          <span>3D 도시 스카이라인 밀착 뷰</span>
        </button>
        <button
          type="button"
          className="action-btn"
          onClick={() => onRefreshHub(hub)}
          disabled={loadingDetail}
          title="이 지역 실시간 피드 새로고침"
        >
          <RefreshCw size={14} className={loadingDetail ? 'spin-icon' : ''} />
        </button>
        {hub.googleMapsUri && (
          <a
            href={hub.googleMapsUri}
            target="_blank"
            rel="noopener noreferrer"
            className="action-btn"
            title="Google 지도에서 위치 열기"
          >
            <Globe2 size={14} />
          </a>
        )}
      </div>

      {hub.keywords.length > 0 && (
        <div className="keyword-cloud">
          {hub.keywords.map((kw) => (
            <span key={kw} className="keyword-tag">
              #{kw}
            </span>
          ))}
        </div>
      )}

      <div className="drawer-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ALL'}
          className={`drawer-tab ${activeTab === 'ALL' ? 'active' : ''}`}
          onClick={() => setActiveTab('ALL')}
        >
          종합
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'NEWS'}
          className={`drawer-tab ${activeTab === 'NEWS' ? 'active' : ''}`}
          onClick={() => setActiveTab('NEWS')}
        >
          <Newspaper size={13} />
          뉴스 ({(hub.newsKo?.length ?? 0) + (hub.newsLocal?.length ?? 0) || hub.counts.news})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'SNS'}
          className={`drawer-tab ${activeTab === 'SNS' ? 'active' : ''}`}
          onClick={() => setActiveTab('SNS')}
        >
          <MessageSquare size={13} />
          SNS·커뮤니티 ({hub.sns?.length ?? hub.counts.sns})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'TREND'}
          className={`drawer-tab ${activeTab === 'TREND' ? 'active' : ''}`}
          onClick={() => setActiveTab('TREND')}
        >
          <TrendingUp size={13} />
          급상승 ({hub.trends?.length ?? hub.counts.trends})
        </button>
      </div>

      <div className="drawer-feed-list">
        {loadingDetail && items.length <= 6 && (
          <div className="feed-loading-hint">실시간 뉴스·SNS·급상승 검색어 심층 데이터를 불러오는 중…</div>
        )}

        {items.length === 0 && !loadingDetail && (
          <div className="empty-feed-box">현재 선택한 탭에 표시할 최신 항목이 없습니다.</div>
        )}

        {items.map((item) => (
          <a
            key={item.id}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className={`topic-card source-${item.sourceType.toLowerCase()}`}
          >
            <div className="topic-card-top">
              <span className={`source-badge badge-${item.sourceType.toLowerCase()}`}>
                {item.platform}
              </span>
              <span className="topic-time">{formatRelativeTimeKo(item.publishedAt)}</span>
            </div>
            <h3 className="topic-card-title">{item.title}</h3>
            <div className="topic-card-footer">
              <span className="topic-publisher">{item.publisher}</span>
              <ExternalLink size={12} className="ext-icon" />
            </div>
          </a>
        ))}
      </div>
    </aside>
  );
};
