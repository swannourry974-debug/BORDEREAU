export const COLLECTE_MAX_KG = 20;

export const POIDS_LIVRES_GR = {
  Poche: 220,
  Broché: 560,
  BD: 420,
  Relié: 920,
};

export function getOrderWeightKg(order) {
  const format = order.format_livre_bordero === 'S' ? 'Poche' : order.format_livre_bordero === 'L' ? 'Relié' : order.livre_type;
  return (POIDS_LIVRES_GR[format] || 560) / 1000;
}

export function formatKg(value, locale = 'fr-FR') {
  return `${value.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg`;
}

const COLLECTE_STATUS_KEYS = {
  en_attente_paiement: 'shr_collecte_status_attente_paiement',
  payee: 'shr_collecte_status_payee',
  en_preparation: 'shr_collecte_status_en_preparation',
  en_transit: 'shr_collecte_status_en_transit',
  au_relais: 'shr_collecte_status_au_relais',
  livree: 'shr_collecte_status_livree',
  litige: 'shr_collecte_status_litige',
  annulee: 'shr_collecte_status_annulee',
};

export function getCollecteStatus(order, t = undefined) {
  const key = COLLECTE_STATUS_KEYS[order.statut];
  if (!key) return typeof t === 'function' ? t('shr_collecte_status_fallback') : 'Collecte';
  return typeof t === 'function' ? t(key) : order.statut;
}
