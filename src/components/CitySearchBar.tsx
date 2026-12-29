import React, { useEffect, useRef, useState } from 'react';
import { Search, Loader2, MapPin, X } from 'lucide-react';
import { UI_COPY } from '../i18n';
import type { AutocompletePrediction, Lang } from '../types';

interface CitySearchBarProps {
  lang: Lang;
  onSelectPlaceId: (placeId: string, label: string, sessionToken: string) => void;
  onError: (msg: string) => void;
}

export const CitySearchBar: React.FC<CitySearchBarProps> = ({ lang, onSelectPlaceId, onError }) => {
  const copy = UI_COPY[lang];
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

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setPredictions([]);
      setOpen(false);
      return;
    }
    const cacheKey = `${trimmed}:${lang}`;
    if (cacheKey === lastFetchedQueryRef.current || cacheKey === latchedFailedQueryRef.current) {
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
            lang,
            sessionToken: sessionTokenRef.current,
          }),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          if (resp.status === 429 || resp.status === 403 || resp.status === 400) {
            latchedFailedQueryRef.current = cacheKey;
          }
          onError(data?.error || `Search error (${resp.status})`);
          setPredictions([]);
          return;
        }

        lastFetchedQueryRef.current = cacheKey;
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
        onError(copy.networkError);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [query, lang, onError, copy.networkError]);

  const handleChoose = (pred: AutocompletePrediction) => {
    const token = sessionTokenRef.current || crypto.randomUUID();
    sessionTokenRef.current = null;
    lastFetchedQueryRef.current = `${pred.mainText}:${lang}`;
    setQuery(pred.mainText);
    setOpen(false);
    onSelectPlaceId(pred.placeId, pred.fullText, token);
  };

  return (
    <div ref={wrapperRef} className="city-search-wrapper">
      <div className="city-search-input-box">
        <Search size={14} className="search-icon" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            latchedFailedQueryRef.current = null;
            setQuery(e.target.value);
          }}
          onFocus={() => predictions.length > 0 && setOpen(true)}
          placeholder={copy.searchPlaceholder}
          aria-label={copy.searchPlaceholder}
        />
        {loading && <Loader2 size={14} className="spin-icon" />}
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
            aria-label={copy.clearSearch}
          >
            <X size={13} />
          </button>
        )}
      </div>

      {open && predictions.length > 0 && (
        <ul className="autocomplete-dropdown" role="listbox">
          {predictions.map((p) => (
            <li key={p.placeId}>
              <button type="button" onClick={() => handleChoose(p)} className="autocomplete-item">
                <MapPin size={13} className="pin-accent" />
                <div className="autocomplete-texts">
                  <span className="autocomplete-main">{p.mainText}</span>
                  {p.secondaryText && <span className="autocomplete-sub">{p.secondaryText}</span>}
                </div>
                <span className="autocomplete-fly-badge">{copy.flyBadge}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
