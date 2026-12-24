import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { fetchIsbnMetadata, metadataBookPatch, metadataChanged, toIsbn13Key } from '../../shared/isbnMetadata.ts';

// Synchronisation périodique du format et du prix des livres par ISBN.
// Appelable par un administrateur (bouton de la vue Catalogue) ou par la tâche
// planifiée /api/cron/synchroniserPrixIsbn. Ne touche qu'aux attributs dérivés
// de la fiche Books : format_livre, prix_livre et leurs champs de suivi.
const MAX_PER_RUN = 200;
const CONCURRENCY = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

async function mapLimit<T>(items: T[], limit: number, worker: (item: T) => Promise<void>): Promise<void> {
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

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (user && user.role !== 'admin') {
      return Response.json({ error: 'Réservé à l’administration' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const limit = Math.max(1, Math.min(Number(body.limit || 50), MAX_PER_RUN));
    const offset = Math.max(0, Number(body.offset || 0));
    const maxAgeDays = Number.isFinite(Number(body.max_age_jours)) ? Math.max(0, Number(body.max_age_jours)) : 7;
    const force = body.force === true;
    const targetedId = String(body.book_id || '').trim();
    const targetedIsbn = toIsbn13Key(body.isbn || '');
    const targeted = Boolean(targetedId || targetedIsbn);

    let candidates: Record<string, any>[] = [];
    if (targeted) {
      const page = await base44.asServiceRole.entities.Books.filter(
        targetedId ? { id: targetedId } : { isbn13: targetedIsbn },
        { limit: 1 },
      );
      candidates = page.items || page || [];
    } else {
      const page = await base44.asServiceRole.entities.Books.list('isbn13', 5000);
      candidates = page.items || page || [];
    }

    const startedAt = Date.now();
    const now = startedAt;
    const eligible = candidates.filter((book) => {
      const isbn13 = toIsbn13Key(book.isbn13 || book.product_identifier || '');
      const identifierIsIsbn = book.identifier_type === 'isbn13' || book.isbn_valid === true || Boolean(book.isbn13);
      if (!isbn13 || !identifierIsIsbn || book.isbn_valid === false || book.merged === true) return false;
      if (targeted || force) return true;
      const verified = book.prix_livre_verifie_le ? new Date(book.prix_livre_verifie_le).getTime() : 0;
      return !verified || now - verified >= maxAgeDays * DAY_MS;
    });

    const selected = eligible.slice(offset, offset + limit);
    const summary = {
      scanned: candidates.length,
      eligible: eligible.length,
      checked: selected.length,
      updated: 0,
      unchanged: 0,
      not_found: 0,
      errors: 0,
      changes: [] as Record<string, unknown>[],
      max_age_jours: maxAgeDays,
      started_at: new Date(now).toISOString(),
      duration_ms: 0,
    };

    await mapLimit(selected, CONCURRENCY, async (book) => {
      const isbn = toIsbn13Key(book.isbn13 || book.product_identifier || '');
      const meta = await fetchIsbnMetadata(isbn);
      if (meta.status === 'erreur') {
        summary.errors += 1;
        if (summary.changes.length < 50) summary.changes.push({ isbn13: isbn, title: book.title, type: 'erreur' });
        return;
      }
      const patch = metadataBookPatch(meta);
      if (!metadataChanged(patch, book)) {
        summary.unchanged += 1;
        if (meta.status === 'introuvable') summary.not_found += 1;
        return;
      }
      try {
        await base44.asServiceRole.entities.Books.update(book.id, patch);
        summary.updated += 1;
        const previousPrice = Number(book.prix_livre) > 0 ? Number(book.prix_livre) : null;
        if (patch.prix_livre !== undefined && Number(patch.prix_livre) !== previousPrice && summary.changes.length < 50) {
          summary.changes.push({ isbn13: isbn, title: book.title, type: 'prix', previous: previousPrice, next: patch.prix_livre, currency: patch.prix_livre_devise });
        }
        if (patch.format_livre && patch.format_livre !== (book.format_livre || '') && summary.changes.length < 50) {
          summary.changes.push({ isbn13: isbn, title: book.title, type: 'format', previous: book.format_livre || null, next: patch.format_livre });
        }
        if (meta.status === 'introuvable') summary.not_found += 1;
      } catch {
        summary.errors += 1;
      }
    });

    summary.duration_ms = Date.now() - startedAt;
    return Response.json(summary);
  } catch (error) {
    return Response.json({ error: (error as Error)?.message || 'Erreur serveur' }, { status: 500 });
  }
}
