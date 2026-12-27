import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useLang } from '@/lib/LangContext';

const FONT_DISPLAY = "'Playfair Display', serif";
const FONT_BODY = "'Cormorant Garamond', serif";
const FONT_UI = "'Inter', sans-serif";

function formatDate(value, locale) {
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function RecapitulatifDepot({ missions = [], relaisList = [], onClose, onDepart, departBusy = false }) {
  const { t, locale } = useLang();
  const [commandes, setCommandes] = useState({});
  const departables = missions.filter((mission) => mission.statut === 'engagee');

  useEffect(() => {
    let cancelled = false;
    const toLoad = missions.filter((mission) => mission.commande_id && !commandes[mission.commande_id]);
    if (!toLoad.length) return undefined;
    Promise.all(toLoad.map(async (mission) => {
      const commande = await base44.entities.Commande.get(mission.commande_id).catch(() => null);
      return [mission.commande_id, commande];
    })).then((entries) => {
      if (cancelled) return;
      setCommandes((prev) => ({ ...prev, ...Object.fromEntries(entries.filter(([, commande]) => commande)) }));
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [missions, commandes]);

  const groups = useMemo(() => {
    const map = new Map();
    missions.forEach((mission) => {
      const key = mission.point_relais_id || mission.point_relais_nom || mission.ville || 'relais';
      if (!map.has(key)) {
        const relay = relaisList.find((item) => item.id === mission.point_relais_id)
          || relaisList.find((item) => item.nom && item.nom === mission.point_relais_nom)
          || null;
        map.set(key, {
          key,
          relay,
          nom: relay?.nom || mission.point_relais_nom || mission.ville || t('cat_relay_point'),
          missions: [],
        });
      }
      map.get(key).missions.push(mission);
    });
    return Array.from(map.values());
  }, [missions, relaisList, t]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('voy_recap_titre')}
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(26,16,8,0.72)', zIndex: 1080,
        display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: 16,
      }}
    >
      <div style={{
        background: 'var(--creme)', width: '100%', maxWidth: 560, maxHeight: '92vh', overflowY: 'auto',
        borderRadius: 18, borderTop: '3px solid var(--bordeaux)', padding: 22,
        paddingBottom: 'calc(22px + env(safe-area-inset-bottom, 0px))',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 8 }}>
          <div>
            <div style={{ fontFamily: FONT_UI, fontSize: 9, fontWeight: 800, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--bordeaux)' }}>
              {t('voy_recap_eyebrow')}
            </div>
            <h2 style={{ margin: '4px 0 0', fontFamily: FONT_DISPLAY, fontSize: 24, fontWeight: 700, color: 'var(--bordeaux-dark)', lineHeight: 1.1 }}>
              {t('voy_recap_titre')}
            </h2>
            <div style={{ fontFamily: FONT_BODY, fontSize: 15, color: 'var(--encre-douce)' }}>
              {t('voy_recap_sous_titre', { n: missions.length })}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={t('voy_detail_fermer')} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: 'var(--bordeaux)', padding: 4 }}>✕</button>
        </div>

        <div className="bordero-note" data-tone="valide" style={{ margin: '10px 0 14px' }}>
          ✉️ {t('voy_recap_lecteur_prevenu')}
        </div>

        {missions.length === 0 ? (
          <div style={{ fontFamily: FONT_BODY, fontStyle: 'italic', textAlign: 'center', padding: '20px 0', color: 'var(--encre-douce)' }}>
            {t('voy_recap_aucun')}
          </div>
        ) : groups.map((group) => {
          const relay = group.relay;
          const adresse = [relay?.adresse, relay?.ville, relay?.pays_nom].filter(Boolean).join(', ');
          const mapsUrl = adresse ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adresse)}` : '';
          const deadlines = group.missions
            .map((mission) => mission.date_limite)
            .filter(Boolean)
            .map((value) => new Date(value))
            .filter((date) => Number.isFinite(date.getTime()));
          const deadline = deadlines.length ? new Date(Math.min(...deadlines.map((date) => date.getTime()))) : null;

          return (
            <section key={group.key} style={{ background: 'var(--bordero-surface-strong)', border: '1px solid var(--bordero-line)', borderRadius: 14, padding: 14, marginBottom: 12 }}>
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 18, fontWeight: 700, color: 'var(--bordeaux)' }}>{group.nom}</div>
              {adresse && <div style={{ fontFamily: FONT_BODY, fontSize: 14, color: 'var(--encre-douce)', marginTop: 2 }}>{adresse}</div>}
              {relay?.horaires && (
                <div style={{ fontFamily: FONT_UI, fontSize: 11, color: 'var(--encre-douce)', marginTop: 4 }}>{t('voy_detail_horaires')} : {relay.horaires}</div>
              )}
              {deadline && (
                <div style={{ fontFamily: FONT_UI, fontSize: 11, fontWeight: 700, color: 'var(--bordeaux)', marginTop: 6 }}>
                  {t('voy_recap_depot_avant', { date: formatDate(deadline, locale) })}
                </div>
              )}
              {mapsUrl && (
                <a href={mapsUrl} target="_blank" rel="noreferrer" style={{ display: 'inline-block', marginTop: 8, fontFamily: FONT_UI, fontSize: 10, fontWeight: 700, letterSpacing: 1.1, textTransform: 'uppercase', color: 'var(--bordeaux)', textDecoration: 'underline' }}>
                  {t('voy_detail_itineraire')} →
                </a>
              )}

              <div style={{ marginTop: 12, borderTop: '1px dashed rgba(26,16,8,0.15)', paddingTop: 10 }}>
                {group.missions.map((mission) => {
                  const commande = commandes[mission.commande_id];
                  const code = commande?.visuel_bordero_serie || commande?.qr_code_depot || '';
                  return (
                    <div key={mission.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '7px 0', borderBottom: '1px dashed rgba(26,16,8,0.1)' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontFamily: FONT_BODY, fontWeight: 700, fontSize: 16, color: 'var(--encre)', lineHeight: 1.2 }}>« {mission.livre || t('mission_livre_defaut')} »</div>
                        {mission.isbn_verifie && (
                          <div style={{ fontFamily: FONT_UI, fontSize: 10, color: 'var(--encre-douce)', marginTop: 2 }}>ISBN vérifié · {mission.isbn_verifie}</div>
                        )}
                        {code && (
                          <div style={{ fontFamily: FONT_UI, fontSize: 10, color: 'var(--bordeaux)', marginTop: 2 }}>{t('voy_recap_qr')} · {code}</div>
                        )}
                      </div>
                      {commande?.visuel_bordero_url && (
                        <img src={commande.visuel_bordero_url} alt="" style={{ width: 52, height: 52, objectFit: 'contain', border: '1px solid var(--bordero-line)', background: '#fff', flexShrink: 0 }} />
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}

        <section style={{ background: '#FBF0D8', border: '1px solid var(--bordero-line)', borderRadius: 12, padding: 14, marginBottom: 14 }}>
          <div style={{ fontFamily: FONT_UI, fontSize: 9, fontWeight: 800, letterSpacing: 1.8, textTransform: 'uppercase', color: 'var(--cta-orange-dark)', marginBottom: 8 }}>
            {t('voy_recap_checklist')}
          </div>
          {['voy_recap_check_livres', 'voy_recap_check_vol', 'voy_recap_check_sac', 'voy_recap_check_qr'].map((key) => (
            <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: FONT_BODY, fontSize: 15, color: 'var(--encre)', marginBottom: 4 }}>
              <span aria-hidden="true" style={{ width: 14, height: 14, border: '1.5px solid var(--bordeaux)', borderRadius: 3, display: 'inline-block', flexShrink: 0 }} />
              {t(key)}
            </div>
          ))}
        </section>

        {departables.length > 0 && onDepart && (
          <>
            <div className="bordero-note" data-tone="transit" style={{ marginBottom: 10, fontFamily: FONT_BODY, fontSize: 14 }}>
              🚚 {t('voy_recap_depart_note')}
            </div>
            <button
              type="button"
              onClick={() => onDepart(departables)}
              disabled={departBusy}
              className="bordero-action-primary"
              style={{ width: '100%', minHeight: 46, padding: '12px 16px', fontSize: 11, marginBottom: 8, opacity: departBusy ? 0.6 : 1 }}
            >
              {departBusy ? t('voy_depart_envoi') : `🚚 ${t('voy_recap_depart_btn')}`}
            </button>
          </>
        )}

        <button type="button" onClick={onClose} className={departables.length > 0 && onDepart ? 'bordero-action-secondary' : 'bordero-action-primary'} style={{ width: '100%', minHeight: 46, padding: '12px 16px', fontSize: 11 }}>
          {t('voy_recap_ok')}
        </button>
      </div>
    </div>
  );
}
