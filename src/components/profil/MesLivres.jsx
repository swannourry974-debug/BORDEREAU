import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import NotationVoyageur from './NotationVoyageur';
import { useLang } from '@/lib/LangContext';

const STATUT_META = {
  en_attente_paiement: { key: 'statut_en_attente_paiement', color: '#8B6914', bg: 'rgba(139,105,20,0.1)', emoji: '⏳', dot: '#8B6914' },
  payee:               { key: 'statut_payee',               color: '#1a3a5c', bg: 'rgba(26,58,92,0.08)',   emoji: '✅', dot: '#1a3a5c' },
  en_preparation:      { key: 'statut_en_preparation',      color: '#2a5ca8', bg: 'rgba(42,92,168,0.08)',  emoji: '✈️', dot: '#2a5ca8' },
  en_transit:          { key: 'statut_en_transit',           color: '#2a5ca8', bg: 'rgba(42,92,168,0.1)',  emoji: '✈️', dot: '#2a5ca8' },
  au_relais:           { key: 'statut_au_relais',            color: '#8B6914', bg: 'rgba(139,105,20,0.14)', emoji: '📦', dot: '#c47f00' },
  livree:              { key: 'statut_livree',               color: '#2d6a2d', bg: 'rgba(45,106,45,0.1)',  emoji: '🎉', dot: '#2d6a2d' },
  litige:              { key: 'statut_litige',               color: '#b41414', bg: 'rgba(180,20,20,0.08)', emoji: '⚠️', dot: '#b41414' },
};

const TIMELINE = ['en_attente_paiement', 'payee', 'en_transit', 'au_relais', 'livree'];

function StatutPill({ statut }) {
  const { t } = useLang();
  const cfg = STATUT_META[statut] || STATUT_META.en_attente_paiement;
  return (
    <div style={{
      display: 'inline-flex', alignItems: 'center', gap: 7,
      background: cfg.bg, color: cfg.color,
      border: `1.5px solid ${cfg.color}`,
      padding: '5px 12px',
      fontFamily: 'Special Elite, monospace', fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase',
    }}>
      <span style={{ fontSize: 13 }}>{cfg.emoji}</span>
      {t(cfg.key)}
    </div>
  );
}

function TimelineDots({ statut }) {
  const { t } = useLang();
  // « en_preparation » (livre pris en charge) s'affiche sur l'étape Paiement.
  const idx = statut === 'en_preparation' ? TIMELINE.indexOf('payee') : TIMELINE.indexOf(statut);
  if (idx === -1) return null;
  const TIMELINE_LABELS = [
    t('timeline_commande'), t('timeline_paye'), t('timeline_transit'), t('timeline_relais'), t('timeline_recu'),
  ];
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 0, marginTop: 12 }}>
      {TIMELINE.map((s, i) => {
        const done = i < idx;
        const active = i === idx;
        const cfg = STATUT_META[s];
        return (
          <React.Fragment key={s}>
            <div style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 0,
            }}>
              <div style={{
                width: active ? 12 : 8, height: active ? 12 : 8,
                borderRadius: '50%',
                background: done ? 'var(--bordeaux)' : active ? cfg.dot : 'rgba(26,16,8,0.12)',
                border: active ? `2px solid ${cfg.dot}` : 'none',
                boxShadow: active ? `0 0 0 3px ${cfg.dot}22` : 'none',
                flexShrink: 0, transition: 'all 0.2s',
              }} />
              <div style={{
                fontFamily: 'Special Elite, monospace', fontSize: 7,
                color: done || active ? (active ? cfg.dot : 'var(--bordeaux)') : 'rgba(26,16,8,0.25)',
                marginTop: 4, whiteSpace: 'nowrap',
                fontWeight: active ? 'bold' : 'normal',
              }}>
                {TIMELINE_LABELS[i]}
              </div>
            </div>
            {i < TIMELINE.length - 1 && (
              <div style={{
                flex: 1, height: 2, minWidth: 10,
                background: i < idx ? 'var(--bordeaux)' : 'rgba(26,16,8,0.1)',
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
  const cfg = STATUT_META[commande.statut] || STATUT_META.en_attente_paiement;

  return (
    <div style={{
      border: `2px solid ${cfg.color}`,
      marginBottom: 12, overflow: 'hidden',
      background: 'var(--papier)',
      boxShadow: `3px 3px 0 ${cfg.color}22`,
    }}>
      {/* Bande de couleur statut */}
      <div style={{ background: cfg.color, padding: '5px 14px', display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 14 }}>{cfg.emoji}</span>
        <span style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--creme)' }}>
          {t(cfg.key)}
        </span>
        {(commande.statut === 'en_transit' || commande.statut === 'en_preparation') && (
          <span style={{ marginLeft: 'auto', fontFamily: 'Special Elite, monospace', fontSize: 8, color: 'rgba(253,252,240,0.7)', letterSpacing: 1 }}>
            {t('livre_en_route')}
          </span>
        )}
        {commande.statut === 'au_relais' && (
          <span style={{ marginLeft: 'auto', fontFamily: 'Special Elite, monospace', fontSize: 8, color: 'rgba(253,252,240,0.85)', letterSpacing: 1, fontWeight: 'bold' }}>
            {t('livre_retirer')}
          </span>
        )}
      </div>

      <div
        onClick={() => setExpanded(v => !v)}
        style={{ padding: '14px 16px', cursor: 'pointer' }}
      >
        {/* Titre + prix */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 6 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{
              fontFamily: 'Playfair Display, serif', fontWeight: 700, fontSize: 16, color: 'var(--encre)',
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: 2,
            }}>
              {commande.livre_titre || '—'}
            </div>
            {commande.livre_auteur && (
              <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 12, color: 'rgba(26,16,8,0.5)' }}>
                {commande.livre_auteur}
              </div>
            )}
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            {commande.montant_paye > 0 && (
              <div style={{ fontFamily: 'Playfair Display, serif', fontSize: 15, fontWeight: 700, color: 'var(--bordeaux)' }}>
                {commande.montant_paye.toFixed(2)} €
              </div>
            )}
            <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 8, color: 'rgba(26,16,8,0.3)', marginTop: 2 }}>
              {expanded ? t('livre_fermer') : t('livre_details')}
            </div>
          </div>
        </div>

        {/* Infos rapides */}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {commande.zone_nom && (
            <span style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, color: 'rgba(26,16,8,0.45)', letterSpacing: 1 }}>
              📍 {commande.zone_nom}
            </span>
          )}
          {commande.livre_type && (
            <span style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, color: 'rgba(26,16,8,0.45)', letterSpacing: 1 }}>
              {commande.livre_type}
            </span>
          )}
          {commande.mode_livraison && (
            <span style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, color: 'rgba(26,16,8,0.45)', letterSpacing: 1 }}>
              {commande.mode_livraison === 'express' ? t('lec_ml_express') : t('lec_ml_collectif')}
            </span>
          )}
        </div>

        {/* Timeline */}
        <TimelineDots statut={commande.statut} />
      </div>

      {/* Détails expandables */}
      {expanded && (
        <div style={{
          borderTop: '1px dashed rgba(26,16,8,0.15)',
          padding: '12px 16px', background: 'rgba(26,16,8,0.02)',
        }}>
          {[
            [t('livre_date_commande'), commande.created_date ? new Date(commande.created_date).toLocaleDateString(locale) : null],
            [t('livre_arrivee_relais'), commande.date_arrivee_relais ? new Date(commande.date_arrivee_relais).toLocaleDateString(locale) : null],
            [t('livre_retirer_avant'), commande.date_limite_collecte ? new Date(commande.date_limite_collecte).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' }) : null],
          ].filter(([, v]) => v).map(([label, val]) => (
            <div key={label} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 1, color: 'rgba(26,16,8,0.4)', textTransform: 'uppercase' }}>{label}</span>
              <span style={{ fontFamily: 'IM Fell English, serif', fontSize: 12, color: 'var(--encre)' }}>{val}</span>
            </div>
          ))}

          {/* Code de retrait si au relais */}
          {commande.statut === 'au_relais' && commande.code_secret && (
            <div style={{
              marginTop: 10, padding: '12px 14px', background: `${cfg.color}0d`,
              border: `2px dashed ${cfg.color}`, textAlign: 'center',
            }}>
              <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 8, letterSpacing: 2, color: cfg.color, marginBottom: 6, textTransform: 'uppercase' }}>
                {t('livre_code_retrait')}
              </div>
              <div style={{ fontFamily: 'Playfair Display, serif', fontSize: 32, fontWeight: 700, color: cfg.color, letterSpacing: 8 }}>
                {commande.code_secret}
              </div>
              <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 11, color: 'rgba(26,16,8,0.45)', marginTop: 4 }}>
                {t('livre_code_desc')}
              </div>
            </div>
          )}

          {/* Pénalité */}
          {commande.penalite_retard > 0 && (
            <div style={{
              marginTop: 10, padding: '8px 12px', background: 'rgba(180,20,20,0.05)',
              border: '1px solid rgba(180,20,20,0.3)',
              fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 1,
              color: '#b41414', textTransform: 'uppercase',
            }}>
              {t('livre_penalite', { n: commande.penalite_retard.toFixed(2) })}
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

export default function MesLivres({ userEmail }) {
  const { t } = useLang();
  const [commandes, setCommandes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userEmail) return;
    base44.entities.Commande.filter({ lecteur_email: userEmail }, '-created_date', 100)
      .then(data => { setCommandes(data || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, [userEmail]);

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 24, fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 13, color: 'rgba(26,16,8,0.4)' }}>
        {t('livre_chargement')}
      </div>
    );
  }

  const enCours = commandes.filter(c => c.statut !== 'livree' && c.statut !== 'litige');
  const recus   = commandes.filter(c => c.statut === 'livree');
  const litiges = commandes.filter(c => c.statut === 'litige');

  if (commandes.length === 0) {
    return (
      <div style={{
        textAlign: 'center', padding: '28px 20px',
        background: 'var(--papier)', border: '1.5px dashed rgba(26,16,8,0.18)',
      }}>
        <div style={{ fontSize: 34, marginBottom: 10 }}>📚</div>
        <div style={{ fontFamily: 'Playfair Display, serif', fontSize: 14, fontWeight: 700, marginBottom: 6 }}>{t('livre_aucune')}</div>
        <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 12, color: 'rgba(26,16,8,0.45)' }}>
          {t('livre_aucune_desc')}
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Stats */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {[
          { val: enCours.length, label: t('livre_en_cours_stat'), color: '#2a5ca8' },
          { val: recus.length,   label: t('livre_recus_stat'),   color: '#2d6a2d' },
          { val: commandes.length, label: t('livre_total'),      color: 'var(--bordeaux)' },
        ].map(({ val, label, color }) => (
          <div key={label} style={{
            flex: 1, textAlign: 'center', padding: '12px 6px',
            background: 'var(--papier)', border: '1px dashed rgba(26,16,8,0.2)',
          }}>
            <div style={{ fontFamily: 'Playfair Display, serif', fontSize: 24, fontWeight: 700, color }}>{val}</div>
            <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 8, letterSpacing: 1.5, textTransform: 'uppercase', color: 'rgba(26,16,8,0.4)', marginTop: 3 }}>{label}</div>
          </div>
        ))}
      </div>

      {/* En cours d'acheminement */}
      {enCours.length > 0 && (
        <>
          <div style={{
            fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 3,
            textTransform: 'uppercase', color: '#2a5ca8',
            display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12,
          }}>
            {t('livre_en_cours')}
            <span style={{ flex: 1, height: 1, background: 'rgba(42,92,168,0.2)' }} />
          </div>
          {enCours.map(c => <CommandeCard key={c.id} commande={c} />)}
        </>
      )}

      {/* Litiges */}
      {litiges.length > 0 && (
        <>
          <div style={{
            fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 3,
            textTransform: 'uppercase', color: '#b41414',
            display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, marginTop: enCours.length > 0 ? 20 : 0,
          }}>
            {t('livre_litiges')}
            <span style={{ flex: 1, height: 1, background: 'rgba(180,20,20,0.2)' }} />
          </div>
          {litiges.map(c => <CommandeCard key={c.id} commande={c} />)}
        </>
      )}

      {/* Reçus */}
      {recus.length > 0 && (
        <>
          <div style={{
            fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 3,
            textTransform: 'uppercase', color: '#2d6a2d',
            display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12,
            marginTop: (enCours.length > 0 || litiges.length > 0) ? 20 : 0,
          }}>
            {t('livre_recus')}
            <span style={{ flex: 1, height: 1, background: 'rgba(45,106,45,0.2)' }} />
          </div>
          {recus.map(c => <CommandeCard key={c.id} commande={c} />)}
        </>
      )}
    </div>
  );
}