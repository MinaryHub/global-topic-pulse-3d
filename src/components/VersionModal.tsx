import React, { useEffect, useState } from 'react';
import { GitCommit, Tag, X } from 'lucide-react';
import { UI_COPY } from '../i18n';
import type { Lang, ReleaseEntry, VersionInfoResponse } from '../types';

declare const __APP_VERSION__: string;

interface VersionModalProps {
  open: boolean;
  lang: Lang;
  onClose: () => void;
}

export const VersionModal: React.FC<VersionModalProps> = ({ open, lang, onClose }) => {
  const copy = UI_COPY[lang];
  const [info, setInfo] = useState<VersionInfoResponse | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetch('/api/version')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) setInfo(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const releases: ReleaseEntry[] = info?.releases ?? [
    {
      version: __APP_VERSION__,
      date: '2026-12-29',
      tag: `v${__APP_VERSION__}`,
      highlightsEn: ['Monotone 3D & 2D On-Map Trends, English default + EN/KO switch'],
      highlightsKo: ['모노톤 3D/2D 지도 직관적 트렌드 카드 및 영문 기본·한영 전환'],
    },
  ];

  return (
    <div className="popover-backdrop" onClick={onClose}>
      <section className="version-modal" onClick={(e) => e.stopPropagation()}>
        <div className="version-modal-head">
          <div className="version-title-group">
            <GitCommit size={16} />
            <h3>{copy.versionTitle}</h3>
          </div>
          <button type="button" className="popover-close-btn" onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        </div>

        <div className="version-current-banner">
          <span>{copy.currentVersion}</span>
          <strong>v{info?.version ?? __APP_VERSION__}</strong>
        </div>

        <div className="version-list">
          {releases.map((rel) => {
            const notes = lang === 'ko' ? rel.highlightsKo : rel.highlightsEn;
            return (
              <div key={rel.version} className="version-entry">
                <div className="version-entry-head">
                  <span className="version-tag-chip">
                    <Tag size={11} />
                    {rel.tag}
                  </span>
                  <span className="version-date">{rel.date}</span>
                </div>
                <ul>
                  {notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
