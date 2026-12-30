import React, { useEffect, useState } from 'react';
import { GitCommit, X } from 'lucide-react';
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

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const releases: ReleaseEntry[] = info?.releases ?? [
    {
      version: __APP_VERSION__,
      date: '2026-12-30',
      tag: `v${__APP_VERSION__}`,
      highlightsEn: ['Editorial cartographic UI overhaul, precision 3D needle beacons, and ranked dispatch ledger'],
      highlightsKo: ['전문 에디토리얼·카토그래피 디자인 개편, 정밀 3D 니들 비콘 및 우측 브리핑 렛저 적용'],
    },
  ];

  return (
    <div className="popover-backdrop" onClick={onClose}>
      <section
        className="version-modal"
        role="dialog"
        aria-modal="true"
        aria-label={copy.versionTitle}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="version-modal-head">
          <div className="version-title-group">
            <GitCommit size={15} />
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
          {releases.map((rel, idx) => {
            const notes = lang === 'ko' ? rel.highlightsKo : rel.highlightsEn;
            return (
              <div key={rel.version} className={`version-entry ${idx === 0 ? 'is-latest' : ''}`}>
                <div className="version-entry-head">
                  <span className="version-tag-chip">{rel.tag}</span>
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
