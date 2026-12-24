import React, { useEffect, useId, useRef, useState } from 'react';
import { Mic, Search, Square, X } from 'lucide-react';
import CouponButton from '@/components/shared/CouponButton';
import { useLang } from '@/lib/LangContext';

const SPEECH_LANGS = { fr: 'fr-FR', en: 'en-US', es: 'es-ES' };

function getSpeechRecognition() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export default function SearchBlock({ onSearch, initialQuery = '' }) {
  const { t, lang } = useLang();
  const listId = useId();
  const [query, setQuery] = useState(initialQuery || '');
  const [feedback, setFeedback] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const [listening, setListening] = useState(false);
  const abortRef = useRef(null);
  const debounceRef = useRef(null);
  const recognitionRef = useRef(null);
  const speechSupported = Boolean(getSpeechRecognition());

  // Le texte cherché dans l'URL (`?q=`) reste dans le champ au retour des résultats.
  useEffect(() => {
    if (typeof initialQuery === 'string') setQuery(initialQuery);
  }, [initialQuery]);

  // Suggestions automatiques pendant la saisie (titre, auteur, ISBN).
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (abortRef.current) abortRef.current.abort();
    const q = query.trim();
    if (q.length < 2) {
      setSuggestions([]);
      setSuggestionsLoading(false);
      setOpen(false);
      return;
    }
    setSuggestionsLoading(true);
    debounceRef.current = setTimeout(async () => {
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const langRestrict = ['fr', 'en', 'es'].includes(lang) ? `&langRestrict=${lang}` : '';
        const res = await fetch(
          `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=6${langRestrict}`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error('suggestions');
        const data = await res.json();
        const seen = new Set();
        const next = (data?.items || [])
          .map((item) => {
            const info = item.volumeInfo || {};
            const isbn = info.industryIdentifiers?.find(x => x.type === 'ISBN_13')?.identifier
              || info.industryIdentifiers?.find(x => x.type === 'ISBN_10')?.identifier
              || '';
            return {
              id: item.id,
              title: info.title || '',
              author: info.authors?.[0] || '',
              year: info.publishedDate?.slice(0, 4) || '',
              isbn,
            };
          })
          .filter((item) => {
            if (!item.title || seen.has(item.title.toLowerCase())) return false;
            seen.add(item.title.toLowerCase());
            return true;
          })
          .slice(0, 6);
        setSuggestions(next);
        setOpen(true);
        setHighlighted(-1);
      } catch (error) {
        if (error.name !== 'AbortError') {
          setSuggestions([]);
          setOpen(false);
        }
      } finally {
        setSuggestionsLoading(false);
      }
    }, 250);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, lang]);

  useEffect(() => () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (abortRef.current) abortRef.current.abort();
    if (recognitionRef.current) {
      try { recognitionRef.current.abort(); } catch { /* rien */ }
    }
  }, []);

  const runSearch = (value) => {
    const clean = String(value || '').trim();
    if (clean.length < 2) {
      setFeedback(t('search_min_chars'));
      return;
    }
    setFeedback('');
    setOpen(false);
    setHighlighted(-1);
    onSearch(clean);
  };

  const submit = () => runSearch(query);

  const selectSuggestion = (suggestion) => {
    const value = suggestion.isbn || suggestion.title;
    setQuery(suggestion.title);
    runSearch(value);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (suggestions.length === 0) return;
      setOpen(true);
      setHighlighted((h) => (h + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (suggestions.length === 0) return;
      setOpen(true);
      setHighlighted((h) => (h <= 0 ? suggestions.length - 1 : h - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (open && highlighted >= 0 && suggestions[highlighted]) {
        selectSuggestion(suggestions[highlighted]);
      } else {
        submit();
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      setHighlighted(-1);
    }
  };

  const toggleVoice = () => {
    if (listening) {
      try { recognitionRef.current?.stop(); } catch { /* rien */ }
      return;
    }
    const Recognition = getSpeechRecognition();
    if (!Recognition) {
      setFeedback(t('search_voice_unsupported'));
      return;
    }
    try {
      const recognition = new Recognition();
      recognition.lang = SPEECH_LANGS[lang] || 'fr-FR';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onstart = () => {
        setListening(true);
        setFeedback(t('search_voice_listening'));
      };
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim() || '';
        if (!transcript) {
          setFeedback(t('search_voice_empty'));
          return;
        }
        setQuery(transcript);
        setFeedback('');
        onSearch(transcript);
      };
      recognition.onerror = (event) => {
        if (event.error === 'no-speech') setFeedback(t('search_voice_empty'));
        else if (event.error === 'aborted') setFeedback('');
        else setFeedback(t('search_voice_error'));
      };
      recognition.onend = () => setListening(false);
      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      setFeedback(t('search_voice_unsupported'));
    }
  };

  const clearQuery = () => {
    setQuery('');
    setSuggestions([]);
    setOpen(false);
    setFeedback('');
  };

  return (
    <div
      className="relative mb-5 p-4"
      style={{
        background: 'var(--bordero-surface-strong)',
        border: '1px solid var(--bordero-line)',
        borderRadius: 'var(--bordero-radius-md)',
        boxShadow: 'var(--bordero-shadow-paper)',
      }}
    >
      <label htmlFor="catalogue-search-input" className="font-ui mb-2 block text-[11px] uppercase tracking-[1.4px]" style={{ color: 'var(--encre-douce)' }}>
        {t('search_label')}
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--bordeaux)' }} />
          <input
            id="catalogue-search-input"
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open && suggestions.length > 0}
            aria-controls={listId}
            aria-activedescendant={open && highlighted >= 0 ? `${listId}-${highlighted}` : undefined}
            autoComplete="off"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setFeedback(''); }}
            onKeyDown={handleKeyDown}
            onFocus={() => suggestions.length > 0 && setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            placeholder={t('search_placeholder')}
            className="w-full min-w-0 py-3 pl-10 pr-10 text-[16px] outline-none"
            style={{ fontFamily: "'Inter', sans-serif", color: 'var(--encre)', background: '#FFFAF0', border: '1px solid var(--bordero-line-strong)', borderRadius: 14 }}
          />
          {query && (
            <button
              type="button"
              onClick={clearQuery}
              aria-label={t('voy_trip_clear')}
              className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full"
              style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--encre-douce)' }}
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
          {open && suggestions.length > 0 && (
            <ul
              id={listId}
              role="listbox"
              aria-label={t('search_suggestions_aria')}
              className="absolute left-0 right-0 top-full z-50 mt-1 max-h-72 overflow-y-auto"
              style={{ background: 'var(--bordero-surface-strong)', border: '1px solid var(--bordero-line-strong)', borderRadius: 12, boxShadow: 'var(--bordero-shadow-paper)' }}
            >
              {suggestions.map((s, i) => (
                <li key={s.id} role="option" id={`${listId}-${i}`} aria-selected={i === highlighted}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => selectSuggestion(s)}
                    onMouseEnter={() => setHighlighted(i)}
                    className="flex w-full flex-col items-start gap-0.5 px-3.5 py-2.5 text-left"
                    style={{
                      background: i === highlighted ? 'rgba(110,30,46,0.08)' : 'transparent',
                      border: 'none',
                      borderBottom: i < suggestions.length - 1 ? '1px dashed var(--bordero-line)' : 'none',
                      cursor: 'pointer',
                    }}
                  >
                    <span className="font-playfair text-[14px] font-bold" style={{ color: 'var(--encre)' }}>{s.title}</span>
                    <span className="font-ui text-[10px] uppercase tracking-[1px]" style={{ color: 'var(--encre-douce)' }}>
                      {[s.author, s.year].filter(Boolean).join(' · ')}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={toggleVoice}
            aria-label={listening ? t('search_voice_stop') : t('search_voice_aria')}
            aria-pressed={listening}
            title={speechSupported ? (listening ? t('search_voice_stop') : t('search_voice')) : t('search_voice_unsupported')}
            className="flex min-h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl border transition"
            style={{
              background: listening ? 'var(--bordeaux)' : 'transparent',
              color: listening ? 'var(--creme)' : 'var(--bordeaux)',
              borderColor: listening ? 'var(--bordeaux)' : 'var(--bordero-line-strong)',
              cursor: 'pointer',
            }}
          >
            {listening ? <Square size={16} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
          </button>
          <CouponButton onClick={submit} className="w-full sm:w-auto justify-center">{t('search_submit')}</CouponButton>
        </div>
      </div>
      {listening && (
        <p role="status" aria-live="polite" className="mt-2 font-typewriter text-[11px] leading-relaxed text-bordeaux">
          {t('search_voice_listening')}
        </p>
      )}
      {feedback && !listening && (
        <p role="status" aria-live="polite" className="mt-2 font-typewriter text-[11px] leading-relaxed text-bordeaux">{feedback}</p>
      )}
      {suggestionsLoading && query.trim().length >= 2 && (
        <p className="mt-2 font-typewriter text-[11px] leading-relaxed" style={{ color: 'var(--encre-douce)' }}>
          {t('search_suggestions_loading')}
        </p>
      )}
    </div>
  );
}
