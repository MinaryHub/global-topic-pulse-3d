import React, { useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { CATEGORY_THEME, UI_COPY } from '../i18n';
import type { GlobalPulseSummary, GlobalThemeItem, Lang, TopicCategory } from '../types';

interface GlobalSummaryPanelProps {
  summary: GlobalPulseSummary | null | undefined;
  lang: Lang;
  open: boolean;
  onToggle: () => void;
  activeCategory: 'ALL' | TopicCategory;
  onSelectCategory: (cat: 'ALL' | TopicCategory) => void;
  onSelectHubById: (hubId: string) => void;
  activeTheme: string | null;
  onSelectTheme: (theme: GlobalThemeItem | null) => void;
}

export const GlobalSummaryPanel: React.FC<GlobalSummaryPanelProps> = ({
  summary,
  lang,
  open,
  onToggle,
  activeCategory,
  onSelectCategory,
  onSelectHubById,
  activeTheme,
  onSelectTheme,
}) => {
  const copy = UI_COPY[lang];
  const themeCycleRef = useRef<Record<string, number>>({});
  const [tab, setTab] = useState<'BRIEF' | 'VELOCITY' | 'SOURCES'>('BRIEF');

  if (!summary || summary.totalCountries === 0) return null;

  const handleThemeClick = (theme: GlobalThemeItem) => {
    onSelectTheme(theme);
    const ids = theme.hubIds.length > 0 ? theme.hubIds : [theme.leadHubId];
    if (ids.length === 0) return;
    const key = theme.keyword.toLowerCase();
    const idx = themeCycleRef.current[key] ?? 0;
    const targetId = ids[idx % ids.length];
    themeCycleRef.current[key] = (idx + 1) % ids.length;
    onSelectHubById(targetId);
  };

  if (!open) {
    const topTheme = summary.topThemes[0];
    return (
      <button
        type="button"
        className="global-summary-pill"
        onClick={onToggle}
        aria-expanded={false}
        aria-label={copy.expandBrief}
      >
        <span className="mono-live-dot" />
        <span className="gsp-pill-title">{copy.briefingTitle}</span>
        <span className="meta-dot">·</span>
        <span className="gsp-pill-count">{copy.countriesTracked(summary.totalCountries)}</span>
        {topTheme && (
          <>
            <span className="meta-dot">·</span>
            <span className="gsp-pill-theme">{topTheme.keyword}</span>
          </>
        )}
        <ChevronDown size={13} className="gsp-pill-chevron" />
      </button>
    );
  }

  const visibleBreakdown = summary.categoryBreakdown.filter((c) => c.count > 0);
  const sources = summary.sourceBreakdown ?? [];
  const socialPulse = summary.socialPulse ?? [];
  const velocityLeaders = summary.velocityLeaders ?? [];
  const engine = summary.engineTelemetry;

  return (
    <section className="global-summary-panel" aria-label={copy.briefingTitle}>
      <div className="gsp-head">
        <div className="gsp-head-left">
          <span className="mono-live-dot" />
          <h2 className="gsp-title">{copy.briefingTitle}</h2>
          <span className="gsp-count-badge">{copy.countriesTracked(summary.totalCountries)}</span>
        </div>
        <div className="gsp-head-right">
          <button
            type="button"
            className="gsp-toggle-btn"
            onClick={onToggle}
            title={copy.collapseBrief}
            aria-label={copy.collapseBrief}
            aria-expanded={true}
          >
            <ChevronUp size={14} />
          </button>
        </div>
      </div>

      {/* Segmented Brief / Velocity Δ% / Engine · 6-Source Switch */}
      <div className="gsp-tabs" role="tablist" aria-label={copy.briefingTitle}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'BRIEF'}
          className={`gsp-tab-btn ${tab === 'BRIEF' ? 'active' : ''}`}
          onClick={() => setTab('BRIEF')}
        >
          {copy.briefTab}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'VELOCITY'}
          className={`gsp-tab-btn ${tab === 'VELOCITY' ? 'active' : ''}`}
          onClick={() => setTab('VELOCITY')}
        >
          {copy.velocityTab}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'SOURCES'}
          className={`gsp-tab-btn ${tab === 'SOURCES' ? 'active' : ''}`}
          onClick={() => setTab('SOURCES')}
        >
          {copy.sourcesTab}
        </button>
      </div>

      {tab === 'BRIEF' && (
        <>
          <p className="global-summary-digest">{summary.digest}</p>

          {/* Proportional 4px Category Spectrum Bar + Interactive Micro-Legend */}
          {visibleBreakdown.length > 0 && (
            <div className="gsp-spectrum-block">
              <div className="global-cat-bar" role="presentation">
                {visibleBreakdown.map((item) => {
                  const catTheme = CATEGORY_THEME[item.category] ?? CATEGORY_THEME.BREAKING;
                  return (
                    <span
                      key={item.category}
                      className="global-cat-seg"
                      style={{
                        width: `${Math.max(item.sharePct, 4)}%`,
                        background: catTheme.color,
                        opacity:
                          activeCategory === 'ALL' || activeCategory === item.category ? 1 : 0.3,
                      }}
                    />
                  );
                })}
              </div>
              <div className="gsp-cat-legend">
                {visibleBreakdown.map((item) => {
                  const catTheme = CATEGORY_THEME[item.category] ?? CATEGORY_THEME.BREAKING;
                  const isSelected = activeCategory === item.category;
                  return (
                    <button
                      key={item.category}
                      type="button"
                      className={`gsp-cat-btn ${isSelected ? 'active' : ''}`}
                      onClick={() => onSelectCategory(item.category)}
                    >
                      <span className="gsp-cat-dot" style={{ background: catTheme.color }} />
                      <span>{copy.categories[item.category]}</span>
                      <span className="gsp-cat-pct">{item.sharePct}%</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Cross-Border Converging Themes (activates dynamic theme resonance arcs on globe) */}
          {summary.topThemes.length > 0 && (
            <div className="gsp-section">
              <div className="gsp-section-head">
                <span className="gsp-section-label">{copy.convergingThemes}</span>
                {activeTheme && (
                  <button
                    type="button"
                    className="gsp-theme-clear-btn"
                    onClick={() => onSelectTheme(null)}
                  >
                    {copy.activeThemeClear} ×
                  </button>
                )}
              </div>
              <div className="gsp-themes-wrap">
                {summary.topThemes.slice(0, 6).map((theme) => {
                  const catTheme = CATEGORY_THEME[theme.category] ?? CATEGORY_THEME.BREAKING;
                  const isThemeActive =
                    Boolean(activeTheme) &&
                    activeTheme?.toLowerCase() === theme.keyword.toLowerCase();
                  return (
                    <button
                      key={theme.keyword}
                      type="button"
                      className={`global-theme-chip ${isThemeActive ? 'active' : ''}`}
                      onClick={() => handleThemeClick(theme)}
                      title={
                        theme.subDomain
                          ? `${theme.subDomain} · ${theme.countryCodes.join(', ')}`
                          : theme.countryCodes.join(', ')
                      }
                    >
                      <span className="gsp-cat-dot" style={{ background: catTheme.color }} />
                      <span className="gsp-theme-kw">{theme.keyword}</span>
                      <span className="gsp-theme-cnt">{copy.countriesUnit(theme.countryCount)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5-Continent Regional #1 Dispatches */}
          {summary.regionalLeaders.length > 0 && (
            <div className="gsp-section gsp-regions-section">
              <div className="gsp-section-label">{copy.regionalLeaders}</div>
              <div className="gsp-regions-list">
                {summary.regionalLeaders.map((leader) => {
                  const catTheme = CATEGORY_THEME[leader.category] ?? CATEGORY_THEME.BREAKING;
                  return (
                    <button
                      key={leader.region}
                      type="button"
                      className="global-region-row"
                      onClick={() => onSelectHubById(leader.hubId)}
                    >
                      <span className="gsp-region-code">{copy.regionShort[leader.region]}</span>
                      <span className="gsp-cat-dot" style={{ background: catTheme.color }} />
                      <span className="gsp-region-city">{leader.hubName}</span>
                      <span className="gsp-region-headline">{leader.headline}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Global Social Pulse (Bluesky + Mastodon live trends) */}
          {socialPulse.length > 0 && (
            <div className="gsp-section">
              <div className="gsp-section-label">{copy.socialPulseLabel}</div>
              <div className="gsp-social-wrap">
                {socialPulse.map((item, idx) => (
                  <a
                    key={`${item.platform}-${idx}`}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="gsp-social-chip"
                    title={`${item.platform}: ${item.label}`}
                  >
                    <span className="gsp-social-plat">
                      {item.platform === 'Bluesky' ? 'BSKY' : 'MSTD'}
                    </span>
                    <span className="gsp-social-text">{item.label}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'VELOCITY' && (
        <>
          <div className="gsp-velocity-head">
            <p className="gsp-sources-note">{copy.velocityNote}</p>
            {engine && (
              <span className="gsp-bucket-pill">
                {lang === 'ko'
                  ? `24H 버킷 ${engine.historySnapshots}회`
                  : `24H · ${engine.historySnapshots} snap${engine.historySnapshots === 1 ? '' : 's'}`}
              </span>
            )}
          </div>

          <div className="gsp-velocity-list">
            {velocityLeaders.map((item, idx) => {
              const catTheme = CATEGORY_THEME[item.category] ?? CATEGORY_THEME.BREAKING;
              const sign = item.deltaPct >= 0 ? '+' : '';
              const isHot = item.surgeState === 'NEW' || item.surgeState === 'SURGING';
              return (
                <button
                  key={item.hubId}
                  type="button"
                  className="gsp-velocity-row"
                  onClick={() => onSelectHubById(item.hubId)}
                >
                  <span className="gsp-vel-rank">{copy.rankBadge(idx + 1)}</span>
                  <span className="gsp-cat-dot" style={{ background: catTheme.color }} />
                  <div className="gsp-vel-main">
                    <div className="gsp-vel-loc">
                      <span className="gsp-vel-city">{item.hubName}</span>
                      <span className="gsp-vel-cc">{item.countryCode}</span>
                    </div>
                    <div className="gsp-vel-headline">{item.headline}</div>
                  </div>
                  <span className={`gsp-vel-delta ${isHot ? 'is-hot' : ''}`}>
                    {item.surgeState === 'NEW'
                      ? `${copy.surgeNew} ${sign}${item.deltaPct}%`
                      : `▲ ${sign}${item.deltaPct}%`}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {tab === 'SOURCES' && (
        <>
          <p className="gsp-sources-note">{copy.sourcesArchitectureNote}</p>

          <div className="gsp-telemetry-grid">
            <div className="gsp-telemetry-card">
              <span className="gsp-telemetry-val">{summary.totalCountries}</span>
              <span className="gsp-telemetry-lbl">{lang === 'ko' ? '상시 국가' : 'Countries'}</span>
            </div>
            <div className="gsp-telemetry-card">
              <span className="gsp-telemetry-val">{summary.totalHubs}</span>
              <span className="gsp-telemetry-lbl">{lang === 'ko' ? '글로벌 거점' : 'Live Hubs'}</span>
            </div>
            <div className="gsp-telemetry-card">
              <span className="gsp-telemetry-val">{summary.totalSignals}</span>
              <span className="gsp-telemetry-lbl">{lang === 'ko' ? '수집 시그널' : 'Signals'}</span>
            </div>
          </div>

          {engine && (
            <div className="gsp-engine-bar">
              <div className="gsp-engine-bar-top">
                <span className="mono-live-dot" />
                <span className="gsp-engine-title">{copy.engineBadgeLabel}</span>
                <span className="gsp-engine-layer">{engine.cacheLayer}</span>
              </div>
              <div className="gsp-engine-meta">
                <span>&lt;15ms Gzip+ETag</span>
                <span>·</span>
                <span>{engine.shardCount}-Shard BG</span>
                <span>·</span>
                <span>
                  {engine.compressedSnapKb
                    ? `${engine.compressedSnapKb}KB`
                    : engine.backend === 'UPSTASH_REDIS'
                      ? 'Upstash KV'
                      : 'Edge /tmp KV'}
                </span>
                <span>·</span>
                <span>
                  {engine.deepCachedHubs
                    ? `${engine.deepCachedHubs} Deep`
                    : `${engine.historySnapshots}B`}
                </span>
                <span>·</span>
                <span>{engine.mapResolution || '50m · 4K Vector'}</span>
              </div>
            </div>
          )}

          {sources.length > 0 && (
            <div className="gsp-sources-list">
              {sources.map((src) => (
                <div key={src.id} className="gsp-source-row">
                  <div className="gsp-source-left">
                    <span className="gsp-cat-dot" style={{ background: src.color }} />
                    <span className="gsp-source-name">{src.label}</span>
                  </div>
                  <span className="gsp-source-count">
                    {src.count.toLocaleString()} {src.unit}
                  </span>
                </div>
              ))}
            </div>
          )}

          {summary.regionalLeaders.length > 0 && (
            <div className="gsp-section">
              <div className="gsp-section-label">{copy.regionCoverageLabel}</div>
              <div className="gsp-region-matrix">
                {summary.regionalLeaders.map((r) => (
                  <span key={r.region} className="gsp-matrix-chip">
                    <span>{copy.regionShort[r.region]}</span>
                    <strong>{r.hubCount}</strong>
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};
