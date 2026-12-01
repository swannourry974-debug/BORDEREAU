import React, { useEffect, useRef, useState } from 'react';
import { Globe } from 'lucide-react';
import { useLang } from '@/lib/LangContext';
import { SUPPORTED_LANGUAGES } from '@/lib/i18n/index';

export default function LanguageMenu() {
  const { lang, setLang } = useLang();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  return (
    <div ref={ref} style={{ position: 'relative', flexShrink: 0 }}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Langue"
        className="font-ui"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 5,
          background: 'var(--bordero-surface-strong)',
          color: 'var(--bordeaux)',
          fontSize: 10,
          fontWeight: 700,
          letterSpacing: 1.2,
          textTransform: 'uppercase',
          padding: '8px 10px',
          border: '1px solid var(--bordero-line-strong)',
          cursor: 'pointer',
          whiteSpace: 'nowrap',
        }}
      >
        <Globe size={13} aria-hidden="true" />
        {String(lang || 'fr').toUpperCase()}
      </button>

      {open && (
        <ul
          role="listbox"
          style={{
            position: 'absolute',
            right: 0,
            top: 'calc(100% + 6px)',
            zIndex: 130,
            minWidth: 156,
            listStyle: 'none',
            margin: 0,
            padding: 6,
            background: 'var(--bordero-surface-strong)',
            border: '1px solid var(--bordero-line-strong)',
            boxShadow: 'var(--bordero-shadow-soft)',
          }}
        >
          {SUPPORTED_LANGUAGES.map(({ code, label }) => (
            <li key={code}>
              <button
                type="button"
                role="option"
                aria-selected={lang === code}
                onClick={() => { setLang(code); setOpen(false); }}
                className="font-ui"
                style={{
                  width: '100%',
                  textAlign: 'left',
                  padding: '9px 10px',
                  background: lang === code ? 'rgba(110,30,46,0.10)' : 'transparent',
                  color: 'var(--encre)',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: lang === code ? 700 : 500,
                }}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}