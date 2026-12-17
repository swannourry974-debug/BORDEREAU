import React from 'react';
import { useLang } from '@/lib/LangContext';

export default function CatalogueSearchIntro() {
  const { t } = useLang();
  return (
    <div
      className="relative mb-5 p-5"
      style={{
        background: 'var(--bordero-surface-strong)',
        border: '1px solid var(--bordero-line)',
        borderRadius: 'var(--bordero-radius-lg)',
        boxShadow: 'var(--bordero-shadow-paper)',
      }}
    >
      <div className="font-ui mb-2 text-[10px] font-bold uppercase tracking-[2px]" style={{ color: 'var(--bordeaux)' }}>
        {t('catalogue_intro_eyebrow')}
      </div>
      <div className="font-heading mb-2 text-[24px] font-bold leading-tight" style={{ color: 'var(--bordeaux)' }}>
        {t('catalogue_intro_title')}
      </div>
      <div className="font-body text-[16px] leading-7" style={{ color: 'var(--encre-douce)' }}>
        {t('catalogue_intro_desc')}
      </div>
    </div>
  );
}
