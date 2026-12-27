import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useCart } from '@/lib/CartContext';
import CouponButton from '@/components/shared/CouponButton';
import SuiviFacturationChoice from '@/components/catalogue/SuiviFacturationChoice';
import { base44 } from '@/api/base44Client';
import { formatEuro } from '@/lib/bookPricing';
import { toast } from 'sonner';
import { useLang } from '@/lib/LangContext';

const FORFAITS_STRIPE = { S: 'poche', M: 'broche', L: 'bd' };
const TRANSIT_STRIPE = { express: 'express', collecte: 'collecte' };

export default function PanierCheckout({ onClose, onConfirmed }) {
  const { t, locale } = useLang();
  const { items, removeItem, clearCart, total } = useCart();
  const [coupon, setCoupon] = useState('');
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponCampaign, setCouponCampaign] = useState(null);
  const [availablePromos, setAvailablePromos] = useState([]);
  const [promoOpen, setPromoOpen] = useState(false);
  const [suiviMode, setSuiviMode] = useState('application');
  const [loading, setLoading] = useState(false);
  const isTestPreview = window.self !== window.top;

  // Codes de parrainage fixes + codes Partenaria activés par stagnation Collecte.
  const CODES_VALIDES = { 'BIENVENUE': 2, 'AMI10': 1, 'BORDERO': 3 };

  useEffect(() => {
    const relayIds = [...new Set(items.filter(i => i.transit === 'collecte' && i.selectedRelay?.id).map(i => i.selectedRelay.id))];
    if (!relayIds.length) { setAvailablePromos([]); return; }
    base44.entities.CampagnePromoCollecte.filter({ statut: 'active' }, '-created_date', 100)
      .then(promos => {
        const now = Date.now();
        setAvailablePromos((promos || []).filter(p => relayIds.includes(p.point_relais_id) && (!p.valide_jusquau || new Date(p.valide_jusquau).getTime() >= now)));
      })
      .catch(() => setAvailablePromos([]));
  }, [items]);

  const applyCoupon = () => {
    const code = coupon.trim().toUpperCase();
    const campaign = availablePromos.find(p => p.code === code);
    if (campaign) {
      const discount = Number(campaign.montant_reduction || 0);
      setCouponDiscount(discount);
      setCouponCampaign(campaign);
      setCouponApplied(true);
      toast.success(t('cat_coupon_applied_partenaria', { code, discount }));
    } else if (CODES_VALIDES[code]) {
      setCouponDiscount(CODES_VALIDES[code]);
      setCouponCampaign(null);
      setCouponApplied(true);
      toast.success(t('cat_coupon_applied', { code, discount: CODES_VALIDES[code] }));
    } else {
      toast.error(t('cat_coupon_invalid'));
    }
  };

  const removeCoupon = () => {
    setCouponApplied(false);
    setCouponDiscount(0);
    setCouponCampaign(null);
    setCoupon('');
  };

  const totalFinal = Math.max(0, total - couponDiscount);

  const createCommandes = async () => {
    const user = await base44.auth.me().catch(() => null);
    const created = await base44.entities.Commande.bulkCreate(items.map((item) => {
      const itemSecret = String(Math.floor(100 + Math.random() * 900));
      const modeLivraison = item.transit === 'collecte' ? 'collectif' : 'express';
      return {
        lecteur_email: user?.email || '',
        livre_titre: item.book?.title || t('cat_book_default'),
        livre_auteur: item.book?.author || '',
        livre_type: FORFAITS_STRIPE[item.forfait] === 'broche' ? 'Broché' : FORFAITS_STRIPE[item.forfait] === 'bd' ? 'BD' : 'Poche',
        zone_id: item.selectedCity?.zone_id || 'international',
        zone_nom: item.selectedCity?.label || item.adresse || 'International',
        point_relais_id: item.selectedRelay?.id || '',
        point_relais_nom: item.selectedRelay?.name || '',
        mode_livraison: modeLivraison,
        collecte_batch_statut: modeLivraison === 'collectif' ? 'en_attente_40' : undefined,
        campagne_promo_id: couponCampaign?.id || '',
        code_promo_collecte: couponCampaign?.code || '',
        suivi_facturation_mode: suiviMode,
        suivi_active: true,
        facture_reference: `BORD-${new Date().getFullYear()}-${itemSecret}`,
        facture_emise_le: new Date().toISOString(),
      };
    }));
    await Promise.all((created || []).map(cmd => base44.functions.invoke('genererQrCommande', { commande_id: cmd.id }).catch(() => null)));
    return created || [];
  };

  const finishPurchase = async (created) => {
    await clearCart();
    const payload = { commandes: created, total: totalFinal, suiviMode };
    if (onConfirmed) onConfirmed(payload);
    else onClose?.();
  };

  const completeSimulatedPurchase = async () => {
    const created = await createCommandes();
    toast.success(t('cat_test_purchase_done'));
    await finishPurchase(created);
  };

  const handlePay = async () => {
    if (items.length === 0 || loading) return;
    setLoading(true);

    try {
      const validation = await base44.functions.invoke('validateCatalogCart', { items });
      if (validation.data?.ok === false) {
        const change = validation.data.changes?.[0];
        toast.error(t('cat_price_availability_check'), { description: change?.title ? `${change.title} : ${change.reason}` : t('cat_catalog_book_changed') });
        return;
      }

      if (isTestPreview) {
        await completeSimulatedPurchase();
        return;
      }

      const first = items[0];
      let res = null;
      try {
        res = await base44.functions.invoke('createCheckout', {
          book: first.book,
          transit: TRANSIT_STRIPE[first.transit] || 'express',
          adresse: first.adresse || '',
          zone_id: first.selectedCity?.zone_id || '',
          zone_nom: first.selectedCity?.label || first.adresse || '',
          mode_livraison: first.transit === 'collecte' ? 'collectif' : 'express',
          suivi_facturation_mode: suiviMode,
          point_relais_id: first.selectedRelay?.id || '',
          point_relais_nom: first.selectedRelay?.name || '',
          code_promo: couponApplied ? coupon.trim().toUpperCase() : '',
          forfait: first.forfait,
          prix_livre: first.prixLivre || 0,
          frais_livraison: first.prixLivraison ?? first.prixVal ?? 0,
          prix_livre_a_rembourser: first.prixLivreARembourser === true,
        });
      } catch (paymentError) {
        console.warn('Paiement indisponible, passage en simulation test:', paymentError);
      }

      if (res?.data?.url) {
        await createCommandes();
        toast.success(t('cat_order_confirmed_invoice'));
        await clearCart();
        window.location.href = res.data.url;
        return;
      }

      await completeSimulatedPurchase();
    } catch (error) {
      console.error('Erreur paiement / simulation achat:', error);
      toast.error(t('cat_purchase_error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(26,16,8,0.6)', zIndex: 200, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={t('cat_cart_title')}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        style={{ background: 'var(--creme)', width: '100%', maxWidth: 560, maxHeight: '92vh', overflowY: 'auto', padding: 24, paddingBottom: 'calc(80px + env(safe-area-inset-bottom, 0px))' }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <div>
            <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 3, textTransform: 'uppercase', color: 'rgba(26,16,8,0.5)', marginBottom: 2 }}>{t('cat_cart_title')}</div>
            <div style={{ fontFamily: 'Playfair Display, serif', fontSize: 20, fontWeight: 700 }}>
              {t(items.length !== 1 ? 'cat_cart_books_plural' : 'cat_cart_books', { n: items.length })}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={t('cat_close')} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: 'var(--bordeaux)' }}>✕</button>
        </div>

        {/* Liste des articles */}
        {items.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '32px 0', fontFamily: 'IM Fell English, serif', fontStyle: 'italic', color: 'rgba(26,16,8,0.4)', fontSize: 14 }}>
            {t('cat_cart_empty')}
          </div>
        ) : (
          <>
            {items.map((item) => (
              <div key={item.cartId} style={{
                background: 'var(--papier)', border: '1.5px solid rgba(26,16,8,0.2)',
                padding: '12px 14px', marginBottom: 10,
                display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10,
              }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontFamily: 'Playfair Display, serif', fontWeight: 700, fontSize: 14, color: 'var(--encre)' }}>{item.book.title}</div>
                  {item.book.author && (
                    <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 11, color: 'rgba(26,16,8,0.5)', marginTop: 2 }}>
                      {item.book.author}
                    </div>
                  )}
                  <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 11, color: 'var(--encre-douce)', marginTop: 6, lineHeight: 1.5 }}>
                    {[item.adresse || t('cat_destination_to_choose'), item.transit === 'express' ? t('cat_transit_express_word') : t('cat_transit_collectif_word')].filter(Boolean).join(' · ')}
                  </div>
                  {item.prixLivreARembourser && (
                    <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 10, color: '#C2410C', marginTop: 4 }}>
                      {t('cat_to_regularize')}
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div style={{ fontFamily: 'Playfair Display, serif', fontWeight: 700, fontSize: 17, color: 'var(--bordeaux)' }}>
                    {formatEuro(item.prixVal ?? ((item.prixLivre || 0) + (item.prixLivraison || 0)), locale)}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(item.cartId)}
                    style={{ marginTop: 6, background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 1, color: '#b41414', textDecoration: 'underline' }}
                  >
                    {t('cat_remove')}
                  </button>
                </div>
              </div>
            ))}

            <div style={{ height: 1, background: 'repeating-linear-gradient(90deg, rgba(26,16,8,0.15) 0, rgba(26,16,8,0.15) 4px, transparent 4px, transparent 8px)', margin: '16px 0' }} />

            <SuiviFacturationChoice value={suiviMode} onChange={setSuiviMode} />

            {/* Code promo repliable */}
            <div style={{ marginBottom: 16 }}>
              {couponApplied ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '8px 12px', border: '1px solid rgba(45,106,45,0.4)', background: 'rgba(45,106,45,0.06)' }}>
                  <span style={{ fontFamily: 'Special Elite, monospace', fontSize: 11, color: '#2d6a2d' }}>
                    ✓ {coupon.trim().toUpperCase()} · −{formatEuro(couponDiscount, locale)}
                  </span>
                  <button type="button" onClick={removeCoupon} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 10, fontFamily: 'Special Elite, monospace', letterSpacing: 1, color: 'rgba(26,16,8,0.5)', textDecoration: 'underline' }}>
                    {t('cat_remove_code')}
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setPromoOpen(o => !o)}
                    aria-expanded={promoOpen}
                    style={{
                      background: 'transparent', border: 'none', padding: 0, cursor: 'pointer',
                      fontFamily: 'Special Elite, monospace', fontSize: 10, letterSpacing: 1.5,
                      textTransform: 'uppercase', color: 'var(--bordeaux)', textDecoration: 'underline',
                    }}
                  >
                    {promoOpen ? '− ' : '+ '}{t('cat_cart_promo_toggle')}
                  </button>
                  {promoOpen && (
                    <div style={{ marginTop: 10 }}>
                      {availablePromos.length > 0 && (
                        <div style={{ background: '#fff7ed', border: '1px solid rgba(194,65,12,0.35)', padding: '8px 10px', marginBottom: 10, color: 'var(--encre)' }}>
                          <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--cta-orange)', marginBottom: 2 }}>{t('cat_promo_available')}</div>
                          <div style={{ fontFamily: 'Playfair Display, serif', fontWeight: 700, color: 'var(--bordeaux)', fontSize: 16 }}>{availablePromos[0].code}</div>
                          <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 11, color: 'rgba(26,16,8,0.58)', marginTop: 2 }}>{t('cat_promo_share', { relais: availablePromos[0].point_relais_nom || t('cat_relay_point') })}</div>
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          type="text"
                          value={coupon}
                          onChange={e => setCoupon(e.target.value)}
                          placeholder="BIENVENUE…"
                          aria-label={t('cat_coupon_label')}
                          onKeyDown={e => e.key === 'Enter' && applyCoupon()}
                          style={{
                            flex: 1, background: 'var(--creme)', border: '1.5px solid rgba(26,16,8,0.3)',
                            padding: '8px 12px', fontFamily: 'Special Elite, monospace', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1,
                            outline: 'none', color: 'var(--encre)',
                          }}
                        />
                        <button
                          type="button"
                          onClick={applyCoupon}
                          style={{
                            background: 'var(--encre)', color: 'var(--creme)', border: 'none', padding: '8px 14px',
                            fontFamily: 'Special Elite, monospace', fontSize: 10, letterSpacing: 2, textTransform: 'uppercase', cursor: 'pointer',
                          }}
                        >
                          {t('cat_apply')}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Total */}
            <div style={{ background: 'var(--encre)', color: 'var(--creme)', padding: '14px 16px', marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', opacity: 0.6, marginBottom: 4 }}>
                    {t('cat_total_due')}
                  </div>
                  {couponApplied && (
                    <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, opacity: 0.5, marginTop: 2 }}>
                      {t('cat_subtotal_coupon', { total: formatEuro(total, locale), discount: formatEuro(couponDiscount, locale) })}
                    </div>
                  )}
                </div>
                <div style={{ fontFamily: 'Playfair Display, serif', fontSize: 28, fontWeight: 700, color: '#f0c040' }}>
                  {formatEuro(totalFinal, locale)}
                </div>
              </div>
              <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 11, opacity: 0.65, marginTop: 6, lineHeight: 1.4 }}>
                {t('cat_cart_total_note')}
              </div>
            </div>

            <CouponButton onClick={handlePay} disabled={loading} className="w-full py-4 text-center">
              {loading ? t('cat_loading') : isTestPreview ? t('cat_simulate_test_purchase', { amount: formatEuro(totalFinal) }) : t('cat_pay_card_or_paypal', { amount: formatEuro(totalFinal) })}
            </CouponButton>
          </>
        )}
      </motion.div>
    </div>
  );
}
