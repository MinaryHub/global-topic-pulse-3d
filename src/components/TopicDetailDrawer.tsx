import React, { useEffect, useMemo, useRef, useState } from 'react';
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

type SidebarChannelTab = 'ALL' | 'NEWS' | 'TRENDS' | 'SNS';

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
  const [channelTab, setChannelTab] = useState<SidebarChannelTab>('ALL');
  const [activeEntity, setActiveEntity] = useState<string | null>(null);

  useEffect(() => {
    setChannelTab('ALL');
    setActiveEntity(null);
    if (feedRef.current) {
      feedRef.current.scrollTop = 0;
    }
  }, [hub?.id]);

  useEffect(() => {
    setActiveEntity(null);
    if (feedRef.current) {
      feedRef.current.scrollTop = 0;
    }
  }, [channelTab]);

  useEffect(() => {
    if (!hub) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hub, onClose]);

  const channelLists = useMemo(() => {
    if (!hub) {
      return { ALL: [] as TopicItem[], NEWS: [] as TopicItem[], TRENDS: [] as TopicItem[], SNS: [] as TopicItem[] };
    }
    const allBase =
      hub.topTopics && hub.topTopics.length > 0 ? hub.topTopics : hub.previewTopics ?? [];
    const newsList =
      hub.news && hub.news.length > 0
        ? hub.news
        : allBase.filter((t) => t.sourceType === 'NEWS');
    const trendsList =
      hub.trends && hub.trends.length > 0
        ? hub.trends
        : allBase.filter((t) => t.sourceType === 'TREND');
    const snsList =
      hub.sns && hub.sns.length > 0 ? hub.sns : allBase.filter((t) => t.sourceType === 'SNS');

    return {
      ALL: allBase.slice(0, 10),
      NEWS: newsList.slice(0, 10),
      TRENDS: trendsList.slice(0, 10),
      SNS: snsList.slice(0, 10),
    };
  }, [hub]);

  if (!hub) return null;

  const baseRankedItems = channelLists[channelTab];
  const rankedItems = activeEntity
    ? baseRankedItems.filter((item) => {
        const needle = activeEntity.toLowerCase();
        const hay = `${item.translatedTitle || ''} ${item.originalTitle || ''} ${item.title || ''} ${item.keyword || ''}`.toLowerCase();
        return hay.includes(needle);
      })
    : baseRankedItems;

  const localTime = formatLocalClock(hub.weather?.timeZoneId, lang);
  const catTheme = CATEGORY_THEME[hub.dominantCategory] ?? CATEGORY_THEME.BREAKING;
  const intel = hub.intelligence;
  const entityChips =
    intel?.entities && intel.entities.length > 0 ? intel.entities : hub.keywords || [];

  const sidebarStyleVars = {
    '--trend-color': catTheme.color,
    '--trend-bg': catTheme.bg,
    '--trend-border': catTheme.border,
    '--trend-text-on-fill': catTheme.textOnFill,
  } as React.CSSProperties;

  const tabs: Array<{ id: SidebarChannelTab; label: string; count: number }> = [
    { id: 'ALL', label: copy.channelTop10, count: channelLists.ALL.length },
    { id: 'NEWS', label: copy.channelNews, count: channelLists.NEWS.length || hub.counts?.news || 0 },
    {
      id: 'TRENDS',
      label: copy.channelTrends,
      count: channelLists.TRENDS.length || hub.counts?.trends || 0,
    },
    { id: 'SNS', label: copy.channelSns, count: channelLists.SNS.length || hub.counts?.sns || 0 },
  ];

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
          {hub.velocity && (
            <div
              className={`popover-velocity-chip ${
                hub.velocity.surgeState === 'NEW' || hub.velocity.surgeState === 'SURGING'
                  ? 'is-hot'
                  : ''
              }`}
              title={copy.velocityNote}
            >
              <span>
                {hub.velocity.surgeState === 'NEW'
                  ? copy.surgeNew
                  : lang === 'ko'
                    ? '급상승'
                    : 'VEL Δ'}
              </span>
              <strong>
                {hub.velocity.deltaPct >= 0 ? '+' : ''}
                {hub.velocity.deltaPct}%
              </strong>
            </div>
          )}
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

      {intel && intel.brief && (
        <div className="sidebar-intel-block" aria-label={copy.intelHeading}>
          <div className="sidebar-intel-head">
            <span className="sidebar-intel-label">{copy.intelHeading}</span>
            {intel.dominantSubDomain && (
              <span className="sidebar-intel-domain">{intel.dominantSubDomain}</span>
            )}
            <div className="sidebar-intel-metrics">
              {intel.corroboratedTopics > 0 && (
                <span className="sidebar-intel-chip is-verified">
                  ✓ {copy.intelCorroborated(intel.corroboratedTopics)}
                </span>
              )}
              <span className="sidebar-intel-chip">{copy.intelConfidence(intel.confidenceScore)}</span>
            </div>
          </div>
          <p className="sidebar-intel-brief">{intel.brief}</p>
          {intel.categoryMix && intel.categoryMix.length > 0 && (
            <div className="sidebar-intel-bar" role="presentation">
              {intel.categoryMix.map((seg) => {
                const segTheme = CATEGORY_THEME[seg.category] ?? CATEGORY_THEME.BREAKING;
                return (
                  <span
                    key={seg.category}
                    className="sidebar-intel-seg"
                    style={{
                      width: `${Math.max(seg.sharePct, 6)}%`,
                      background: segTheme.color,
                    }}
                    title={`${copy.categories[seg.category]} ${seg.sharePct}%`}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}

      {entityChips.length > 0 && (
        <div className="sidebar-keywords-strip">
          <span className="sidebar-kw-label">{copy.keywordsLabel}</span>
          {entityChips.slice(0, 5).map((kw) => {
            const isSelectedKw = activeEntity === kw;
            return (
              <button
                key={kw}
                type="button"
                className={`sidebar-kw-chip ${isSelectedKw ? 'active' : ''}`}
                onClick={() => setActiveEntity((prev) => (prev === kw ? null : kw))}
                aria-pressed={isSelectedKw}
              >
                #{kw}
              </button>
            );
          })}
          {activeEntity && (
            <button
              type="button"
              className="sidebar-kw-clear"
              onClick={() => setActiveEntity(null)}
            >
              {copy.filterClear} ×
            </button>
          )}
        </div>
      )}

      <div className="sidebar-rank-header">
        <div className="sidebar-channel-tabs" role="tablist" aria-label={copy.sidebarHeading}>
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={channelTab === t.id}
              className={`sidebar-channel-btn ${channelTab === t.id ? 'active' : ''}`}
              onClick={() => setChannelTab(t.id)}
            >
              <span>{t.label}</span>
              {t.count > 0 && <span className="sidebar-channel-count">{t.count}</span>}
            </button>
          ))}
        </div>
        <div className="sidebar-rank-subrow">
          <span className="sidebar-rank-title">
            {copy.sidebarHeading}
            {loadingDetail && <Loader2 size={11} className="spin-icon" />}
          </span>
          <span className="sidebar-bilingual-badge">{copy.sidebarBilingualSub}</span>
        </div>
      </div>

      <div ref={feedRef} className="popover-feed sidebar-ranked-list">
        {rankedItems.map((item, idx) => {
          const rank = channelTab === 'ALL' && !activeEntity ? (item.rank ?? idx + 1) : idx + 1;
          const srcTheme = SOURCE_BADGE_THEME[item.sourceType] ?? SOURCE_BADGE_THEME.NEWS;
          const itemCatTheme = CATEGORY_THEME[item.category] ?? catTheme;
          const origText = item.originalTitle || item.title;
          const transText = item.translatedTitle || item.title;
          const showDual = Boolean(
            item.isTranslated && origText && transText && origText !== transText
          );
          const showCorroborated = (item.corroborationCount ?? 1) >= 2;
          const showTone = Boolean(item.tone && item.tone !== 'NEUTRAL' && item.toneLabel);

          return (
            <a
              key={`${channelTab}-${item.id || `rank-${rank}`}`}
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
                  {item.traffic && (
                    <span className="sidebar-traffic-pill">
                      {item.channel === 'WIKI' ? `📖 ${item.traffic}` : `▲ ${item.traffic}`}
                    </span>
                  )}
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

                {(item.subDomain || showCorroborated || showTone) && (
                  <div className="sidebar-item-signals">
                    {item.subDomain && (
                      <span className="sidebar-subdomain-tag">{item.subDomain}</span>
                    )}
                    {showTone && (
                      <span className={`sidebar-tone-tag tone-${(item.tone || 'neutral').toLowerCase()}`}>
                        {item.toneLabel}
                      </span>
                    )}
                    {showCorroborated && (
                      <span
                        className="sidebar-corrob-tag"
                        title={
                          item.corroboratedBy && item.corroboratedBy.length > 0
                            ? `${item.publisher}, ${item.corroboratedBy.join(', ')}`
                            : undefined
                        }
                      >
                        ✓ {copy.outletsCount(item.corroborationCount || 2)}
                      </span>
                    )}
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
