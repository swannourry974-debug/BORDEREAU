// Fusion des métadonnées ISBN (format et prix) dans un livre du pipeline
// de recherche, puis dans le panier.
import { formatEuro } from './bookPricing.js';

export const isbnMetadataKeys = (books = [], max = 12) => [
  ...new Set((books || []).map((book) => book?.isbnKey).filter(Boolean)),
].slice(0, max);

/** Applique le format et le prix renvoyés par la fonction enrichBookByIsbn. */
export function applyIsbnMetadata(book, meta) {
  if (!book || !meta) return book;
  const next = { ...book };
  if (meta.format) {
    next.format_livre = meta.format;
    next.format_livre_source = meta.format_source || '';
    // Le type affiché et le forfait proposé suivent le format détecté.
    next.type = meta.format;
  }
  const price = Number(meta.price || 0);
  const currency = String(meta.currency || 'EUR').toUpperCase();
  const hasIsbnPrice = Number.isFinite(price) && price > 0 && currency === 'EUR';
  // Un prix commercial du catalogue Cultura reste prioritaire.
  if (hasIsbnPrice && book.prixLivreSource !== 'cultura') {
    next.priceVal = price;
    next.prixLivre = price;
    next.price = formatEuro(price);
    next.prixLivreDisponible = true;
    next.prixLivreSource = meta.price_source === 'isbndb' ? 'isbn' : 'google';
  }
  if (meta.status) next.metadata_isbn_statut = meta.status;
  if (meta.verified_at) next.metadata_isbn_verifie_le = meta.verified_at;
  return next;
}

/** Remplace les livres dont l'ISBN figure dans la réponse de l'API. */
export function mergeIsbnMetadata(books = [], results = {}) {
  if (!results || typeof results !== 'object') return books || [];
  return (books || []).map((book) => {
    const key = book?.isbnKey;
    const meta = key ? results[key] : null;
    return meta ? applyIsbnMetadata(book, meta) : book;
  });
}
