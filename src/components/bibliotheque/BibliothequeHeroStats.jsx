import React from 'react';
import { BorderoLogo } from '@/components/bordero';
import { useLang } from '@/lib/LangContext';

function Stat({ icon, value, label, compact = false }) {
  return (
    <div
      className="flex min-w-0 items-center gap-3 p-3"
      style={{
        background: '#FFFBF2',
        border: '1px solid rgba(75, 18, 32, 0.24)',
        borderRadius: 'var(--bordero-radius-md)',
        boxShadow: '0 2px 8px rgba(59, 42, 35, 0.08)',
      }}
    >
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-base font-bold"
        style={{ background: 'rgba(110, 30, 46, 0.10)', color: '#6E1E2E' }}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <div
          className={`bordero-title leading-tight ${compact ? 'text-lg' : 'text-2xl'}`}
          style={{ color: '#4B1220', overflowWrap: 'anywhere' }}
        >
          {value}
        </div>
        <div
          className="bordero-ui text-[10px] font-bold uppercase leading-tight tracking-[0.9px]"
          style={{ color: '#4B1220', opacity: 0.82 }}
        >
          {label}
        </div>
      </div>
    </div>
  );
}

export default function BibliothequeHeroStats({ owned, read, favorites, level }) {
  const { t } = useLang();
  return (
    <section className="bordero-card-premium relative overflow-hidden p-5 sm:p-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-sm">
          <BorderoLogo />
          <h1 className="bordero-title mt-5 text-3xl leading-tight sm:text-4xl" style={{ color: 'var(--bordeaux)' }}>{t('cat_my_library')}</h1>
          <p className="bordero-copy mt-3 text-base leading-snug sm:text-lg">{t('cat_library_desc')}</p>
        </div>
        <div className="grid w-full grid-cols-2 gap-2.5 sm:gap-3 lg:max-w-[440px]">
          <Stat icon="▰" value={owned} label={t('cat_owned_books')} />
          <Stat icon="▣" value={read} label={t('cat_read_books')} />
          <Stat icon="★" value={favorites} label={t('cat_favorites')} />
          <Stat icon="✦" value={level} label={t('cat_reader_level')} compact={typeof level === 'string' && level.length > 10} />
        </div>
      </div>
    </section>
  );
}
