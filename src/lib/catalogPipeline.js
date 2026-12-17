// Pipeline d'import unifié du catalogue.
//
// Sources :
//  - Cultura (catalogue local importé via le flux Awin, exposé par la fonction searchCatalog)
//  - Open Library (métadonnées bibliographiques)
//  - Google Books (métadonnées + prix commercial)
//
// Règles :
//  1. Réconciliation par ISBN normalisé en ISBN-13 (les ISBN-10 sont convertis).
//     Les notices sans ISBN ne sont regroupées qu'entre elles, par titre + auteur.
//  2. Prix : priorité aux sources commerciales (Cultura puis Google Books).
//     Open Library ne fournit pas de prix commercial : le livre reste "remboursé sur justificatif".
//  3. Métadonnées : on conserve la notice la plus exhaustive comme base, puis on complète
//     les champs manquants avec les autres sources (description la plus longue, meilleure image).

import { extractGoogleBookPrice, formatEuro } from './bookPricing.js';
import { isValidIsbn10, isValidIsbn13, normalizeIsbn, toIsbn13 } from './isbn.js';

export const CATALOG_SOURCE_PRIORITY = { cultura: 0, google: 1, openlibrary: 2 };
const COMMERCIAL_SOURCES = new Set(['cultura', 'google']);

const UNKNOWN_PRICE_LABEL = 'Livre remboursé sur justificatif';
const DEFAULT_AUTHOR = 'Auteur inconnu';

function normalizeText(value = '') {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function cleanString(value = '') {
  return String(value || '').trim();
}

function cleanAuthor(value = '') {
  const author = cleanString(value);
  if (!author || normalizeText(author) === normalizeText(DEFAULT_AUTHOR)) return '';
  return author;
}

/** Clé ISBN-13 d'un identifiant, ou '' si l'ISBN est absent ou invalide. */
export function isbnReconciliationKey(value = '') {
  const clean = normalizeIsbn(value || '');
  if (!clean) return '';
  if (clean.length === 13 && isValidIsbn13(clean)) return clean;
  if (clean.length === 10 && isValidIsbn10(clean)) return toIsbn13(clean);
  return '';
}

/** Choisit le meilleur ISBN parmi une liste (ISBN-13 prioritaire, sinon ISBN-10 converti). */
export function pickBestIsbn(values = []) {
  const list = Array.isArray(values) ? values : [values];
  for (const value of list) {
    const key = isbnReconciliationKey(value);
    if (key) return key;
  }
  return '';
}

export function sourcePriority(source = '') {
  return CATALOG_SOURCE_PRIORITY[source] ?? 9;
}

function baseRecord(overrides = {}) {
  return {
    id: '',
    source: 'openlibrary',
    sources: [],
    title: '',
    author: '',
    isbn: '',
    isbnKey: '',
    coverId: null,
    coverUrl: '',
    pages: null,
    year: null,
    publisher: '',
    language: '',
    description: '',
    category: '',
    type: 'Poche',
    poidsEstime: null,
    price: UNKNOWN_PRICE_LABEL,
    priceVal: 0,
    prixLivreDisponible: false,
    prixLivreSource: 'livraison_seule',
    dispo: '1 voyageur',
    availability: 'unknown',
    offers: [],
    bestOffer: null,
    ...overrides,
  };
}

// ————————————————————————————————————————————————
// Normalisation de chaque source vers une notice commune
// ————————————————————————————————————————————————

export function recordFromCultura(item = {}) {
  const isbnKey = pickBestIsbn([item.isbn13, item.isbn, item.ean, item.product_identifier]);
  const bestOffer = item.best_offer || item.bestOffer || null;
  const offers = Array.isArray(item.offers) ? item.offers : [];
  const rawPrice = Number(item.price ?? item.priceVal ?? bestOffer?.price ?? 0);
  const priceVal = Number.isFinite(rawPrice) && rawPrice > 0 ? Math.round(rawPrice * 100) / 100 : 0;
  const availabilityRaw = cleanString(bestOffer?.availability || item.availability || '');
  const unavailable = /indisponible|out_of_stock|rupture/i.test(`${availabilityRaw} ${item.dispo || ''}`);
  const available = priceVal > 0 && !unavailable;
  // Le prix Cultura est un prix commercial : il est prioritaire sur Google Books.
  const priceSource = available ? 'cultura' : 'livraison_seule';

  return baseRecord({
    id: String(item.id || isbnKey || item.product_identifier || ''),
    source: 'cultura',
    sources: ['cultura'],
    title: cleanString(item.title),
    author: cleanAuthor(item.author),
    isbn: isbnKey || cleanString(item.isbn13 || item.isbn || ''),
    isbnKey,
    coverUrl: cleanString(item.image_url || item.coverUrl || item.image_url || ''),
    pages: Number(item.pages) > 0 ? Number(item.pages) : null,
    year: item.year ? String(item.year) : null,
    publisher: cleanString(item.publisher),
    language: cleanString(item.language),
    description: cleanString(item.description),
    category: cleanString(item.category),
    type: item.type || (Number(item.pages) > 400 ? 'Broché' : 'Poche'),
    poidsEstime: item.poidsEstime || null,
    price: priceVal > 0 ? formatEuro(priceVal) : (item.price ? String(item.price) : UNKNOWN_PRICE_LABEL),
    priceVal,
    prixLivreDisponible: available,
    prixLivreSource: priceSource,
    dispo: cleanString(item.dispo || item.availability || 'Catalogue Bordero'),
    availability: availabilityRaw || 'unknown',
    offers,
    bestOffer,
    prixLivre: priceVal,
  });
}

function languageCode(value = '') {
  const text = normalizeText(value);
  if (['fre', 'fra', 'french', 'francais', 'fr'].includes(text)) return 'fr';
  if (['eng', 'english', 'en'].includes(text)) return 'en';
  if (['spa', 'esp', 'spanish', 'espanol', 'es'].includes(text)) return 'es';
  return cleanString(value).slice(0, 5);
}

export function recordFromOpenLibrary(doc = {}, index = 0) {
  const isbnKey = pickBestIsbn(doc.isbn || []);
  const pages = Number(doc.number_of_pages_median) > 0 ? Number(doc.number_of_pages_median) : null;
  const publisher = Array.isArray(doc.publisher) ? doc.publisher[0] : doc.publisher;
  const language = Array.isArray(doc.language) ? doc.language[0] : doc.language;
  const category = Array.isArray(doc.subject) ? doc.subject[0] : doc.subject;
  return baseRecord({
    id: `ol-${doc.key || isbnKey || index}`,
    source: 'openlibrary',
    sources: ['openlibrary'],
    title: cleanString(doc.title),
    author: cleanAuthor(Array.isArray(doc.author_name) ? doc.author_name[0] : doc.author_name),
    isbn: isbnKey || normalizeIsbn(doc.isbn?.[0] || ''),
    isbnKey,
    coverId: doc.cover_i || null,
    coverUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : '',
    pages,
    year: doc.publish_year?.[0] ? String(doc.publish_year[0]) : null,
    publisher: cleanString(publisher),
    language: languageCode(language || ''),
    description: cleanString(typeof doc.first_sentence === 'string' ? doc.first_sentence : ''),
    category: cleanString(category),
    type: pages > 400 ? 'Broché' : 'Poche',
    poidsEstime: pages ? `~${Math.round(pages * 1.2)}g` : null,
    dispo: '1 voyageur',
  });
}

export function recordFromGoogle(item = {}, index = 0) {
  const info = item.volumeInfo || {};
  const rawIsbn = info.industryIdentifiers?.find((x) => x.type === 'ISBN_13')?.identifier
    || info.industryIdentifiers?.find((x) => x.type === 'ISBN_10')?.identifier
    || '';
  const isbnKey = isbnReconciliationKey(rawIsbn);
  const pages = Number(info.pageCount) > 0 ? Number(info.pageCount) : null;
  const googlePrice = extractGoogleBookPrice(item.saleInfo || {});
  return baseRecord({
    id: String(item.id || isbnKey || `gb-${index}`),
    source: 'google',
    sources: ['google'],
    title: cleanString(info.title),
    author: cleanAuthor(info.authors?.[0]),
    isbn: isbnKey || normalizeIsbn(rawIsbn),
    isbnKey,
    coverUrl: cleanString(info.imageLinks?.thumbnail || '').replace('http://', 'https://').replace('&edge=curl', ''),
    pages,
    year: info.publishedDate?.slice(0, 4) || null,
    publisher: cleanString(info.publisher),
    language: languageCode(info.language || ''),
    description: cleanString(info.description),
    category: cleanString(info.categories?.[0]),
    type: pages > 400 ? 'Broché' : 'Poche',
    poidsEstime: pages ? `~${Math.round(pages * 1.2)}g` : null,
    price: googlePrice.available ? formatEuro(googlePrice.value) : googlePrice.label,
    priceVal: googlePrice.value,
    prixLivreDisponible: googlePrice.available,
    prixLivreSource: googlePrice.available ? 'google' : 'livraison_seule',
    dispo: '1 voyageur',
    availability: item.saleInfo?.saleability || 'unknown',
    prixLivre: googlePrice.value,
  });
}

// ————————————————————————————————————————————————
// Réconciliation et fusion
// ————————————————————————————————————————————————

function isFilled(value) {
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'number') return Number.isFinite(value) && value > 0;
  return value !== undefined && value !== null && String(value).trim() !== '';
}

function metadataCompleteness(record = {}) {
  let score = 0;
  if (isFilled(record.title)) score += 2;
  if (isFilled(record.author)) score += 2;
  if (isFilled(record.isbnKey)) score += 2;
  if (isFilled(record.coverUrl)) score += 2;
  if (isFilled(record.pages)) score += 2;
  if (isFilled(record.year)) score += 1;
  if (isFilled(record.publisher)) score += 2;
  if (isFilled(record.language)) score += 1;
  if (isFilled(record.category)) score += 1;
  if (isFilled(record.description)) score += Math.min(5, 1 + Math.floor(String(record.description).length / 200));
  if (isFilled(record.poidsEstime)) score += 1;
  return score;
}

function imageScore(url = '') {
  const text = normalizeText(url);
  let value = String(url).length;
  if (text.includes('large') || text.includes('zoom') || text.includes('1200')) value += 80;
  if (text.includes('800') || text.includes('1000')) value += 50;
  if (text.includes('thumb') || text.includes('small')) value -= 60;
  return value;
}

function betterImage(current = '', incoming = '') {
  if (!incoming) return current || '';
  if (!current) return incoming;
  return imageScore(incoming) > imageScore(current) ? incoming : current;
}

function availabilityRank(record = {}) {
  const value = String(record.availability || '').toLowerCase();
  if (value === 'in_stock' || value === 'for_sale' || record.prixLivreDisponible === true) return 0;
  if (value === 'out_of_stock' || value === 'not_for_sale') return 2;
  return 1;
}

/**
 * Sélectionne le prix selon la règle de priorité :
 * Cultura (commercial) > Google Books (commercial) > Open Library (pas de prix commercial).
 */
export function selectCommercialPrice(records = []) {
  const commercial = records.filter(
    (r) => COMMERCIAL_SOURCES.has(r.source) && Number(r.priceVal || 0) > 0
  );
  const available = commercial
    .filter((r) => r.prixLivreDisponible === true)
    .sort((a, b) => sourcePriority(a.source) - sourcePriority(b.source)
      || availabilityRank(a) - availabilityRank(b)
      || Number(a.priceVal) - Number(b.priceVal));
  const chosen = available[0] || [...commercial].sort((a, b) => sourcePriority(a.source) - sourcePriority(b.source)
    || Number(a.priceVal) - Number(b.priceVal))[0] || null;

  if (!chosen) {
    return {
      price: UNKNOWN_PRICE_LABEL,
      priceVal: 0,
      prixLivreDisponible: false,
      prixLivreSource: 'livraison_seule',
      dispo: null,
      availability: 'unknown',
      currency: 'EUR',
    };
  }

  return {
    price: chosen.price || formatEuro(chosen.priceVal),
    priceVal: chosen.priceVal,
    prixLivreDisponible: chosen.prixLivreDisponible === true,
    prixLivreSource: chosen.source,
    dispo: chosen.dispo || null,
    availability: chosen.availability || 'unknown',
    currency: 'EUR',
  };
}

function mergeGroup(group = []) {
  const sortedByPriority = [...group].sort((a, b) => sourcePriority(a.source) - sourcePriority(b.source));
  // Notice la plus exhaustive = base des métadonnées.
  const base = [...group].sort((a, b) => metadataCompleteness(b) - metadataCompleteness(a)
    || sourcePriority(a.source) - sourcePriority(b.source))[0];

  const isbnKey = group.map((r) => r.isbnKey).find(Boolean) || '';
  const byPriority = [base, ...sortedByPriority.filter((r) => r !== base)];

  const pickField = (field) => {
    const found = byPriority.find((r) => isFilled(r[field]));
    return found ? found[field] : '';
  };

  const descriptions = group.map((r) => cleanString(r.description)).filter(Boolean);
  const description = descriptions.sort((a, b) => b.length - a.length)[0] || '';

  const coverUrl = group.reduce((best, record) => betterImage(best, record.coverUrl || ''), '');
  const authors = group.map((r) => cleanAuthor(r.author)).filter(Boolean);
  const author = cleanAuthor(base.author) || authors[0] || DEFAULT_AUTHOR;

  const pages = Number(pickField('pages')) > 0 ? Number(pickField('pages')) : null;
  const year = pickField('year') || null;
  const publisher = pickField('publisher') || '';
  const language = pickField('language') || '';
  const category = pickField('category') || '';
  const title = pickField('title') || base.title || '';

  const priceSelection = selectCommercialPrice(group);
  const culturaRecords = group.filter((r) => r.source === 'cultura');
  const offers = culturaRecords.flatMap((r) => (Array.isArray(r.offers) ? r.offers : []));
  const bestOffer = culturaRecords.map((r) => r.bestOffer).find(Boolean) || null;

  const sources = [...new Set(group.map((r) => r.source))].sort((a, b) => sourcePriority(a) - sourcePriority(b));
  const dispo = priceSelection.dispo || pickField('dispo') || '1 voyageur';
  const type = pages > 400 ? 'Broché' : (pickField('type') || (pages ? 'Poche' : 'Poche'));

  return baseRecord({
    id: base.id || isbnKey || title,
    source: sources.join('+'),
    sources,
    title,
    author,
    isbn: isbnKey || pickField('isbn') || '',
    isbnKey,
    coverId: pickField('coverId') || null,
    coverUrl,
    pages,
    year,
    publisher,
    language,
    description,
    category,
    type,
    poidsEstime: pickField('poidsEstime') || (pages ? `~${Math.round(pages * 1.2)}g` : null),
    price: priceSelection.price,
    priceVal: priceSelection.priceVal,
    prixLivreDisponible: priceSelection.prixLivreDisponible,
    prixLivreSource: priceSelection.prixLivreSource,
    dispo,
    availability: priceSelection.availability || base.availability || 'unknown',
    offers,
    bestOffer,
    prixLivre: priceSelection.priceVal,
    _completeness: metadataCompleteness(base),
    queryRelevance: base.queryRelevance || 0,
  });
}

/**
 * Réconcilie les notices des trois sources :
 * clé = ISBN-13 normalisé ; sans ISBN, clé = titre + auteur (entre notices sans ISBN uniquement).
 */
export function reconcileCatalogRecords(records = []) {
  const groups = new Map();
  for (const raw of records || []) {
    if (!raw || !cleanString(raw.title)) continue;
    const isbnKey = raw.isbnKey || isbnReconciliationKey(raw.isbn || raw.isbn13 || raw.ean || '');
    const key = isbnKey
      ? `isbn:${isbnKey}`
      : `ta:${normalizeText(raw.title)}|${normalizeText(cleanAuthor(raw.author))}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ ...raw, isbnKey });
  }
  return [...groups.values()].map(mergeGroup);
}

// ————————————————————————————————————————————————
// Récupération des trois sources
// ————————————————————————————————————————————————

export async function fetchCulturaRecords(query, invoke) {
  if (typeof invoke !== 'function') return [];
  const response = await invoke('searchCatalog', { query, pageSize: 20, suggestions: 5 });
  const data = response?.data || {};
  const items = [
    ...(data.main ? [data.main] : []),
    ...(data.suggestions || []),
    ...((data.items || []).filter((item) => item.id !== data.main?.id)),
  ].filter(Boolean);
  const seen = new Set();
  return items
    .filter((item) => {
      const key = item.id || item.isbn13 || item.title;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((item) => recordFromCultura(item));
}

export async function fetchOpenLibraryRecords(query, signal) {
  const fields = 'key,title,author_name,isbn,cover_i,number_of_pages_median,publish_year,publisher,language,subject';
  const res = await fetch(
    `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=8&fields=${fields}`,
    { signal }
  );
  if (!res.ok) throw new Error(`Open Library ${res.status}`);
  const data = await res.json();
  return (data.docs || []).map((doc, index) => recordFromOpenLibrary(doc, index));
}

export async function fetchGoogleRecords(query, signal) {
  const res = await fetch(
    `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=8&langRestrict=fr`,
    { signal }
  );
  if (!res.ok) throw new Error(`Google Books ${res.status}`);
  const data = await res.json();
  return (data.items || []).map((item, index) => recordFromGoogle(item, index));
}

function relevanceScore(book, query) {
  const norm = normalizeText(query);
  const title = normalizeText(book.title);
  const queryIsbn = isbnReconciliationKey(query);
  let score = 0;
  if (queryIsbn && book.isbnKey === queryIsbn) score += 120;
  if (norm && title === norm) score += 100;
  else if (norm && title.startsWith(norm)) score += 60;
  else if (norm && title.includes(norm)) score += 40;
  if (book.prixLivreDisponible) score += 20;
  if (book.coverUrl) score += 10;
  if (book.pages) score += 5;
  if (book.author) score += 3;
  score += Math.min(5, Number(book._completeness || 0) / 5);
  return score;
}

/**
 * Lance le pipeline complet et renvoie les livres réconciliés et triés.
 * Si au moins une source répond, les autres peuvent échouer sans bloquer.
 */
export async function runCatalogPipeline(query, options = {}) {
  const { signal, invoke, maxResults = 12 } = options;
  if (!query || query.trim().length < 2) return [];

  const tasks = [
    { source: 'cultura', run: () => fetchCulturaRecords(query, invoke) },
    { source: 'google', run: () => fetchGoogleRecords(query, signal) },
    { source: 'openlibrary', run: () => fetchOpenLibraryRecords(query, signal) },
  ];
  const settled = await Promise.all(tasks.map(async (task) => {
    try {
      const records = await task.run();
      return { ok: true, source: task.source, records };
    } catch (error) {
      return { ok: false, source: task.source, error };
    }
  }));

  if (signal?.aborted) {
    const abortError = new Error('Requête annulée');
    abortError.name = 'AbortError';
    throw abortError;
  }

  const successes = settled.filter((entry) => entry.ok);
  if (!successes.length) {
    const error = settled.find((entry) => entry.error?.name !== 'AbortError')?.error || settled[0]?.error;
    throw error || new Error('Aucune source catalogue disponible');
  }

  const reconciled = reconcileCatalogRecords(successes.flatMap((entry) => entry.records));
  return reconciled
    .map((book) => ({ ...book, _score: relevanceScore(book, query) }))
    .sort((a, b) => b._score - a._score || String(a.title || '').localeCompare(String(b.title || '')))
    .slice(0, maxResults);
}
