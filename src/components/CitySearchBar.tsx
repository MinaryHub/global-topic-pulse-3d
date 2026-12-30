import React, { useEffect, useRef, useState } from 'react';
import { Search, Loader2, MapPin, X } from 'lucide-react';
import { UI_COPY } from '../i18n';
import type { AutocompletePrediction, Lang } from '../types';

interface CitySearchBarProps {
  lang: Lang;
  onSelectPlace: (place: AutocompletePrediction) => void;
  onError: (msg: string) => void;
}

export const CitySearchBar: React.FC<CitySearchBarProps> = ({ lang, onSelectPlace, onError }) => {
  const copy = UI_COPY[lang];
  const [query, setQuery] = useState('');
  const [predictions, setPredictions] = useState<AutocompletePrediction[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const lastFetchedQueryRef = useRef<string>('');
  const latchedFailedQueryRef = useRef<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        return;
      }
      if (!isEditable && e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        inputRef.current?.focus();
        return;
      }
      if (e.key === 'Escape' && document.activeElement === inputRef.current) {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKeyDown);
    };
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
      setLoading(true);
      try {
        const resp = await fetch('/api/places/autocomplete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            input: trimmed,
            lang,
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
        const parsed: AutocompletePrediction[] = Array.isArray(data?.predictions)
          ? data.predictions.filter(
              (p: Partial<AutocompletePrediction>) =>
                Boolean(p?.placeId) &&
                typeof p?.position?.lat === 'number' &&
                typeof p?.position?.lng === 'number'
            )
          : [];

        setPredictions(parsed);
        setOpen(parsed.length > 0);
      } catch {
        onError(copy.networkError);
      } finally {
        setLoading(false);
      }
    }, 260);

    return () => window.clearTimeout(timer);
  }, [query, lang, onError, copy.networkError]);

  const handleChoose = (pred: AutocompletePrediction) => {
    lastFetchedQueryRef.current = `${pred.mainText}:${lang}`;
    setQuery(pred.mainText);
    setOpen(false);
    inputRef.current?.blur();
    onSelectPlace(pred);
  };

  return (
    <div ref={wrapperRef} className="city-search-wrapper">
      <div className="city-search-input-box">
        <Search size={13} className="search-icon" />
        <input
          ref={inputRef}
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
        {loading && <Loader2 size={13} className="spin-icon search-icon" />}
        {!query && !loading && <kbd className="search-kbd">/</kbd>}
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
