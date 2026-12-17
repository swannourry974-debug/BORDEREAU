import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useLang } from '@/lib/LangContext';

const STATUTS = ['all', 'payee', 'en_transit', 'au_relais', 'livree', 'litige'];
const STATUT_LABELS = {
  all: 'lec_wa_statut_toutes',
  payee: 'lec_wa_statut_payees',
  en_transit: 'lec_wa_statut_en_transit',
  au_relais: 'lec_wa_statut_au_relais',
  livree: 'lec_wa_statut_livrees',
  litige: 'lec_wa_statut_litiges',
};
const STATUT_COLORS = {
  payee: 'var(--bordeaux)',
  en_transit: '#1a3a5c',
  au_relais: '#8B6914',
  livree: '#2d6a2d',
  litige: '#b41414',
};

export default function PanelWalletAdmin() {
  const { t, locale } = useLang();
  const [commandes, setCommandes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    base44.entities.Commande.list('-created_date', 200)
      .then(data => setCommandes(data || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = filter === 'all' ? commandes : commandes.filter(c => c.statut === filter);

  const totalCA = commandes.filter(c => c.statut !== 'en_attente_paiement').reduce((s, c) => s + (c.montant_paye || 0), 0);
  const nbLivrees = commandes.filter(c => c.statut === 'livree').length;
  const nbLitiges = commandes.filter(c => c.statut === 'litige').length;

  return (
    <div>
      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 24 }}>
        {[
          { labelKey: 'lec_wa_ca', value: totalCA.toFixed(2) + ' €', color: '#2d6a2d' },
          { labelKey: 'lec_wa_livraisons_ok', value: nbLivrees, color: 'var(--bordeaux)' },
          { labelKey: 'lec_wa_litiges', value: nbLitiges, color: '#b41414' },
        ].map(s => (
          <div key={s.labelKey} style={{
            background: 'var(--papier)', border: '1.5px solid rgba(26,16,8,0.15)',
            padding: '14px 12px', textAlign: 'center',
            boxShadow: '2px 2px 0 rgba(26,16,8,0.08)',
          }}>
            <div style={{ fontFamily: 'Playfair Display, serif', fontSize: 18, fontWeight: 700, color: s.color }}>{s.value}</div>
            <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 8, letterSpacing: 1.5, textTransform: 'uppercase', color: 'rgba(26,16,8,0.45)', marginTop: 4 }}>{t(s.labelKey)}</div>
          </div>
        ))}
      </div>

      {/* Filtres */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 20, flexWrap: 'wrap' }}>
        {STATUTS.map(s => (
          <button key={s} onClick={() => setFilter(s)} style={{
            padding: '6px 12px',
            background: filter === s ? 'var(--bordeaux)' : 'var(--papier)',
            color: filter === s ? 'var(--creme)' : 'rgba(26,16,8,0.55)',
            border: `1.5px solid ${filter === s ? 'var(--bordeaux)' : 'rgba(26,16,8,0.2)'}`,
            fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 1.5,
            textTransform: 'uppercase', cursor: 'pointer', transition: 'all 0.15s',
          }}>
            {t(STATUT_LABELS[s])}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 32, fontFamily: 'IM Fell English, serif', fontStyle: 'italic', color: 'rgba(26,16,8,0.4)' }}>{t('lec_wa_chargement')}</div>
      ) : filtered.length === 0 ? (
        <div className="font-fell" style={{ fontStyle: 'italic', fontSize: 13, color: 'rgba(26,16,8,0.4)', textAlign: 'center', padding: '24px 0' }}>
          {t('lec_wa_aucune_commande')}
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'Special Elite, monospace', fontSize: 11 }}>
            <thead>
              <tr style={{ background: 'var(--papier-fonce)', borderBottom: '2px solid hsl(var(--border))' }}>
                {['lec_wa_col_date', 'lec_wa_col_livre', 'lec_wa_col_lecteur', 'lec_wa_col_zone', 'lec_wa_col_mode', 'lec_wa_col_montant', 'lec_wa_col_statut'].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '8px 10px', fontSize: 9, letterSpacing: 1.5, textTransform: 'uppercase', color: 'rgba(26,16,8,0.5)' }}>{t(h)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((c, i) => {
                const color = STATUT_COLORS[c.statut] || 'rgba(26,16,8,0.4)';
                const date = c.created_date ? new Date(c.created_date).toLocaleDateString(locale, { day: '2-digit', month: 'short' }) : '—';
                return (
                  <tr key={c.id} style={{ background: i % 2 === 0 ? 'var(--papier)' : 'transparent', borderBottom: '1px solid hsl(var(--border))' }}>
                    <td style={{ padding: '8px 10px', color: 'rgba(26,16,8,0.5)', fontSize: 10, whiteSpace: 'nowrap' }}>{date}</td>
                    <td style={{ padding: '8px 10px', fontFamily: 'Playfair Display, serif', fontSize: 12, maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.livre_titre || '—'}</td>
                    <td style={{ padding: '8px 10px', fontSize: 10, color: 'rgba(26,16,8,0.6)', maxWidth: 100, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.lecteur_email?.split('@')[0] || '—'}</td>
                    <td style={{ padding: '8px 10px', fontSize: 10, color: 'rgba(26,16,8,0.55)' }}>{c.zone_nom || '—'}</td>
                    <td style={{ padding: '8px 10px', fontSize: 10, color: 'rgba(26,16,8,0.55)' }}>{c.mode_livraison || '—'}</td>
                    <td style={{ padding: '8px 10px', fontWeight: 700, color: '#2d6a2d', whiteSpace: 'nowrap' }}>{c.montant_paye ? c.montant_paye.toFixed(2) + ' €' : '—'}</td>
                    <td style={{ padding: '8px 10px' }}>
                      <span style={{
                        padding: '2px 6px', fontSize: 8, letterSpacing: 1.5, textTransform: 'uppercase',
                        border: `1px solid ${color}`, color, display: 'inline-block',
                      }}>
                        {STATUT_LABELS[c.statut] ? t(STATUT_LABELS[c.statut]) : c.statut}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
