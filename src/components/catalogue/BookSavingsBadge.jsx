import React from 'react';
import { getComparativeSavings } from '@/lib/comparativeRates';
import { useLang } from '@/lib/LangContext';

export default function BookSavingsBadge({ destination, price }) {
  const { t } = useLang();
  const comparative = getComparativeSavings(destination, price);
  return (
    <span className="text-[9px] tracking-[1.2px] uppercase px-[7px] py-[3px] border border-[#2d6a2d] text-[#2d6a2d] bg-[#2d6a2d]/5 font-bold">
      {t('cat_savings_per_parcel', { n: comparative.savings.toFixed(0) })}
    </span>
  );
}
