import React, { useEffect, useMemo, useRef } from 'react';
import {
  Building2,
  Clock,
  CloudSun,
  ExternalLink,
  Globe2,
  Loader2,
  RefreshCw,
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

function formatGeoCoord(lat: number, lng: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}°${ns}, ${Math.abs(lng).toFixed(2)}°${ew}`;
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
  const feedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = 0;
    }
  }, [hub?.id]);

  useEffect(() => {
    if (!hub) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hub, onClose]);

  const rankedItems: TopicItem[] = useMemo(() => {
    if (!hub) return [];
    const list =
      hub.topTopics && hub.topTopics.length > 0
        ? hub.topTopics
        : hub.previewTopics ?? [];
    return list.slice(0, 10);
  }, [hub]);

  if (!hub) return null;

  const localTime = formatLocalClock(hub.weather?.timeZoneId, lang);
  const catTheme = CATEGORY_THEME[hub.dominantCategory] ?? CATEGORY_THEME.BREAKING;
  const sidebarStyleVars = {
    '--trend-color': catTheme.color,
    '--trend-bg': catTheme.bg,
    '--trend-border': catTheme.border,
    '--trend-text-on-fill': catTheme.textOnFill,
  } as React.CSSProperties;

  return (
    <aside
      className="right-trend-sidebar"
      style={sidebarStyleVars}
      aria-label={`${hub.name} Top 10 live topics`}
    >
      <div className="popover-head">
        <div className="popover-head-left">
          <div className="popover-eyebrow">
            <span className="sidebar-cc-dot" style={{ background: catTheme.color }} />
            <span className="popover-rank">{hub.countryCode}</span>
            <span className="meta-dot">·</span>
            <span className="popover-country">{hub.countryName}</span>
            <span className="popover-coords">
              {formatGeoCoord(hub.position.lat, hub.position.lng)}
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
            <X size={15} />
          </button>
        </div>
      </div>

      <div className="popover-toolbar">
        <div className="popover-dateline">
          {localTime && (
            <span className="popover-meta-chip">
              <Clock size={11} />
              <span>
                {copy.modalLocalTime} {localTime}
              </span>
            </span>
          )}
          {hub.weather && hub.weather.temperatureC !== null && (
            <span className="popover-meta-chip">
              <CloudSun size={11} />
              <span>
                {hub.weather.temperatureC}°C {hub.weather.conditionText}
              </span>
            </span>
          )}
        </div>

        <div className="popover-actions">
          <button type="button" className="popover-btn primary" onClick={() => onZoomToCity3D(hub)}>
            <Building2 size={12} />
            <span>{copy.modalFly3D}</span>
          </button>
          <button
            type="button"
            className="popover-btn icon-only"
            onClick={() => onRefreshHub(hub)}
            disabled={loadingDetail}
            title={copy.refresh}
            aria-label={copy.refresh}
          >
            <RefreshCw size={12} className={loadingDetail ? 'spin-icon' : ''} />
          </button>
          {hub.mapUri && (
            <a
              href={hub.mapUri}
              target="_blank"
              rel="noopener noreferrer"
              className="popover-btn icon-only"
              title={copy.modalOpenMaps}
              aria-label={copy.modalOpenMaps}
            >
              <Globe2 size={12} />
            </a>
          )}
        </div>
      </div>

      <div className="sidebar-rank-header">
        <span className="sidebar-rank-title">
          {copy.sidebarHeading}
          {loadingDetail && <Loader2 size={12} className="spin-icon" />}
        </span>
        <span className="sidebar-bilingual-badge">{copy.sidebarBilingualSub}</span>
      </div>

      <div ref={feedRef} className="popover-feed sidebar-ranked-list">
        {rankedItems.map((item, idx) => {
          const rank = item.rank ?? idx + 1;
          const srcTheme = SOURCE_BADGE_THEME[item.sourceType] ?? SOURCE_BADGE_THEME.NEWS;
          const itemCatTheme = CATEGORY_THEME[item.category] ?? catTheme;
          const origText = item.originalTitle || item.title;
          const transText = item.translatedTitle || item.title;
          const showDual = Boolean(
            item.isTranslated && origText && transText && origText !== transText
          );

          return (
            <a
              key={item.id || `rank-${rank}`}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`sidebar-ranked-item ${rank <= 3 ? 'is-top3' : ''}`}
              style={
                {
                  '--item-accent': itemCatTheme.color,
                } as React.CSSProperties
              }
            >
              <span className={`rank-num-badge ${rank <= 3 ? 'top-3' : ''}`}>
                {copy.rankBadge(rank)}
              </span>

              <div className="sidebar-row-body">
                <div className="popover-item-top">
                  <span
                    className="sidebar-item-dot"
                    style={{ background: itemCatTheme.color }}
                  />
                  <span
                    className="popover-source-tag"
                    style={{ color: srcTheme.color }}
                  >
                    {item.platform}
                  </span>
                  <span className="meta-dot">·</span>
                  <span className="sidebar-publisher">{item.publisher}</span>
                  <span className="popover-age">{formatRelativeTime(item.publishedAt, lang)}</span>
                </div>

                <div className="sidebar-trans-title">
                  <span>{showDual ? transText : origText}</span>
                  <ExternalLink size={11} className="item-ext-icon" />
                </div>

                {showDual && (
                  <div className="sidebar-orig-title">
                    <span className="mini-lang-tag">{item.sourceLang}</span>
                    <span>{origText}</span>
                  </div>
                )}
              </div>
            </a>
          );
        })}

        {loadingDetail && rankedItems.length < 2 && (
          <div className="popover-hint sidebar-loading-row">
            <Loader2 size={13} className="spin-icon" />
            <span>{copy.loadingTop10}</span>
          </div>
        )}

        {!loadingDetail && rankedItems.length === 0 && (
          <div className="popover-hint">{copy.emptyTab}</div>
        )}
      </div>
    </aside>
  );
};
