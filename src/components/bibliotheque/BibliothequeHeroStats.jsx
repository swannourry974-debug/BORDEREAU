import React from 'react';
import { BorderoLogo } from '@/components/bordero';
import { useLang } from '@/lib/LangContext';

function Stat({ icon, value, label }) {
  return (
    <div className="bordero-surface flex items-center gap-3 p-3">
      <span className="text-xl" style={{ color: 'var(--sepia)' }}>{icon}</span>
      <div>
        <div className="bordero-title text-xl leading-none" style={{ color: 'var(--bordeaux)' }}>{value}</div>
        <div className="bordero-ui text-[10px] uppercase tracking-[1px]" style={{ color: 'var(--encre-douce)' }}>{label}</div>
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
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat icon="▰" value={owned} label={t('cat_owned_books')} />
          <Stat icon="▣" value={read} label={t('cat_read_books')} />
          <Stat icon="★" value={favorites} label={t('cat_favorites')} />
          <Stat icon="✦" value={level} label={t('cat_reader_level')} />
        </div>
      </div>
    </section>
  );
}
