import React from 'react';
import { formatEuro, getBookPriceInfo } from '@/lib/bookPricing';
import { getComparativeSavings } from '@/lib/comparativeRates';
import { useLang } from '@/lib/LangContext';

export default function PriceBreakdownLine({ book, bookPrice = undefined, deliveryPrice = 0, destination = undefined, className = '' }) {
  const { t, locale } = useLang();
  const priceInfo = getBookPriceInfo(book || { prixLivre: bookPrice, prixLivreDisponible: Number(bookPrice) > 0, prixLivreSource: Number(bookPrice) > 0 ? 'google' : 'livraison_seule' }, locale);
  const delivery = Number(deliveryPrice || 0);
  const comparative = getComparativeSavings(destination, delivery);
  const bookLabel = priceInfo.available ? formatEuro(priceInfo.value, locale) : t('cat_price_unavailable');

  if (delivery <= 0) {
    return (
      <div className={className}>
        {t('cat_book_price_no_delivery', { price: bookLabel })}
      </div>
    );
  }

  return (
    <div className={className}>
      {t('cat_book_price_delivery', { price: bookLabel, delivery: formatEuro(delivery, locale) })} <span className="text-[#2d6a2d]">{t('cat_delivery_savings', { n: comparative.savings.toFixed(0) })}</span>
    </div>
  );
}
