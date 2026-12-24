import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { fetchIsbnMetadata, metadataBookPatch, metadataChanged, toIsbn13Key } from '../../shared/isbnMetadata.ts';

// Enrichissement à la demande (pendant la recherche) : format et prix par ISBN.
// Les valeurs écrites viennent uniquement de l'API de métadonnées ; le corps de
// la requête ne fournit que des ISBN. La fiche Books n'est modifiée que si son
// isbn13 correspond exactement à l'ISBN demandé.
const MAX_ISBNS = 12;
const FRESH_MS = 24 * 60 * 60 * 1000;
const CONCURRENCY = 4;
// Plafond par compte pour protéger le quota de l'API de métadonnées :
// 40 recherches enrichies par 10 minutes (chaque recherche couvre jusqu'à 12 ISBN).
const RATE_LIMIT_MAX = 40;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

async function mapLimit(items: string[], limit: number, worker: (item: string) => Promise<void>): Promise<void> {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const current = items[cursor];
      cursor += 1;
      await worker(current);
    }
  });
  await Promise.all(runners);
}

function storedMetadata(book: Record<string, any>) {
  return {
    format: book.format_livre || '',
    format_source: book.format_livre_source || '',
    price: Number(book.prix_livre) > 0 ? Number(book.prix_livre) : null,
    currency: book.prix_livre_devise || 'EUR',
    price_source: book.prix_livre_source || '',
    status: book.metadata_isbn_statut || 'partiel',
    verified_at: book.metadata_isbn_verifie_le || '',
  };
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Authentification requise' }, { status: 401 });

    const allowed = await base44.rateLimit(`isbn-metadata:${user.id}`, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS);
    if (!allowed) {
      return Response.json({
        error: 'Trop de recherches ISBN. Réessayez dans quelques minutes.',
        results: {},
        retry_after_seconds: Math.round(RATE_LIMIT_WINDOW_MS / 1000),
      }, { status: 429 });
    }

    const body = await req.json().catch(() => ({}));
    const rawList = Array.isArray(body.isbns) ? body.isbns : [body.isbn];
    const isbns: string[] = [...new Set(rawList.map(toIsbn13Key).filter(Boolean))].slice(0, MAX_ISBNS);
    if (!isbns.length) return Response.json({ results: {} });
    const force = body.force === true;

    const page = await base44.asServiceRole.entities.Books.filter({ isbn13: { $in: isbns } }, { limit: 50 });
    const books: Record<string, any>[] = page.items || page || [];
    const byIsbn = new Map(books.map((book) => [book.isbn13, book]));
    const results: Record<string, unknown> = {};

    await mapLimit(isbns, CONCURRENCY, async (isbn) => {
      const book = byIsbn.get(isbn) || null;
      const verifiedAt = book?.metadata_isbn_verifie_le ? new Date(book.metadata_isbn_verifie_le).getTime() : 0;
      const fresh = !force
        && verifiedAt > 0
        && Date.now() - verifiedAt < FRESH_MS
        && book?.metadata_isbn_statut
        && book.metadata_isbn_statut !== 'erreur';
      if (fresh && book) {
        results[isbn] = { ...storedMetadata(book), saved: false, cached: true };
        return;
      }
      const meta = await fetchIsbnMetadata(isbn);
      let saved = false;
      if (book && meta.status !== 'erreur') {
        const patch = metadataBookPatch(meta);
        if (metadataChanged(patch, book)) {
          try {
            await base44.asServiceRole.entities.Books.update(book.id, patch);
            saved = true;
          } catch {
            saved = false;
          }
        }
      }
      const fallback = book ? storedMetadata(book) : null;
      results[isbn] = {
        // Une panne réseau n'efface pas la dernière valeur connue de la fiche.
        format: meta.format || fallback?.format || '',
        format_source: meta.format ? meta.format_source : (fallback?.format_source || ''),
        price: meta.price ?? fallback?.price ?? null,
        currency: meta.price ? meta.currency : (fallback?.currency || 'EUR'),
        price_source: meta.price ? meta.price_source : (fallback?.price_source || ''),
        status: meta.status === 'erreur' && fallback?.status ? fallback.status : meta.status,
        verified_at: meta.status === 'erreur' && fallback?.verified_at ? fallback.verified_at : meta.fetched_at,
        saved,
      };
    });

    return Response.json({ results });
  } catch (error) {
    return Response.json({ error: (error as Error)?.message || 'Erreur serveur' }, { status: 500 });
  }
}
