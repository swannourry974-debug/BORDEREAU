export const LIBRARY_COLORS = {
  wine: '#6E1E2E',
  darkWine: '#4B1220',
  cream: '#F5E6CC',
  gold: '#C8A165',
  lightGold: '#D8B87A',
  leather: '#5C3A21',
  wood: '#3B2A23',
};

// Palette chaude des dos de livres : chaque livre tire une teinte stable
// à partir de son titre (bordeaux, cuir, ocre, prune, vert bouteille, bleu nuit…).
export const BOOK_PALETTE = [
  { base: '#6E1E2E', light: '#8E3444', dark: '#4B1220' },
  { base: '#7A3B2E', light: '#9A5A44', dark: '#54241B' },
  { base: '#8A5A2B', light: '#AB7A42', dark: '#5F3C1A' },
  { base: '#5C3A21', light: '#7C5636', dark: '#3B2414' },
  { base: '#5B1F33', light: '#7B344A', dark: '#3C1222' },
  { base: '#424C33', light: '#5E6A49', dark: '#2A311F' },
  { base: '#2F3D4F', light: '#4A5C72', dark: '#1C2633' },
  { base: '#6B3A3A', light: '#8B5656', dark: '#462222' },
];

export function hashString(value = '') {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = ((hash << 5) - hash + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function getBookPalette(book, index = 0) {
  const key = book?.id || book?.title || String(index);
  return BOOK_PALETTE[hashString(key) % BOOK_PALETTE.length];
}

export const BADGE_LEVELS = [
  { name: 'Lecteur Curieux', nameKey: 'cat_badge_curious', threshold: 10, icon: '✦' },
  { name: 'Bibliophile', nameKey: 'cat_badge_bibliophile', threshold: 25, icon: '★' },
  { name: 'Collectionneur', nameKey: 'cat_badge_collector', threshold: 50, icon: '♛' },
  { name: 'Maître de la Bibliothèque', nameKey: 'cat_badge_master', threshold: 100, icon: '⚜' },
];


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
  const palette = getBookPalette({ id: commande.id, title: commande.livre_titre }, index);
  return {
    id: commande.id,
    title: commande.livre_titre || tr('cat_book_default', 'Livre Bordero'),
    author: commande.livre_auteur || tr('cat_author_unknown', 'Auteur inconnu'),
    price: commande.montant_paye || 0,
    date: commande.facture_emise_le || commande.created_date,
    orderNumber: commande.facture_reference || `BORD-${commande.id?.slice?.(0, 6) || index + 1}`,
    paymentMethod: commande.stripe_session_id ? tr('cat_payment_card', 'Carte bancaire') : 'Bordero',
    status: commande.statut,
    color: palette.base,
    palette,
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
