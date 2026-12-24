export function formatEuro(amount, locale = 'fr-FR') {
  const value = Number(amount || 0);
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(value);
}

export function extractGoogleBookPrice(saleInfo = {}, locale = 'fr-FR') {
  const info = saleInfo || {};
  const price = info.retailPrice || info.listPrice || null;
  const amount = Number(price?.amount || 0);
  const currency = price?.currencyCode || 'EUR';
  const canCharge = Number.isFinite(amount) && amount > 0 && currency === 'EUR';

  return {
    value: canCharge ? amount : 0,
    label: canCharge ? formatEuro(amount, locale) : 'Livre remboursé sur justificatif',
    available: canCharge,
    source: canCharge ? 'google' : 'livraison_seule',
  };
}

const COMMERCIAL_PRICE_SOURCES = ['cultura', 'catalog', 'google', 'isbn'];

export function getBookPriceInfo(book = {}, locale = 'fr-FR') {
  const safeBook = book || {};
  const value = Number(safeBook.prixLivre ?? safeBook.priceVal ?? 0);
  const available = safeBook.prixLivreDisponible === true || COMMERCIAL_PRICE_SOURCES.includes(safeBook.prixLivreSource);

  if (available && Number.isFinite(value) && value > 0) {
    return {
      value,
      label: safeBook.price || safeBook.priceLabel || formatEuro(value, locale),
      available: true,
      source: COMMERCIAL_PRICE_SOURCES.includes(safeBook.prixLivreSource) ? safeBook.prixLivreSource : 'google',
    };
  }

  return {
    value: 0,
    label: 'Livre remboursé sur justificatif',
    available: false,
    source: 'livraison_seule',
  };
}