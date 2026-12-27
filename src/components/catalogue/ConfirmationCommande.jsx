import React from 'react';
import { motion } from 'framer-motion';
import CouponButton from '@/components/shared/CouponButton';
import { formatEuro } from '@/lib/bookPricing';
import { useLang } from '@/lib/LangContext';

const STEPS = [
  'cat_confirm_step_order',
  'cat_confirm_step_paid',
  'cat_confirm_step_transit',
  'cat_confirm_step_relay',
  'cat_confirm_step_done',
];

export default function ConfirmationCommande({ commandes = [], total = 0, suiviMode = 'application', onClose, onTrack }) {
  const { t, locale } = useLang();
  const references = commandes.map((commande) => commande.facture_reference).filter(Boolean);
  const entries = commandes.map((commande) => ({
    id: commande.id,
    titre: commande.livre_titre || t('cat_book_default'),
    destination: [commande.zone_nom, commande.point_relais_nom].filter(Boolean).join(' · '),
    mode: commande.mode_livraison === 'collectif' ? t('cat_transit_collectif_word') : t('cat_transit_express_word'),
  }));

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(26,16,8,0.6)', zIndex: 210, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={t('cat_confirm_title')}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        style={{
          background: 'var(--creme)',
          width: '100%',
          maxWidth: 560,
          maxHeight: '92vh',
          overflowY: 'auto',
          padding: 24,
          paddingBottom: 'calc(80px + env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <div
            aria-hidden="true"
            style={{
              width: 58, height: 58, margin: '0 auto 12px', borderRadius: '50%',
              border: '3px solid var(--statut-valide)', color: 'var(--statut-valide)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 26, fontWeight: 700, background: 'rgba(45,106,45,0.08)',
            }}
          >
            ✓
          </div>
          <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 3, textTransform: 'uppercase', color: 'var(--bordeaux)', marginBottom: 4 }}>
            {t('cat_confirm_eyebrow')}
          </div>
          <h2 style={{ margin: 0, fontFamily: 'Playfair Display, serif', fontSize: 28, fontWeight: 700, color: 'var(--bordeaux-dark)', lineHeight: 1.1 }}>
            {t('cat_confirm_title')}
          </h2>
          <p style={{ margin: '8px 0 0', fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 14, color: 'var(--encre-douce)' }}>
            {t('cat_confirm_subtitle')}
          </p>
          {references.length > 0 && (
            <div style={{ marginTop: 10, fontFamily: 'Special Elite, monospace', fontSize: 10, letterSpacing: 1, color: 'var(--encre-douce)' }}>
              {references.length === 1
                ? t('cat_confirm_ref', { ref: references[0] })
                : references.join(' · ')}
            </div>
          )}
        </div>

        {entries.length > 0 && (
          <section style={{ marginBottom: 16 }}>
            <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--encre-douce)', marginBottom: 8 }}>
              {t('cat_confirm_books')}
            </div>
            {entries.map((entry) => (
              <div
                key={entry.id || entry.titre}
                style={{
                  background: 'var(--papier)', border: '1px solid rgba(26,16,8,0.2)',
                  padding: '10px 12px', marginBottom: 8,
                }}
              >
                <div style={{ fontFamily: 'Playfair Display, serif', fontWeight: 700, fontSize: 14, color: 'var(--encre)' }}>{entry.titre}</div>
                <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 11, color: 'var(--encre-douce)', marginTop: 3 }}>
                  {[entry.destination, entry.mode].filter(Boolean).join(' · ')}
                </div>
              </div>
            ))}
          </section>
        )}

        {total > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--encre)', color: 'var(--creme)', padding: '12px 16px', marginBottom: 16 }}>
            <span style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', opacity: 0.65 }}>{t('cat_total_due')}</span>
            <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 24, fontWeight: 700, color: '#f0c040' }}>{formatEuro(total, locale)}</span>
          </div>
        )}

        <section style={{ marginBottom: 18 }}>
          <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--encre-douce)', marginBottom: 10 }}>
            {t('cat_confirm_next')}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }} aria-hidden="true">
            {STEPS.map((key, index) => (
              <React.Fragment key={key}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                  <span style={{
                    width: index === 0 ? 11 : 8, height: index === 0 ? 11 : 8, borderRadius: '50%',
                    background: index === 0 ? 'var(--bordeaux)' : 'rgba(26,16,8,0.14)',
                  }} />
                  <span style={{
                    fontFamily: 'Special Elite, monospace', fontSize: 7, marginTop: 4, whiteSpace: 'nowrap',
                    color: index === 0 ? 'var(--bordeaux)' : 'rgba(26,16,8,0.35)', textTransform: 'uppercase',
                  }}>
                    {t(key)}
                  </span>
                </div>
                {index < STEPS.length - 1 && (
                  <span style={{ flex: 1, height: 2, minWidth: 8, background: 'rgba(26,16,8,0.1)', marginBottom: 16 }} />
                )}
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: 'rgba(110,30,46,0.05)', borderLeft: '3px solid var(--bordeaux)', padding: '10px 12px', fontFamily: 'Cormorant Garamond, serif', fontSize: 14, lineHeight: 1.5, color: 'var(--encre)' }}>
            <div>{t('cat_confirm_follow')}</div>
            <div style={{ marginTop: 6, fontStyle: 'italic', color: 'var(--encre-douce)' }}>
              {suiviMode === 'email' ? t('cat_confirm_tracking_email') : t('cat_confirm_tracking_app')}
            </div>
          </div>
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <CouponButton onClick={onTrack} className="w-full py-4 text-center">
            {t('cat_confirm_track_btn')}
          </CouponButton>
          <CouponButton secondary onClick={onClose} className="w-full py-3 text-center">
            {t('cat_confirm_continue_btn')}
          </CouponButton>
        </div>
      </motion.div>
    </div>
  );
}
