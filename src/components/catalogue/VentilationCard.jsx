import React, { useState } from 'react';
import { useLang } from '@/lib/LangContext';

/**
 * Affiche la ventilation transparente des frais pour une zone donnée
 * Express : Voyageur | Relais | Admin
 * Collectif : Malle | Relais | Admin
 */
export default function VentilationCard({ zone, mode = 'express' }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  if (!zone) return null;

  const isExpress = mode === 'express';
  const data = isExpress ? zone.express : zone.collectif;

  return (
    <div style={{ marginBottom: 14 }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          background: 'transparent', border: 'none', cursor: 'pointer',
          fontFamily: 'IM Fell English, serif', fontStyle: 'italic',
          fontSize: 11, color: 'hsl(var(--muted-foreground))',
          padding: 0, display: 'flex', alignItems: 'center', gap: 6,
        }}
      >
        {open ? '▼' : '▶'} {t('cat_see_cost_breakdown')}
      </button>

      {open && (
        <div style={{
          marginTop: 8, background: 'rgba(26,16,8,0.03)',
          border: '1px dashed hsl(var(--border))', padding: '12px 14px',
          animation: 'fadeSlideIn 0.2s ease both',
        }}>
          {isExpress ? (
            <>
              <Row label={t('cat_part_traveler')} value={data.part_voyageur} color="#1a5276" />
              <Row label={t('cat_part_relay')} value={data.part_relais} color="#6c3483" />
              <Row label={t('cat_part_admin')} value={data.part_admin} color="var(--bordeaux)" />
              <TotalRow value={data.prix_client} label={t('cat_total_client')} />
            </>
          ) : (
            <>
              <Row label={t('cat_part_relay_trunk')} value={data.part_relais} color="#6c3483" />
              <Row label={t('cat_admin_logistics')} value={data.part_admin} color="var(--bordeaux)" />
              <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed hsl(var(--border))', fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 11, color: 'hsl(var(--muted-foreground))' }}>
                {t('cat_full_trunk', { price: data.prix_malle.toFixed(2), avg: data.cout_moyen_livre.toFixed(2) })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Row({ label, value, color }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
      <span style={{ fontFamily: 'Special Elite, monospace', fontSize: 10, letterSpacing: 1, color: 'hsl(var(--muted-foreground))' }}>{label}</span>
      <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 13, fontWeight: 700, color }}>{value.toFixed(2)} €</span>
    </div>
  );
}

function TotalRow({ value, label }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid hsl(var(--border))', paddingTop: 8, marginTop: 4 }}>
      <span style={{ fontFamily: 'Special Elite, monospace', fontSize: 11, letterSpacing: 2, textTransform: 'uppercase' }}>{label}</span>
      <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 18, fontWeight: 700, color: 'var(--bordeaux)' }}>{value.toFixed(2)} €</span>
    </div>
  );
}
