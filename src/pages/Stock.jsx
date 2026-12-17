import React from 'react';
import WelcomeCard from '@/components/shared/WelcomeCard';
import SectionTitle from '@/components/shared/SectionTitle';
import CouponButton from '@/components/shared/CouponButton';
import StockItem from '@/components/stock/StockItem';
import { toast } from 'sonner';
import { useLang } from '@/lib/LangContext';

const STOCK_ITEMS = [
  { emoji: '📗', title: "L'Élégance du hérisson", depositorKey: 'pub_old_stock_depositor_1' },
  { emoji: '📘', title: 'Le Petit Prince', depositorKey: 'pub_old_stock_depositor_2' },
  { emoji: '📕', title: 'Astérix T.2', depositorKey: 'pub_old_stock_depositor_3' },
];

export default function Stock() {
  const { t } = useLang();
  return (
    <div>
      <WelcomeCard
        eyebrow={t('pub_old_stock_eyebrow')}
        title={t('pub_old_stock_title')}
        subtitle={t('pub_old_stock_subtitle')}
      />

      {/* Stock header */}
      <div className="flex items-center gap-4 bg-papier border-[1.5px] border-encre p-[14px] px-4 mb-4 shadow-[2px_2px_0_rgba(26,16,8,0.12)]">
        <span className="text-[36px]">📚</span>
        <div>
          <div className="font-serif text-[36px] font-bold text-bordeaux leading-none">3</div>
          <div className="text-[10px] tracking-[1.5px] text-foreground/50 font-typewriter">{t('pub_old_stock_waiting')}</div>
        </div>
        <div className="ml-auto w-[60px] h-[60px] bg-encre flex items-center justify-center relative">
          <span className="text-creme text-[12px] tracking-[1px] font-typewriter">QR</span>
        </div>
      </div>

      {/* Action buttons */}
      <div className="grid grid-cols-2 gap-[10px] mb-5">
        <CouponButton onClick={() => toast.info(t('pub_old_stock_scan_deposit_toast'))} className="py-4 text-[11px] text-center">
          📥 {t('pub_old_stock_scan_deposit')}<br /><span className="text-[9px] opacity-70 tracking-[1px]">{t('pub_old_stock_scan_deposit_sub')}</span>
        </CouponButton>
        <CouponButton secondary onClick={() => toast.info(t('pub_old_stock_scan_pickup_toast'))} className="py-4 text-[11px] text-center">
          📤 {t('pub_old_stock_scan_pickup')}<br /><span className="text-[9px] opacity-70 tracking-[1px]">{t('pub_old_stock_scan_pickup_sub')}</span>
        </CouponButton>
      </div>

      <SectionTitle>{t('pub_old_stock_current')}</SectionTitle>
      <div className="pl-7">
        {STOCK_ITEMS.map((item, i) => (
          <StockItem key={i} item={{ ...item, depositor: t(item.depositorKey) }} index={i} />
        ))}
      </div>
    </div>
  );
}
