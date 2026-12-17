export const LIBRARY_COLORS = {
  wine: '#800020',
  darkWine: '#800020',
  cream: '#F5E6CC',
  gold: '#C8A165',
  lightGold: '#D8B87A',
  leather: '#800020',
  wood: '#800020',
};

export const BADGE_LEVELS = [
  { name: 'Lecteur Curieux', nameKey: 'cat_badge_curious', threshold: 10, icon: '✦' },
  { name: 'Bibliophile', nameKey: 'cat_badge_bibliophile', threshold: 25, icon: '★' },
  { name: 'Collectionneur', nameKey: 'cat_badge_collector', threshold: 50, icon: '♛' },
  { name: 'Maître de la Bibliothèque', nameKey: 'cat_badge_master', threshold: 100, icon: '⚜' },
];

const BOOK_COLORS = ['#800020', '#800020', '#800020', '#800020', '#800020', '#800020'];

export function getReaderLevel(count) {
  const unlocked = BADGE_LEVELS.filter(level => count >= level.threshold).pop();
  const next = BADGE_LEVELS.find(level => count < level.threshold) || BADGE_LEVELS[BADGE_LEVELS.length - 1];
  const previous = unlocked?.threshold || 0;
  const span = Math.max(1, next.threshold - previous);
  const progress = next.threshold === previous ? 100 : Math.min(100, Math.round(((count - previous) / span) * 100));
  return {
    current: unlocked?.name || 'Lecteur Curieux',
    currentKey: unlocked?.nameKey || 'cat_badge_curious',
    next,
    progress,
  };
}

export function bookFromCommande(commande, index, t = undefined) {
  const tr = (key, fallback) => (typeof t === 'function' ? t(key) : fallback);
  return {
    id: commande.id,
    title: commande.livre_titre || tr('cat_book_default', 'Livre Bordero'),
    author: commande.livre_auteur || tr('cat_author_unknown', 'Auteur inconnu'),
    price: commande.montant_paye || 0,
    date: commande.facture_emise_le || commande.created_date,
    orderNumber: commande.facture_reference || `BORD-${commande.id?.slice?.(0, 6) || index + 1}`,
    paymentMethod: commande.stripe_session_id ? tr('cat_payment_card', 'Carte bancaire') : 'Bordero',
    status: commande.statut,
    color: BOOK_COLORS[index % BOOK_COLORS.length],
    raw: commande,
  };
}

export function chunkBooks(books, size = 5) {
  const rows = [];
  for (let i = 0; i < books.length; i += size) rows.push(books.slice(i, i + size));
  return rows.length ? rows : [[]];
}

export function formatMoney(value, locale = 'fr-FR') {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(Number(value || 0));
}

export function formatDate(value, t = undefined, locale = 'fr-FR') {
  if (!value) return typeof t === 'function' ? t('cat_date_unavailable') : 'Date indisponible';
  return new Date(value).toLocaleDateString(locale, { day: '2-digit', month: 'long', year: 'numeric' });
}
