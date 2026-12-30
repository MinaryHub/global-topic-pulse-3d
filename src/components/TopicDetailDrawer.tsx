import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Clock,
  CloudSun,
  ExternalLink,
  Globe2,
  MessageSquare,
  Newspaper,
  RefreshCw,
  TrendingUp,
  X,
} from 'lucide-react';
import { CATEGORY_THEME, formatRelativeTime, SOURCE_BADGE_THEME, UI_COPY } from '../i18n';
import type { GlobalHub, Lang, TopicItem } from '../types';

interface MapTrendPopoverProps {
  hub: GlobalHub | null;
  lang: Lang;
  loadingDetail: boolean;
  onClose: () => void;
  onZoomToCity3D: (hub: GlobalHub) => void;
  onRefreshHub: (hub: GlobalHub) => void;
}

type DetailTab = 'ALL' | 'NEWS' | 'SNS' | 'TREND';

function formatLocalClock(timeZoneId: string | null | undefined, lang: Lang): string | null {
  if (!timeZoneId) return null;
  try {
    return new Intl.DateTimeFormat(lang === 'ko' ? 'ko-KR' : 'en-US', {
      timeZone: timeZoneId,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return null;
  }
}

export const MapTrendPopover: React.FC<MapTrendPopoverProps> = ({
  hub,
  lang,
  loadingDetail,
  onClose,
  onZoomToCity3D,
  onRefreshHub,
}) => {
  const copy = UI_COPY[lang];
  const [activeTab, setActiveTab] = useState<DetailTab>('ALL');

  useEffect(() => {
    if (!hub) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hub, onClose]);

  const items: TopicItem[] = useMemo(() => {
    if (!hub) return [];
    const news = hub.news ?? [];
    const sns = hub.sns ?? [];
    const trends = hub.trends ?? [];

    if (news.length === 0 && sns.length === 0 && trends.length === 0) {
      return hub.previewTopics ?? [];
    }

    if (activeTab === 'NEWS') return news;
    if (activeTab === 'SNS') return sns;
    if (activeTab === 'TREND') return trends;

    return [...trends.slice(0, 3), ...news, ...sns].sort(
      (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)
    );
  }, [hub, activeTab]);

  if (!hub) return null;

  const localTime = formatLocalClock(hub.weather?.timeZoneId, lang);
  const catTheme = CATEGORY_THEME[hub.dominantCategory] ?? CATEGORY_THEME.BREAKING;
  const popoverStyleVars = {
    '--trend-color': catTheme.color,
    '--trend-bg': catTheme.bg,
    '--trend-border': catTheme.border,
    '--trend-glow': catTheme.glow,
    '--trend-text-on-fill': catTheme.textOnFill,
  } as React.CSSProperties;

  return (
    <div className="popover-backdrop" onClick={onClose}>
      <section
        className="inmap-trend-popover"
        style={popoverStyleVars}
        onClick={(e) => e.stopPropagation()}
        aria-label={`${hub.name} live trends`}
      >
        <div className="popover-head">
          <div>
            <div className="popover-eyebrow">
              {hub.rank && <span className="popover-rank">#{hub.rank}</span>}
              <span className="popover-country">{hub.countryName}</span>
              <span className="popover-coords">
                {hub.position.lat.toFixed(2)}°, {hub.position.lng.toFixed(2)}°
              </span>
            </div>
            <h2 className="popover-city">{hub.name}</h2>
          </div>

          <div className="popover-head-right">
            <div className="popover-score-pill">
              <span>{copy.modalPulse}</span>
              <strong>{hub.buzzScore}</strong>
            </div>
            <button type="button" className="popover-close-btn" onClick={onClose} aria-label="Close">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="popover-toolbar">
          {localTime && (
            <span className="popover-meta-chip">
              <Clock size={12} />
              {copy.modalLocalTime} {localTime}
            </span>
          )}
          {hub.weather && hub.weather.temperatureC !== null && (
            <span className="popover-meta-chip">
              <CloudSun size={12} />
              {hub.weather.temperatureC}°C {hub.weather.conditionText}
            </span>
          )}

          <div className="popover-actions">
            <button type="button" className="popover-btn primary" onClick={() => onZoomToCity3D(hub)}>
              <Building2 size={13} />
              <span>{copy.modalFly3D}</span>
            </button>
            <button
              type="button"
              className="popover-btn"
              onClick={() => onRefreshHub(hub)}
              disabled={loadingDetail}
              title={copy.refresh}
            >
              <RefreshCw size={13} className={loadingDetail ? 'spin-icon' : ''} />
            </button>
            {hub.googleMapsUri && (
              <a
                href={hub.googleMapsUri}
                target="_blank"
                rel="noopener noreferrer"
                className="popover-btn"
                title={copy.modalOpenMaps}
              >
                <Globe2 size={13} />
              </a>
            )}
          </div>
        </div>

        {hub.keywords.length > 0 && (
          <div className="popover-keywords">
            {hub.keywords.map((kw) => (
              <span key={kw} className="trend-keyword-tag">
                #{kw}
              </span>
            ))}
          </div>
        )}

        <div className="popover-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ALL'}
            className={`popover-tab ${activeTab === 'ALL' ? 'active' : ''}`}
            onClick={() => setActiveTab('ALL')}
          >
            {copy.tabAll}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'NEWS'}
            className={`popover-tab ${activeTab === 'NEWS' ? 'active' : ''}`}
            onClick={() => setActiveTab('NEWS')}
          >
            <Newspaper size={12} />
            {copy.tabNews} ({hub.news?.length ?? hub.counts.news})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'SNS'}
            className={`popover-tab ${activeTab === 'SNS' ? 'active' : ''}`}
            onClick={() => setActiveTab('SNS')}
          >
            <MessageSquare size={12} />
            {copy.tabSns} ({hub.sns?.length ?? hub.counts.sns})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'TREND'}
            className={`popover-tab ${activeTab === 'TREND' ? 'active' : ''}`}
            onClick={() => setActiveTab('TREND')}
          >
            <TrendingUp size={12} />
            {copy.tabTrends} ({hub.trends?.length ?? hub.counts.trends})
          </button>
        </div>

        <div className="popover-feed">
          {loadingDetail && items.length <= 5 && (
            <div className="popover-hint">{copy.loadingDeep}</div>
          )}

          {items.length === 0 && !loadingDetail && (
            <div className="popover-hint">{copy.emptyTab}</div>
          )}

          {items.map((item) => {
            const srcTheme = SOURCE_BADGE_THEME[item.sourceType] ?? SOURCE_BADGE_THEME.NEWS;
            return (
              <a
                key={item.id}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="popover-item"
              >
                <div className="popover-item-top">
                  <span
                    className="popover-source-tag"
                    style={{
                      color: srcTheme.color,
                      background: srcTheme.bg,
                      borderColor: srcTheme.border,
                    }}
                  >
                    {item.platform}
                  </span>
                  <span className="popover-age">{formatRelativeTime(item.publishedAt, lang)}</span>
                </div>
                <div className="popover-item-title">{item.title}</div>
                <div className="popover-item-foot">
                  <span>{item.publisher}</span>
                  <ExternalLink size={11} />
                </div>
              </a>
            );
          })}
        </div>
      </section>
    </div>
  );
};
