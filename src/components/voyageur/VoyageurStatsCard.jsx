import React from 'react';
import { useLang } from '@/lib/LangContext';

const LEVELS = [
  { key: 1, min: 0,  max: 0,  emoji: '🌱' },
  { key: 2, min: 1,  max: 4,  emoji: '✈️' },
  { key: 3, min: 5,  max: 14, emoji: '🌍' },
  { key: 4, min: 15, max: 29, emoji: '🎖️' },
  { key: 5, min: 30, max: Infinity, emoji: '👑' },
];

function getLevel(count) {
  return LEVELS.find(l => count >= l.min && count <= l.max) || LEVELS[0];
}

export default function VoyageurStatsCard({ missions }) {
  const { t } = useLang();
  const livrees = missions.filter(m => ['livree', 'retiree'].includes(m.statut));
  const gainsTotal = livrees.reduce((s, m) => s + (m.commission || 0), 0);
  const enCours = missions.filter(m => ['acceptee', 'engagee', 'en_transit', 'deposee_relais'].includes(m.statut)).length;
  const depotsDansLesDelais = missions.filter((m) => m.deposee_relais_at && m.date_limite && new Date(m.deposee_relais_at) <= new Date(m.date_limite)).length;
  const level = getLevel(livrees.length);

  // Progress vers le prochain niveau
  const nextLevel = LEVELS.find(l => l.min > livrees.length);
  const progress = nextLevel
    ? ((livrees.length - level.min) / (nextLevel.min - level.min)) * 100
    : 100;

  return (
    <div style={{
      background: 'var(--papier)',
      border: '2px solid var(--bordeaux)',
      marginBottom: 20,
      boxShadow: '4px 4px 0 rgba(128,0,32,0.18)',
      overflow: 'hidden',
    }}>
      {/* Bandeau titre */}
      <div style={{
        background: 'var(--bordeaux)',
        padding: '8px 16px',
        display: 'flex', alignItems: 'center', gap: 8,
      }}>
        <span style={{ fontSize: 16 }}>{level.emoji}</span>
        <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--creme)' }}>
          {t(`voy_level_${level.key}`)}
        </span>
      </div>

      {/* Stats principales */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 0 }}>
        {[
          { val: livrees.length, labelKey: 'voy_stats_livraisons', icon: '📦', color: 'var(--statut-valide)' },
          { val: `${gainsTotal.toFixed(2)} €`, labelKey: 'voy_stats_gains', icon: '💰', color: 'var(--bordeaux)' },
          { val: enCours, labelKey: 'voy_stats_en_cours', icon: '✈️', color: 'var(--statut-transit)' },
        ].map(({ val, labelKey, icon, color }, i) => (
          <div key={labelKey} style={{
            textAlign: 'center', padding: '18px 8px',
            borderRight: i < 2 ? '1px dashed rgba(26,16,8,0.15)' : 'none',
          }}>
            <div style={{ fontSize: 18, marginBottom: 4 }}>{icon}</div>
            <div style={{ fontFamily: 'Playfair Display, serif', fontSize: labelKey === 'voy_stats_gains' ? 15 : 22, fontWeight: 700, color, lineHeight: 1.1 }}>
              {val}
            </div>
            <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 7.5, letterSpacing: 1.5, textTransform: 'uppercase', color: 'rgba(26,16,8,0.4)', marginTop: 4 }}>
              {t(labelKey)}
            </div>
          </div>
        ))}
      </div>

      {/* Barre de progression */}
      <div style={{ padding: '10px 16px 14px', borderTop: '1px dashed rgba(26,16,8,0.15)' }}>
        {nextLevel ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 8, letterSpacing: 1, color: 'rgba(26,16,8,0.4)', textTransform: 'uppercase' }}>
                {t('voy_stats_progression')} → {nextLevel.emoji} {t(`voy_level_${nextLevel.key}`)}
              </span>
              <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 10, color: 'var(--bordeaux)', fontWeight: 700 }}>
                {livrees.length} / {nextLevel.min}
              </span>
            </div>
            <div style={{ background: 'rgba(26,16,8,0.1)', height: 6, position: 'relative' }}>
              <div style={{
                height: '100%', background: 'var(--bordeaux)',
                width: `${Math.min(progress, 100)}%`,
                transition: 'width 0.6s ease',
              }} />
            </div>
          </>
        ) : (
          <div style={{ textAlign: 'center', fontFamily: "'Cormorant Garamond', serif", fontStyle: 'italic', fontSize: 12, color: 'var(--bordeaux)' }}>
            {t('voy_stats_niveau_max')}
          </div>
        )}

        {/* Indicateur relais */}
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8,
          marginTop: 10, paddingTop: 8, borderTop: '1px dashed rgba(26,16,8,0.15)',
          fontFamily: "'Inter', sans-serif", fontSize: 8, letterSpacing: 1, textTransform: 'uppercase',
          color: 'rgba(26,16,8,0.45)',
        }}>
          <span>🏪 {t('voy_stats_depots_delais')}</span>
          <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 12, fontWeight: 700, color: 'var(--statut-valide)' }}>
            {depotsDansLesDelais}
          </span>
        </div>

        {/* Message motivant */}
        <div style={{
          fontFamily: "'Cormorant Garamond', serif", fontStyle: 'italic',
          fontSize: 11, color: 'rgba(26,16,8,0.5)', marginTop: 10, textAlign: 'center', lineHeight: 1.5,
        }}>
          {t(`voy_level_${level.key}_msg`)}
        </div>
      </div>
    </div>
  );
}
