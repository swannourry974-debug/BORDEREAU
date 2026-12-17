import React from 'react';
import CouponButton from '@/components/shared/CouponButton';
import { useLang } from '@/lib/LangContext';

export default function RelaisStrictAccessNotice({ onBack }) {
  const { t } = useLang();
  return (
    <div className="bg-papier border-2 border-bordeaux p-5 shadow-[5px_5px_0_rgba(26,16,8,0.18)]">
      <div className="text-[10px] tracking-[3px] uppercase text-bordeaux font-special mb-2">{t('rel_strict_eyebrow')}</div>
      <h2 className="text-[22px] font-bold text-encre mb-2">{t('rel_strict_title')}</h2>
      <p className="text-[13px] leading-relaxed text-encre/70 mb-4">
        {t('rel_strict_desc')}
      </p>
      <CouponButton secondary onClick={onBack}>{t('rel_strict_back')}</CouponButton>
    </div>
  );
}