import React from 'react';
import { useLang } from '@/lib/LangContext';

const OPTIONS = [
  { id: 'application', titleKey: 'cat_tracking_option_app', descKey: 'cat_via_app_desc' },
  { id: 'email', titleKey: 'cat_tracking_option_email', descKey: 'cat_by_email_desc' },
];

export default function SuiviFacturationChoice({ value, onChange }) {
  const { t } = useLang();
  const selected = OPTIONS.find((option) => option.id === value) || OPTIONS[0];
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--encre-douce)', marginBottom: 8 }}>
        {t('cat_tracking_title')}
      </div>
      <div role="group" aria-label={t('cat_tracking_title')} style={{ display: 'flex', gap: 8 }}>
        {OPTIONS.map((option) => {
          const active = value === option.id;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.id)}
              style={{
                flex: 1, minHeight: 40, padding: '9px 10px', cursor: 'pointer',
                fontFamily: "'Inter', sans-serif", fontSize: 11, fontWeight: 700,
                letterSpacing: 0.8, textTransform: 'uppercase',
                border: active ? '1.5px solid var(--bordeaux)' : '1px dashed var(--bordero-line-strong)',
                background: active ? 'rgba(110,30,46,0.08)' : 'transparent',
                color: active ? 'var(--bordeaux)' : 'var(--encre-douce)',
                borderRadius: 10,
              }}
            >
              {t(option.titleKey)}
            </button>
          );
        })}
      </div>
      <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 11, color: 'var(--encre-douce)', marginTop: 6 }}>
        {t(selected.descKey)}
      </div>
    </div>
  );
}
