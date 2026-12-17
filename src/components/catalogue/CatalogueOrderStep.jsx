import React, { useState } from 'react';
import CouponButton from '@/components/shared/CouponButton';
import { useCart } from '@/lib/CartContext';
import { getComparativeSavings } from '@/lib/comparativeRates';
import PriceBreakdownLine from '@/components/catalogue/PriceBreakdownLine';
import { useLang } from '@/lib/LangContext';

export default function CatalogueOrderStep({ onBack, onPay }) {
  const { t } = useLang();
  const { items, total, removeItem } = useCart();
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([t('cat_bordero_welcome_message')]);
  const savings = items.reduce((sum, item) => {
    const comparative = item.comparative || getComparativeSavings(item.adresse, item.prixVal);
    return sum + comparative.savings;
  }, 0);

  return (
    <div className="space-y-4">
      <div className="p-4 shadow-[3px_3px_0_rgba(26,16,8,0.18)]" style={{ background: 'var(--bordeaux)', color: 'var(--creme)', borderRadius: 'var(--bordero-radius-md)' }}>
        <div className="font-ui text-[9px] font-bold tracking-[3px] uppercase opacity-70 mb-2">{t('cat_order_eyebrow')}</div>
        <h2 className="font-serif text-[23px] font-bold leading-tight">{t('cat_order_title')}</h2>
        <p className="font-fell italic text-[12px] opacity-80 mt-2 leading-relaxed">
          {t('cat_order_subtitle')}
        </p>
      </div>

      <div className="p-4 shadow-[3px_3px_0_rgba(26,16,8,0.14)]" style={{ background: 'var(--bordero-surface-strong)', border: '1px solid var(--bordero-line)', borderRadius: 'var(--bordero-radius-md)' }}>
        <div className="font-typewriter text-[10px] tracking-[2px] uppercase text-bordeaux mb-3">{t('cat_order_summary')}</div>
        {items.length === 0 ? (
          <div className="font-fell italic text-[13px] text-foreground/50 py-4 text-center">{t('cat_order_empty')}</div>
        ) : (
          <div className="space-y-3">
            {items.map(item => {
              const comparative = item.comparative || getComparativeSavings(item.adresse, item.prixVal);
              return (
                <div key={item.cartId} className="p-3 flex gap-3 justify-between" style={{ background: 'var(--creme)', border: '1px solid var(--bordero-line)', borderRadius: 'var(--bordero-radius-sm)' }}>
                  <div className="min-w-0">
                    <div className="font-serif text-[15px] font-bold text-encre break-words">{item.book.title}</div>
                    <div className="font-fell italic text-[12px] text-foreground/55">{item.book.author}</div>
                    <div className="font-typewriter text-[9px] tracking-[1px] uppercase text-foreground/45 mt-1">{t('cat_forfait_transit', { forfait: item.forfait, transit: item.transit === 'express' ? t('cat_transit_express_word') : t('cat_transit_collectif_word') })}</div>
                    <PriceBreakdownLine book={{ ...item.book, prixLivre: item.prixLivre, prixLivreDisponible: item.prixLivre > 0, prixLivreSource: item.prixLivre > 0 ? 'google' : 'livraison_seule' }} deliveryPrice={item.prixLivraison} destination={item.adresse} className="mt-2 text-[11px] text-foreground/65" />
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="font-serif text-[17px] font-bold text-bordeaux">{item.prixVal.toFixed(2)} €</div>
                    <button onClick={() => removeItem(item.cartId)} className="bg-transparent border-none text-[9px] underline text-destructive mt-2">{t('cat_remove')}</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="p-4" style={{ background: 'var(--bordero-surface-strong)', border: '1px solid var(--bordero-line)', borderRadius: 'var(--bordero-radius-md)' }}>
          <div className="font-typewriter text-[10px] tracking-[2px] uppercase text-bordeaux mb-3">{t('cat_invoice')}</div>
          <div className="space-y-2 text-[13px]">
            <div className="flex justify-between"><span>{t('cat_books_deliveries')}</span><strong>{total.toFixed(2)} €</strong></div>
            <div className="flex justify-between text-[#2d6a2d]"><span>{t('cat_estimated_delivery_gains')}</span><strong>({savings.toFixed(0)} €)</strong></div>
            <div className="border-t border-dashed border-encre/25 pt-2 flex justify-between font-serif text-[20px] font-bold text-bordeaux"><span>{t('cat_total')}</span><span>{total.toFixed(2)} €</span></div>
          </div>
        </div>

        <div className="p-4" style={{ background: 'var(--bordero-surface-strong)', border: '1px solid var(--bordero-line)', borderRadius: 'var(--bordero-radius-md)' }}>
          <div className="font-typewriter text-[10px] tracking-[2px] uppercase text-bordeaux mb-3">{t('cat_order_tracking')}</div>
          {[t('cat_step_order_prepared'), t('cat_step_book_purchase'), t('cat_step_transit_relay'), t('cat_step_pickup')].map((step, index) => (
            <div key={step} className="flex gap-3 items-center mb-2 last:mb-0">
              <span className={`w-6 h-6 flex items-center justify-center text-[10px] rounded-full ${index === 0 ? 'bg-bordeaux text-creme' : 'bg-creme border border-encre/20 text-foreground/45'}`}>{index + 1}</span>
              <span className="font-fell italic text-[12px] text-foreground/70">{step}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="p-4" style={{ background: 'var(--bordero-surface-strong)', border: '1px solid var(--bordero-line)', borderRadius: 'var(--bordero-radius-md)' }}>
        <div className="font-typewriter text-[10px] tracking-[2px] uppercase text-bordeaux mb-2">{t('cat_messaging')}</div>
        <div className="space-y-2 mb-3">
          {messages.map((msg, index) => (
            <div key={index} className="bg-creme border border-encre/15 p-3 font-fell italic text-[12px] text-foreground/60">{msg}</div>
          ))}
        </div>
        <textarea value={message} onChange={e => setMessage(e.target.value)} placeholder={t('cat_message_placeholder')} className="w-full min-h-[86px] p-3 text-[13px] outline-none" style={{ background: 'var(--creme)', border: '1px solid var(--bordero-line)', borderRadius: 'var(--bordero-radius-sm)', color: 'var(--encre)' }} />
        <CouponButton secondary onClick={() => { if (!message.trim()) return; setMessages(prev => [...prev, t('cat_reader_prefix', { message: message.trim() })]); setMessage(''); }} className="w-full mt-2">{t('cat_send_message')}</CouponButton>
      </div>

      <div className="flex gap-2">
        <CouponButton secondary onClick={onBack} className="flex-1">{t('cat_back_search')}</CouponButton>
        <CouponButton onClick={onPay} disabled={items.length === 0} className="flex-1">{t('cat_pay_finalize')}</CouponButton>
      </div>
    </div>
  );
}
