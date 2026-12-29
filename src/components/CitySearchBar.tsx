import React, { useEffect, useRef, useState } from 'react';
import { Search, Loader2, MapPin, X } from 'lucide-react';
import type { AutocompletePrediction } from '../types';

interface CitySearchBarProps {
  onSelectPlaceId: (placeId: string, label: string, sessionToken: string) => void;
  onError: (msg: string) => void;
}

export const CitySearchBar: React.FC<CitySearchBarProps> = ({ onSelectPlaceId, onError }) => {
  const [query, setQuery] = useState('');
  const [predictions, setPredictions] = useState<AutocompletePrediction[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const sessionTokenRef = useRef<string | null>(null);
  const lastFetchedQueryRef = useRef<string>('');
  const latchedFailedQueryRef = useRef<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Debounced (>= 250ms) autocomplete reusing sessionToken and halting on 400/403/429
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setPredictions([]);
      setOpen(false);
      return;
    }
    if (trimmed === lastFetchedQueryRef.current || trimmed === latchedFailedQueryRef.current) {
      return;
    }

    const timer = window.setTimeout(async () => {
      sessionTokenRef.current ??= crypto.randomUUID();
      setLoading(true);
      try {
        const resp = await fetch('/api/places/autocomplete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            input: trimmed,
            sessionToken: sessionTokenRef.current,
          }),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          if (resp.status === 429 || resp.status === 403 || resp.status === 400) {
            latchedFailedQueryRef.current = trimmed;
          }
          onError(data?.error || `도시 검색 오류 (${resp.status})`);
          setPredictions([]);
          return;
        }

        lastFetchedQueryRef.current = trimmed;
        const parsed: AutocompletePrediction[] = (data?.suggestions ?? [])
          .map((s: {
            placePrediction?: {
              placeId?: string;
              text?: { text?: string };
              structuredFormat?: {
                mainText?: { text?: string };
                secondaryText?: { text?: string };
              };
            };
          }) => {
            const p = s?.placePrediction;
            if (!p?.placeId) return null;
            const fullText = p.text?.text ?? '';
            return {
              placeId: p.placeId,
              mainText: p.structuredFormat?.mainText?.text ?? fullText,
              secondaryText: p.structuredFormat?.secondaryText?.text ?? '',
              fullText,
            };
          })
          .filter(Boolean);

        setPredictions(parsed);
        setOpen(parsed.length > 0);
      } catch {
        onError('도시 자동완성 요청 중 네트워크 오류가 발생했습니다.');
      } finally {
        setLoading(false);
      }
    }, 320);

    return () => window.clearTimeout(timer);
  }, [query, onError]);

  const handleChoose = (pred: AutocompletePrediction) => {
    const token = sessionTokenRef.current || crypto.randomUUID();
    sessionTokenRef.current = null; // Reset session token after place selection
    lastFetchedQueryRef.current = pred.mainText;
    setQuery(pred.mainText);
    setOpen(false);
    onSelectPlaceId(pred.placeId, pred.fullText, token);
  };

  return (
    <div ref={wrapperRef} className="city-search-wrapper">
      <div className="city-search-input-box">
        <Search size={15} className="search-icon" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            latchedFailedQueryRef.current = null;
            setQuery(e.target.value);
          }}
          onFocus={() => predictions.length > 0 && setOpen(true)}
          placeholder="전 세계 국가·도시 검색 (예: 하노이, 취리히, 카이로, 시카고…)"
          aria-label="전 세계 국가 및 도시 실시간 토픽 검색"
        />
        {loading && <Loader2 size={15} className="spin-icon" />}
        {query && !loading && (
          <button
            type="button"
            className="clear-search-btn"
            onClick={() => {
              setQuery('');
              setPredictions([]);
              setOpen(false);
              lastFetchedQueryRef.current = '';
            }}
            aria-label="검색어 지우기"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {open && predictions.length > 0 && (
        <ul className="autocomplete-dropdown" role="listbox">
          {predictions.map((p) => (
            <li key={p.placeId}>
              <button type="button" onClick={() => handleChoose(p)} className="autocomplete-item">
                <MapPin size={14} className="pin-accent" />
                <div className="autocomplete-texts">
                  <span className="autocomplete-main">{p.mainText}</span>
                  {p.secondaryText && <span className="autocomplete-sub">{p.secondaryText}</span>}
                </div>
                <span className="autocomplete-fly-badge">3D 이동 · 실시간 수집</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
