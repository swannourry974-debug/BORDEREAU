// Métadonnées ISBN : format physique et prix TTC d'un livre, croisés sur
// plusieurs sources.
//
//  - Open Library (gratuit, sans clé) : format de l'édition (`physical_format`).
//  - Google Books (clé facultative GOOGLE_BOOKS_API_KEY) : prix TTC
//    (`saleInfo.retailPrice` puis `listPrice`) et indice ebook.
//  - ISBNdb (clé facultative ISBNDB_API_KEY) : reliure et prix conseillé.
//
// Règle : le prix n'est retenu que s'il est exprimé en euros. Un prix absent
// ou dans une autre devise reste vide et se saisit à la main dans la vue
// administrateur. Aucune conversion de devise n'est faite ici.
import { secrets } from 'base44:runtime';
import { isValidIsbn13, normalizeIsbn } from './catalogUtils.ts';

const OPEN_LIBRARY_AGENT = 'Bordero/1.0 (contact@thebordero.com)';
const FETCH_TIMEOUT_MS = 8000;

export type IsbnMetadataStatus = 'ok' | 'partiel' | 'introuvable' | 'erreur';

export interface IsbnMetadata {
  isbn13: string;
  format: string;
  format_source: string;
  price: number | null;
  currency: string;
  price_source: string;
  status: IsbnMetadataStatus;
  sources: string[];
  fetched_at: string;
}

interface SourceResult {
  found?: boolean;
  error?: string;
  skipped?: boolean;
  format?: string;
  price?: number | null;
  currency?: string;
}

function readSecret(name: string): string {
  try {
    return secrets.get(name) || '';
  } catch {
    return '';
  }
}

/** ISBN-13 valide (un ISBN-10 est converti), ou '' si l'identifiant est invalide. */
export function toIsbn13Key(value: unknown): string {
  const clean = normalizeIsbn(String(value || ''));
  return isValidIsbn13(clean) ? clean : '';
}

/** Ramène un libellé de reliure (anglais ou français) aux formats Bordero. */
export function normalizeFormat(raw: unknown): string {
  const text = String(raw || '').trim();
  if (!text) return '';
  const key = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/poche|pocket|mass market|livre de poche/.test(key)) return 'Poche';
  if (/broch|paperback|soft ?cover|trade paper|souple/.test(key)) return 'Broché';
  if (/reli|hardback|hard ?cover|cartonn|rigide/.test(key)) return 'Relié';
  if (/spiral|spirale|wire/.test(key)) return 'Spirale';
  if (/ebook|e-book|kindle|epub|numerique|digital/.test(key)) return 'Ebook';
  if (/audio|\bcd\b|mp3|disque/.test(key)) return 'Audio';
  if (/\bbd\b|bande dessinee|comic|manga/.test(key)) return 'BD';
  if (/beau livre|coffee table/.test(key)) return 'Beau Livre';
  // Libellé non reconnu (ex. « [braille] / ») : on ne l'injecte pas dans la fiche.
  return '';
}

function roundPrice(value: unknown): number | null {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return Math.round(amount * 100) / 100;
}

async function getJson(url: string, headers: Record<string, string> = {}): Promise<{ status: number; data: any }> {
  const res = await fetch(url, {
    headers: { Accept: 'application/json', ...headers },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    redirect: 'follow',
  });
  if (!res.ok) return { status: res.status, data: null };
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

async function fetchOpenLibraryMetadata(isbn13: string): Promise<SourceResult> {
  try {
    const { status, data } = await getJson(`https://openlibrary.org/isbn/${isbn13}.json`, { 'User-Agent': OPEN_LIBRARY_AGENT });
    if (status === 404) return { found: false };
    if (!data) return { error: `http_${status}` };
    return { found: true, format: normalizeFormat(data.physical_format || data.binding || '') };
  } catch {
    return { error: 'network' };
  }
}

async function fetchGoogleMetadata(isbn13: string, apiKey: string): Promise<SourceResult> {
  try {
    const params = new URLSearchParams({ q: `isbn:${isbn13}`, maxResults: '5' });
    if (apiKey) params.set('key', apiKey);
    const { status, data } = await getJson(`https://www.googleapis.com/books/v1/volumes?${params.toString()}`);
    if (!data) return { error: `http_${status}` };
    const items: any[] = Array.isArray(data.items) ? data.items : [];
    const item = items.find((entry) => (entry?.volumeInfo?.industryIdentifiers || [])
      .some((identifier: any) => toIsbn13Key(identifier?.identifier) === isbn13)) || items[0];
    if (!item) return { found: false };
    const sale = item.saleInfo || {};
    const rawPrice = sale.retailPrice || sale.listPrice || null;
    const currency = String(rawPrice?.currencyCode || '').toUpperCase();
    const amount = currency === 'EUR' ? roundPrice(rawPrice?.amount) : null;
    return {
      found: true,
      // Google Books ne donne pas la reliure : seul le statut ebook est exploité.
      format: sale.isEbook === true ? 'Ebook' : normalizeFormat(item.volumeInfo?.binding || ''),
      price: amount,
      currency: currency || 'EUR',
    };
  } catch {
    return { error: 'network' };
  }
}

async function fetchIsbndbMetadata(isbn13: string, apiKey: string): Promise<SourceResult> {
  try {
    const { status, data } = await getJson(`https://api2.isbndb.com/book/${isbn13}`, { Authorization: apiKey });
    if (status === 404) return { found: false };
    if (!data) return { error: `http_${status}` };
    const book = data.book || {};
    const listPrice = book.list_price && typeof book.list_price === 'object' ? book.list_price : null;
    const currency = String(listPrice?.currency || book.currency || 'USD').toUpperCase();
    const rawAmount = listPrice?.amount ?? book.msrp ?? null;
    return {
      found: true,
      format: normalizeFormat(book.binding || ''),
      price: currency === 'EUR' ? roundPrice(rawAmount) : null,
      currency,
    };
  } catch {
    return { error: 'network' };
  }
}

/**
 * Interroge les sources disponibles pour un ISBN et renvoie le format et le
 * prix retenus avec leur origine. Ne lève jamais : une panne réseau donne le
 * statut `erreur`, sans effacer les valeurs déjà connues de la fiche.
 */
export async function fetchIsbnMetadata(
  isbnInput: unknown,
  keys: { googleBooksApiKey?: string; isbndbApiKey?: string } = {},
): Promise<IsbnMetadata> {
  const fetched_at = new Date().toISOString();
  const isbn13 = toIsbn13Key(isbnInput);
  if (!isbn13) {
    return { isbn13: '', format: '', format_source: '', price: null, currency: 'EUR', price_source: '', status: 'introuvable', sources: [], fetched_at };
  }
  const googleKey = keys.googleBooksApiKey ?? readSecret('GOOGLE_BOOKS_API_KEY');
  const isbndbKey = keys.isbndbApiKey ?? readSecret('ISBNDB_API_KEY');
  const [openLibrary, google, isbndb] = await Promise.all([
    fetchOpenLibraryMetadata(isbn13),
    fetchGoogleMetadata(isbn13, googleKey),
    isbndbKey ? fetchIsbndbMetadata(isbn13, isbndbKey) : Promise.resolve<SourceResult>({ skipped: true }),
  ]);

  // Format : ISBNdb (données commerciales) > Open Library > Google (ebook).
  let format = '';
  let format_source = '';
  if (isbndb.format) {
    format = isbndb.format;
    format_source = 'isbndb';
  } else if (openLibrary.format) {
    format = openLibrary.format;
    format_source = 'open_library';
  } else if (google.format) {
    format = google.format;
    format_source = 'google_books';
  }

  // Prix : ISBNdb si un prix en euros existe, sinon Google Books.
  let price: number | null = null;
  let currency = 'EUR';
  let price_source = '';
  if (isbndb.price) {
    price = isbndb.price;
    currency = isbndb.currency || 'EUR';
    price_source = 'isbndb';
  } else if (google.price) {
    price = google.price;
    currency = google.currency || 'EUR';
    price_source = 'google_books';
  }

  const results = [openLibrary, google, isbndb];
  const anyFound = results.some((result) => result.found === true);
  const anyNotFound = results.some((result) => result.found === false);
  const anyError = results.some((result) => Boolean(result.error));
  let status: IsbnMetadataStatus = 'introuvable';
  if (price && format) status = 'ok';
  else if (anyFound) status = 'partiel';
  // Une source qui répond « ISBN inconnu » prime sur la panne d'une autre
  // source : sans aucune fiche trouvée, le statut est « introuvable ».
  else if (anyNotFound) status = 'introuvable';
  // Toutes les sources disponibles sont en panne : on ne conclut pas que
  // l'ISBN est inconnu.
  else if (anyError) status = 'erreur';

  return {
    isbn13,
    format,
    format_source,
    price,
    currency,
    price_source,
    status,
    sources: [...new Set([format_source, price_source].filter(Boolean))],
    fetched_at,
  };
}

/**
 * Champs de la fiche Books à mettre à jour. Une valeur déjà connue n'est
 * jamais effacée par une source qui n'a rien trouvé.
 */
export function metadataBookPatch(meta: IsbnMetadata): Record<string, unknown> {
  const patch: Record<string, unknown> = {
    metadata_isbn_statut: meta.status,
    metadata_isbn_verifie_le: meta.fetched_at,
  };
  if (meta.format) {
    patch.format_livre = meta.format;
    patch.format_livre_source = meta.format_source;
  }
  if (meta.price) {
    patch.prix_livre = meta.price;
    patch.prix_livre_devise = meta.currency || 'EUR';
    patch.prix_livre_source = meta.price_source;
    patch.prix_livre_verifie_le = meta.fetched_at;
  }
  return patch;
}

/** Vrai si au moins un champ du patch diffère de la fiche enregistrée. */
export function metadataChanged(patch: Record<string, unknown>, existing: Record<string, unknown> = {}): boolean {
  return Object.keys(patch).some((key) => String(existing[key] ?? '') !== String(patch[key] ?? ''));
}
