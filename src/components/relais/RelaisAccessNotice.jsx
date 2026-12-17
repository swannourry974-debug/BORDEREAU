import React from 'react';
import CouponButton from '@/components/shared/CouponButton';
import { useLang } from '@/lib/LangContext';

export default function RelaisAccessNotice({ status = 'en_attente', onBack }) {
  const { t } = useLang();
  const rejected = status === 'rejete';

  return (
    <div className="bg-papier border-2 border-bordeaux p-5 shadow-[5px_5px_0_rgba(26,16,8,0.18)]">
      <div className="text-[10px] tracking-[3px] uppercase text-bordeaux font-special mb-2">{t('rel_access_eyebrow')}</div>
      <h2 className="text-[22px] font-bold text-encre mb-2">{t('rel_access_title')}</h2>
      <p className="text-[13px] leading-relaxed text-encre/70 mb-4">
        {t('rel_access_desc')}
      </p>
      <div className="bg-creme border border-encre/20 p-3 mb-4 text-[12px] text-encre/70">
        {t('rel_access_status')} <strong className={rejected ? 'text-bordeaux' : 'text-[#8B6914]'}>{rejected ? t('rel_access_rejected') : t('rel_access_pending')}</strong>.
      </div>
      <CouponButton secondary onClick={onBack}>{t('rel_access_back')}</CouponButton>
    </div>
  );
}