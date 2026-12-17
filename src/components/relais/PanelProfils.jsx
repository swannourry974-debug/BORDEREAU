import React from 'react';
import ProfilsTableau from './ProfilsTableau';
import { PAPER, EYEBROW, PILL, ScanRule } from '@/components/scan/ScanKit';
import { useLang } from '@/lib/LangContext';

export default function PanelProfils() {
  const { t } = useLang();
  return (
    <div>
      <header style={{ ...PAPER, padding: '18px 20px', marginBottom: 16, position: 'relative', overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <div style={EYEBROW}>{t('rel_profils_eyebrow')}</div>
            <h1 className="bordero-title" style={{ fontSize: 'clamp(20px, 4vw, 26px)', lineHeight: 1.15, margin: '6px 0 0' }}>
              {t('rel_profils_title')}
            </h1>
            <p className="bordero-copy" style={{ fontSize: 14, fontStyle: 'italic', margin: '4px 0 0' }}>
              {t('rel_profils_subtitle')}
            </p>
          </div>
          <span aria-hidden="true" style={{ fontSize: 34, lineHeight: 1, opacity: 0.18, color: 'var(--bordeaux)' }}>📊</span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          <span style={PILL}>{t('rel_profils_chip_counter')}</span>
          <span style={PILL}>{t('rel_profils_chip_pickups')}</span>
          <span style={PILL}>{t('rel_profils_chip_penalties')}</span>
        </div>
      </header>
      <ScanRule label={t('rel_profils_rule')} />
      <ProfilsTableau />
    </div>
  );
}
