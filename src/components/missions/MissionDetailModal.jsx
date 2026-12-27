import React from 'react';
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

export default function MissionDetailModal({ mission, relay = null, onClose, onAccept, onValidate, onRemove, onRecap, onDepart, departBusy = false, busy = false }) {
  const { t, locale } = useLang();
  if (!mission) return null;

  const statut = mission.statut || (mission.engaged ? 'acceptee' : 'disponible');
  const isReserved = ['acceptee', 'engagee', 'en_transit', 'deposee_relais', 'livree', 'retiree'].includes(statut);
  const pendingValidation = statut === 'acceptee' && Boolean(mission.validation_soumise_at);
  const canRemove = statut === 'acceptee' && !pendingValidation;
  const canValidate = statut === 'acceptee' && !pendingValidation;
  const canRecap = ['engagee', 'en_transit', 'deposee_relais'].includes(statut);
  const canDepart = statut === 'engagee' && Boolean(onDepart);

  const relayName = relay?.nom || mission.point_relais_nom || mission.ville || t('cat_relay_point');
  const adresse = [relay?.adresse, relay?.ville || mission.ville, relay?.pays_nom].filter(Boolean).join(', ');
  const mapsUrl = adresse ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adresse)}` : '';
  const deadline = formatDate(mission.date_limite, locale);
  const reservationEnd = formatDate(mission.reservation_expire_at, locale);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('voy_detail_titre')}
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(26,16,8,0.72)', zIndex: 1050,
        display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: 16,
      }}
    >
      <div style={{
        background: 'var(--creme)', width: '100%', maxWidth: 540, maxHeight: '90vh', overflowY: 'auto',
        borderRadius: 18, borderTop: '3px solid var(--bordeaux)', padding: 22,
        paddingBottom: 'calc(22px + env(safe-area-inset-bottom, 0px))',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
          <div>
            <div style={{ fontFamily: FONT_UI, fontSize: 9, fontWeight: 800, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--bordeaux)' }}>
              {t('voy_detail_titre')}
            </div>
            <h2 style={{ margin: '4px 0 0', fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 700, color: 'var(--bordeaux-dark)', lineHeight: 1.15 }}>
              {mission.livre || t('mission_livre_defaut')}
            </h2>
            <div style={{ fontFamily: FONT_BODY, fontSize: 15, color: 'var(--encre-douce)', fontStyle: 'italic' }}>
              {[mission.auteur, mission.type, mission.poids].filter(Boolean).join(' · ')}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('voy_detail_fermer')}
            style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: 'var(--bordeaux)', padding: 4 }}
          >
            ✕
          </button>
        </div>

        <div style={{ display: 'grid', gap: 8, marginBottom: 16 }}>
          <Row label={t('cat_destination')} value={mission.ville || mission.ville_destination || t('mission_destination_defaut')} />
          {deadline && <Row label={t('voy_detail_date_limite')} value={deadline} />}
          {isReserved && reservationEnd && statut === 'acceptee' && !pendingValidation && (
            <Row label={t('voy_val_reservation_label')} value={t('voy_val_reservation_note', { date: reservationEnd })} />
          )}
          <Row
            label={t('voy_detail_commission')}
            value={mission.commission !== undefined && mission.commission !== null
              ? `${Number(mission.commission).toFixed(2)} €`
              : t('mission_commission_confirmer')}
          />
          {mission.rang && <Row label={t('voy_detail_position')} value={`${mission.rang} / 10`} />}
          {mission.isbn_verifie && <Row label="ISBN" value={mission.isbn_verifie} mono />}
        </div>

        <section style={{ background: 'var(--bordero-surface-strong)', border: '1px solid var(--bordero-line)', borderRadius: 12, padding: 14, marginBottom: 16 }}>
          <div style={{ fontFamily: FONT_UI, fontSize: 9, fontWeight: 800, letterSpacing: 1.8, textTransform: 'uppercase', color: 'var(--bordeaux)', marginBottom: 8 }}>
            📍 {t('voy_detail_localisation')}
          </div>
          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 16, fontWeight: 700, color: 'var(--encre)' }}>{relayName}</div>
          {adresse ? (
            <div style={{ fontFamily: FONT_BODY, fontSize: 14, color: 'var(--encre-douce)', marginTop: 2 }}>{adresse}</div>
          ) : (
            <div style={{ fontFamily: FONT_BODY, fontSize: 13, fontStyle: 'italic', color: 'var(--encre-douce)', marginTop: 2 }}>
              {t('voy_detail_aucun_relais')}
            </div>
          )}
          {relay?.horaires && (
            <div style={{ fontFamily: FONT_UI, fontSize: 11, color: 'var(--encre-douce)', marginTop: 6 }}>
              {t('voy_detail_horaires')} : {relay.horaires}
            </div>
          )}
          {mapsUrl && (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noreferrer"
              style={{
                display: 'inline-block', marginTop: 10, fontFamily: FONT_UI, fontSize: 10, fontWeight: 700,
                letterSpacing: 1.2, textTransform: 'uppercase', color: 'var(--bordeaux)', textDecoration: 'underline',
              }}
            >
              {t('voy_detail_itineraire')} →
            </a>
          )}
        </section>

        {pendingValidation && (
          <div className="bordero-note" data-tone="attente" style={{ marginBottom: 12 }}>
            {t('voy_val_en_cours_note')}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {!isReserved && onAccept && (
            <button type="button" onClick={() => onAccept(mission)} disabled={busy} className="bordero-action-primary" style={{ width: '100%', minHeight: 46, padding: '12px 16px', fontSize: 11 }}>
              {t('voy_detail_accepter')}
            </button>
          )}
          {canValidate && onValidate && (
            <button type="button" onClick={() => onValidate(mission)} className="bordero-action-primary" style={{ width: '100%', minHeight: 46, padding: '12px 16px', fontSize: 11 }}>
              {t('voy_detail_valider')}
            </button>
          )}
          {canDepart && (
            <button type="button" onClick={() => onDepart(mission)} disabled={departBusy || busy} className="bordero-action-primary" style={{ width: '100%', minHeight: 46, padding: '12px 16px', fontSize: 11, opacity: departBusy || busy ? 0.6 : 1 }}>
              🚚 {t('voy_depart_btn')}
            </button>
          )}
          {canRecap && onRecap && (
            <button type="button" onClick={() => onRecap(mission)} className={canDepart ? 'bordero-action-secondary' : 'bordero-action-primary'} style={{ width: '100%', minHeight: 46, padding: '12px 16px', fontSize: 11 }}>
              {t('voy_recap_ouvrir')}
            </button>
          )}
          {canRemove && onRemove && (
            <button type="button" onClick={() => onRemove(mission)} className="bordero-action-secondary" style={{ width: '100%', minHeight: 44, padding: '11px 16px', fontSize: 11 }}>
              {t('voy_detail_retirer')}
            </button>
          )}
          <button type="button" onClick={onClose} className="bordero-action-secondary" style={{ width: '100%', minHeight: 44, padding: '11px 16px', fontSize: 11 }}>
            {t('voy_detail_fermer')}
          </button>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, mono = false }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, borderBottom: '1px dashed rgba(26,16,8,0.12)', paddingBottom: 6 }}>
      <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', color: 'var(--encre-douce)' }}>{label}</span>
      <span style={{ fontFamily: mono ? "'Inter', monospace" : "'Cormorant Garamond', serif", fontSize: mono ? 12 : 14, fontWeight: 600, color: 'var(--encre)', textAlign: 'right' }}>{value}</span>
    </div>
  );
}
