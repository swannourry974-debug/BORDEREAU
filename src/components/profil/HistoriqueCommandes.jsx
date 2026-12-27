import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import NotationVoyageur from './NotationVoyageur';
import { useLang } from '@/lib/LangContext';

const STATUT_CONFIG = {
  en_attente_paiement: { labelKey: 'lec_hc_statut_attente', color: '#8B6914', bg: 'rgba(139,105,20,0.08)', emoji: '⏳' },
  payee:               { labelKey: 'lec_hc_statut_paye',    color: '#1a3a5c', bg: 'rgba(26,58,92,0.08)',   emoji: '✅' },
  en_preparation:      { labelKey: 'statut_en_preparation', color: '#2a5ca8', bg: 'rgba(42,92,168,0.08)',  emoji: '✈️' },
  en_transit:          { labelKey: 'lec_hc_statut_transit', color: '#1a3a5c', bg: 'rgba(26,58,92,0.1)',    emoji: '✈️' },
  au_relais:           { labelKey: 'lec_hc_statut_relais',  color: '#8B6914', bg: 'rgba(139,105,20,0.12)', emoji: '📦' },
  livree:              { labelKey: 'lec_hc_statut_livre',   color: '#2d6a2d', bg: 'rgba(45,106,45,0.1)',   emoji: '🎉' },
  litige:              { labelKey: 'lec_hc_statut_litige',  color: '#b41414', bg: 'rgba(180,20,20,0.08)',  emoji: '⚠️' },
};

const TIMELINE_STEPS = [
  { key: 'en_attente_paiement', labelKey: 'lec_hc_tl_commande' },
  { key: 'payee',               labelKey: 'lec_hc_tl_paye' },
  { key: 'en_transit',          labelKey: 'lec_hc_tl_transit' },
  { key: 'au_relais',           labelKey: 'lec_hc_tl_relais' },
  { key: 'livree',              labelKey: 'lec_hc_tl_livre' },
];

function StatutBadge({ statut }) {
  const { t } = useLang();
  const cfg = STATUT_CONFIG[statut] || STATUT_CONFIG.en_attente_paiement;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      background: cfg.bg, color: cfg.color,
      border: `1px solid ${cfg.color}`,
      padding: '3px 10px', fontSize: 9,
      fontFamily: 'Special Elite, monospace', letterSpacing: 1.5,
      textTransform: 'uppercase',
    }}>
      {cfg.emoji} {t(cfg.labelKey)}
    </span>
  );
}

function TimelineBar({ statut }) {
  const { t } = useLang();
  // « en_preparation » (livre pris en charge) s'affiche sur l'étape Payé.
  const currentIdx = statut === 'en_preparation' ? TIMELINE_STEPS.findIndex(s => s.key === 'payee') : TIMELINE_STEPS.findIndex(s => s.key === statut);
  if (statut === 'litige') return null;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 0, marginTop: 10, marginBottom: 4 }}>
      {TIMELINE_STEPS.map((step, i) => {
        const done = i <= currentIdx;
        const active = i === currentIdx;
        return (
          <React.Fragment key={step.key}>
            <div style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 0,
            }}>
              <div style={{
                width: active ? 10 : 7, height: active ? 10 : 7,
                borderRadius: '50%',
                background: done ? 'var(--bordeaux)' : 'rgba(26,16,8,0.15)',
                border: active ? '2px solid var(--bordeaux)' : 'none',
                boxShadow: active ? '0 0 0 3px rgba(128,0,32,0.15)' : 'none',
                transition: 'all 0.2s',
                flexShrink: 0,
              }} />
              <div style={{
                fontFamily: 'Special Elite, monospace', fontSize: 7,
                letterSpacing: 0.5, color: done ? 'var(--bordeaux)' : 'rgba(26,16,8,0.3)',
                marginTop: 4, whiteSpace: 'nowrap',
                fontWeight: active ? 'bold' : 'normal',
              }}>
                {t(step.labelKey)}
              </div>
            </div>
            {i < TIMELINE_STEPS.length - 1 && (
              <div style={{
                flex: 1, height: 1.5, minWidth: 8,
                background: i < currentIdx ? 'var(--bordeaux)' : 'rgba(26,16,8,0.12)',
                marginBottom: 18,
              }} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

function CommandeCard({ commande }) {
  const { t, locale } = useLang();
  const [expanded, setExpanded] = useState(false);
  const cfg = STATUT_CONFIG[commande.statut] || STATUT_CONFIG.en_attente_paiement;

  return (
    <div style={{
      background: 'var(--papier)', border: '1.5px solid rgba(26,16,8,0.18)',
      marginBottom: 10, boxShadow: '2px 2px 0 rgba(26,16,8,0.07)',
      overflow: 'hidden',
    }}>
      {/* Barre de statut colorée */}
      <div style={{ height: 3, background: cfg.color, opacity: 0.7 }} />

      <div
        onClick={() => setExpanded(v => !v)}
        style={{ padding: '14px 16px', cursor: 'pointer' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{
              fontFamily: 'Playfair Display, serif', fontWeight: 700, fontSize: 15,
              color: 'var(--encre)', marginBottom: 3,
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}>
              {commande.livre_titre || '—'}
            </div>
            {commande.livre_auteur && (
              <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 12, color: 'rgba(26,16,8,0.55)', marginBottom: 6 }}>
                {commande.livre_auteur}
              </div>
            )}
            <StatutBadge statut={commande.statut} />
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            {commande.montant_paye && (
              <div style={{ fontFamily: 'Playfair Display, serif', fontSize: 16, fontWeight: 700, color: 'var(--bordeaux)' }}>
                {commande.montant_paye.toFixed(2)} €
              </div>
            )}
            <div style={{
              fontFamily: 'Special Elite, monospace', fontSize: 8,
              color: 'rgba(26,16,8,0.35)', letterSpacing: 1,
              marginTop: 2, textAlign: 'right',
            }}>
              {expanded ? t('lec_hc_fermer') : t('lec_hc_details')}
            </div>
          </div>
        </div>

        {/* Timeline */}
        <TimelineBar statut={commande.statut} />
      </div>

      {expanded && (
        <div style={{
          borderTop: '1px dashed rgba(26,16,8,0.15)',
          padding: '12px 16px',
          background: 'rgba(26,16,8,0.02)',
        }}>
          {[
            [t('lec_hc_zone'), commande.zone_nom],
            [t('lec_hc_format'), commande.livre_type],
            [t('lec_hc_mode'), commande.mode_livraison === 'express' ? t('lec_hc_express') : t('lec_hc_collectif')],
            [t('lec_hc_date_commande'), commande.created_date ? new Date(commande.created_date).toLocaleDateString(locale) : null],
            [t('lec_hc_arrivee_relais'), commande.date_arrivee_relais ? new Date(commande.date_arrivee_relais).toLocaleDateString(locale) : null],
            [t('lec_hc_date_limite'), commande.date_limite_collecte ? new Date(commande.date_limite_collecte).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' }) : null],
          ].filter(([, val]) => val).map(([label, val]) => (
            <div key={label} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 7 }}>
              <span style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 1, color: 'rgba(26,16,8,0.45)', textTransform: 'uppercase' }}>{label}</span>
              <span style={{ fontFamily: 'IM Fell English, serif', fontSize: 12, color: 'var(--encre)' }}>{val}</span>
            </div>
          ))}

          {commande.statut === 'au_relais' && commande.code_secret && (
            <div style={{
              marginTop: 10, padding: '10px 14px', background: 'rgba(128,0,32,0.06)',
              border: '1.5px dashed var(--bordeaux)', textAlign: 'center',
            }}>
              <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 8, letterSpacing: 2, color: 'var(--bordeaux)', marginBottom: 6, textTransform: 'uppercase' }}>
                {t('lec_hc_code_retrait')}
              </div>
              <div style={{ fontFamily: 'Playfair Display, serif', fontSize: 28, fontWeight: 700, color: 'var(--bordeaux)', letterSpacing: 6 }}>
                {commande.code_secret}
              </div>
              <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 11, color: 'rgba(26,16,8,0.5)', marginTop: 4 }}>
                {t('lec_hc_code_desc')}
              </div>
            </div>
          )}

          {commande.penalite_retard > 0 && (
            <div style={{
              marginTop: 10, padding: '8px 12px', background: 'rgba(180,20,20,0.06)',
              border: '1px solid rgba(180,20,20,0.3)',
              fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 1,
              color: '#b41414', textTransform: 'uppercase',
            }}>
              {t('lec_hc_penalite', { n: commande.penalite_retard.toFixed(2) })}
            </div>
          )}

          {/* Notation voyageur */}
          {commande.statut === 'livree' && commande.voyageur_email && (
            <div style={{ marginTop: 14 }}>
              <NotationVoyageur commande={commande} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function HistoriqueCommandes({ userEmail }) {
  const { t } = useLang();
  const [commandes, setCommandes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtre, setFiltre] = useState('tous');

  useEffect(() => {
    if (!userEmail) return;
    base44.entities.Commande.filter({ lecteur_email: userEmail }, '-created_date', 100)
      .then(data => { setCommandes(data || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, [userEmail]);

  const filtres = [
    { key: 'tous', labelKey: 'lec_hc_tous' },
    { key: 'en_cours', labelKey: 'lec_hc_en_cours' },
    { key: 'livree', labelKey: 'lec_hc_recus' },
  ];

  const commandesFiltrees = commandes.filter(c => {
    if (filtre === 'tous') return true;
    if (filtre === 'livree') return c.statut === 'livree';
    if (filtre === 'en_cours') return c.statut !== 'livree';
    return true;
  });

  const enCours = commandes.filter(c => c.statut !== 'livree').length;
  const recus = commandes.filter(c => c.statut === 'livree').length;

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 20, fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 13, color: 'rgba(26,16,8,0.4)' }}>
        {t('lec_hc_chargement')}
      </div>
    );
  }

  return (
    <div>
      {/* Stats rapides */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {[
          { val: commandes.length, labelKey: 'lec_hc_total' },
          { val: enCours, labelKey: 'lec_hc_en_cours' },
          { val: recus, labelKey: 'lec_hc_recus' },
        ].map(({ val, labelKey }) => (
          <div key={labelKey} style={{
            flex: 1, textAlign: 'center', padding: '12px 8px',
            background: 'var(--papier)', border: '1px dashed rgba(26,16,8,0.2)',
          }}>
            <div style={{ fontFamily: 'Playfair Display, serif', fontSize: 22, fontWeight: 700, color: 'var(--bordeaux)' }}>{val}</div>
            <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 8, letterSpacing: 1.5, textTransform: 'uppercase', color: 'rgba(26,16,8,0.45)', marginTop: 2 }}>{t(labelKey)}</div>
          </div>
        ))}
      </div>

      {/* Filtres */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
        {filtres.map(f => (
          <button
            key={f.key}
            onClick={() => setFiltre(f.key)}
            style={{
              padding: '6px 14px', cursor: 'pointer',
              fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 1.5, textTransform: 'uppercase',
              background: filtre === f.key ? 'var(--bordeaux)' : 'transparent',
              color: filtre === f.key ? 'var(--creme)' : 'rgba(26,16,8,0.5)',
              border: filtre === f.key ? 'none' : '1px dashed rgba(26,16,8,0.25)',
              transition: 'all 0.15s',
            }}
          >
            {t(f.labelKey)}
          </button>
        ))}
      </div>

      {commandes.length === 0 ? (
        <div style={{
          textAlign: 'center', padding: '28px 20px',
          background: 'var(--papier)', border: '1.5px dashed rgba(26,16,8,0.18)',
        }}>
          <div style={{ fontSize: 32, marginBottom: 10 }}>📚</div>
          <div style={{ fontFamily: 'Playfair Display, serif', fontSize: 14, fontWeight: 700, marginBottom: 6 }}>{t('lec_hc_aucune')}</div>
          <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 12, color: 'rgba(26,16,8,0.45)' }}>
            {t('lec_hc_aucune_desc')}
          </div>
        </div>
      ) : (
        <>
          {commandesFiltrees.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 20, fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 13, color: 'rgba(26,16,8,0.4)' }}>
              {t('lec_hc_aucune_categorie')}
            </div>
          ) : (
            commandesFiltrees.map(c => <CommandeCard key={c.id} commande={c} />)
          )}
        </>
      )}
    </div>
  );
}
