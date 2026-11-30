import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { csvRowsFromAwinStream, productToCatalogRecord, upsertBatch } from '../base44/shared/awinImportCore.ts';
import { fetchOffersByBookIds } from '../base44/shared/catalogUtils.ts';

const ISBN_HIVER = '9780306406157';
const ISBN_ROSE = '9783161484100';
const FEED = { feed_id: '101386', feed_name: 'Cultura FR' };
const IMPORTED_AT = '2026-04-01T00:00:00Z';
const BOOK_ID = 'b1';

type Row = Record<string, any>;

/**
 * Client Base44 en mémoire : seul point de contact de `upsertBatch` et de
 * `fetchOffersByBookIds` avec la base. `filter` pagine par curseur comme l'API
 * réelle (`limit`, `has_more`, `next_cursor`) pour rejouer les imports tronqués.
 */
function createBase44Stub({ books = [], offers = [], pageSize = 500 }: { books?: Row[]; offers?: Row[]; pageSize?: number } = {}) {
  const store = { books: books.map(book => ({ ...book })), offers: offers.map(offer => ({ ...offer })) };
  const calls = { offerFilters: 0, writes: [] as { entity: string; action: string; records: Row[] }[] };
  let seq = 0;

  const matchesQuery = (row: Row, query: Row = {}) => Object.entries(query).every(([field, expected]) => {
    if (expected && typeof expected === 'object' && Array.isArray(expected.$in)) {
      return expected.$in.map(String).includes(String(row[field] ?? ''));
    }
    return row[field] === expected;
  });

  const entity = (name: 'Books' | 'BookOffers', rows: Row[]) => ({
    async filter(query: Row = {}, options: Row = {}) {
      if (name === 'BookOffers') calls.offerFilters += 1;
      const all = rows.filter(row => matchesQuery(row, query));
      const limit = Math.max(1, Number(options?.limit) || pageSize);
      const size = Math.min(limit, pageSize);
      const start = Number(options?.cursor || 0);
      const items = all.slice(start, start + size);
      const has_more = start + size < all.length;
      return { items, has_more, next_cursor: has_more ? String(start + size) : null };
    },
    async bulkCreate(records: Row[] = []) {
      const created = records.map(record => ({ id: `${name === 'Books' ? 'book' : 'offer'}-new-${++seq}`, ...record }));
      rows.push(...created);
      calls.writes.push({ entity: name, action: 'create', records: created });
      return { items: created, count: created.length };
    },
    async bulkUpdate(records: Row[] = []) {
      for (const record of records) {
        const target = rows.find(row => row.id === record.id);
        if (target) Object.assign(target, record);
      }
      calls.writes.push({ entity: name, action: 'update', records });
      return { count: records.length };
    },
  });

  return {
    store,
    calls,
    base44: {
      asServiceRole: {
        entities: { Books: entity('Books', store.books), BookOffers: entity('BookOffers', store.offers) },
      },
    },
  };
}

/** Ligne produit AWIN minimale, convertie par la fonction pure de l'import. */
function recordFor({ isbn, title, price, awProductId, updated }: { isbn: string; title: string; price: number; awProductId: string; updated: string }) {
  const row = {
    product_name: title,
    ean: isbn,
    aw_product_id: awProductId,
    search_price: String(price),
    currency: 'EUR',
    stock_status: 'en stock',
    merchant_image_url: `https://images.example/fiches/${awProductId}.jpg`,
    description: `${title} — Cultura`,
    category_name: 'Livres Romans',
    brand_name: 'Actes Sud',
    merchant_deep_link: `https://www.cultura.com/${awProductId}.html`,
    last_updated: updated,
  };
  const record = productToCatalogRecord(row, updated, FEED);
  assert.ok(record.book, `ligne AWIN refusée : ${record.error}`);
  return record;
}

function bookFixture() {
  return {
    id: BOOK_ID,
    product_identifier: ISBN_HIVER,
    identifier_type: 'isbn13',
    isbn_valid: true,
    isbn13: ISBN_HIVER,
    title: "Les Fiancés de l'hiver",
    title_norm: 'les fiances de l hiver',
    title_tokens: ['fiances', 'hiver'],
    author: 'Gaëlle Josse',
    category: 'Livres Romans',
    product_type: 'livre',
    classification: 'livre',
  };
}

function offerFixture(id: string, fields: Row) {
  return { id, book_id: BOOK_ID, retailer_name: 'Cultura', currency: 'EUR', availability: 'in_stock', ...fields };
}

/** Offres en base : un doublon Cultura, une offre déjà fusionnée, une autre librairie. */
function offerStore() {
  return [
    offerFixture('o1', { retailer_product_id: '4101', price: 12.5, last_updated: '2026-01-05T00:00:00Z', merchant_url: 'https://www.cultura.com/hiver-4101.html' }),
    offerFixture('o2', { retailer_product_id: '4102', price: 9.9, last_updated: '2026-03-02T00:00:00Z', merchant_url: 'https://www.cultura.com/hiver-4102.html' }),
    offerFixture('o3', { retailer_product_id: '4099', price: 14, last_updated: '2026-02-01T00:00:00Z', merged: true, merged_into: 'o2' }),
    offerFixture('o4', { retailer_name: 'Fnac', retailer_product_id: 'fnac-77', price: 16, last_updated: '2026-02-01T00:00:00Z' }),
  ];
}

const activeOffersOf = (stub: ReturnType<typeof createBase44Stub>, bookId: string, retailer: string) => stub.store.offers
  .filter(offer => offer.book_id === bookId && String(offer.retailer_name || '').toLowerCase() === retailer.toLowerCase() && offer.merged !== true);

test('fusionne les offres Cultura du même livre et conserve la plus récente', async () => {
  const stub = createBase44Stub({ books: [bookFixture()], offers: offerStore() });
  const records = [
    recordFor({ isbn: ISBN_HIVER, title: "Les Fiancés de l'hiver", price: 11, awProductId: '4101', updated: '2026-04-01T00:00:00Z' }),
    recordFor({ isbn: ISBN_HIVER, title: "Les Fiancés de l'hiver", price: 10, awProductId: '4102', updated: '2026-04-02T00:00:00Z' }),
  ];
  const examples: Row[] = [];
  const result = await upsertBatch(stub.base44, records, examples, 10);

  assert.equal(result.offersCreated, 0, 'aucune offre ne doit être créée pour un couple déjà présent');
  assert.equal(result.offersUpdated, 1, 'une seule offre active doit être mise à jour');
  assert.equal(result.booksCreated, 0, 'le livre existe déjà par son ISBN');
  assert.equal(result.diagnostics.existing_offers_loaded, 3, 'les offres déjà fusionnées ne sont pas rechargées');
  assert.equal(result.diagnostics.write_chunks.offers_dedupe, 1, 'le marquage des doublons doit passer par un appel dédié');

  const o1 = stub.store.offers.find(offer => offer.id === 'o1');
  const o2 = stub.store.offers.find(offer => offer.id === 'o2');
  assert.equal(o1.merged, true, 'l’offre la plus ancienne du couple est marquée fusionnée');
  assert.equal(o1.merged_into, 'o2', 'le doublon pointe vers l’offre conservée');
  assert.ok(o1.merged_at, 'la fusion est horodatée');
  assert.equal(o2.merged, undefined, 'l’offre conservée reste active');
  assert.equal(o2.price, 10, 'la dernière ligne du feed fixe le prix de l’offre active');

  const fnac = stub.store.offers.find(offer => offer.id === 'o4');
  assert.equal(fnac.merged, undefined, 'les offres des autres librairies ne sont pas touchées');
  assert.equal(fnac.price, 16);

  const alreadyMerged = stub.store.offers.find(offer => offer.id === 'o3');
  assert.equal(alreadyMerged.merged_into, 'o2', 'une offre déjà fusionnée n’est pas réécrite');

  const cultura = activeOffersOf(stub, BOOK_ID, 'Cultura');
  assert.equal(cultura.length, 1, 'un seul couple book_id/retailer_name reste actif');
  assert.equal(cultura[0].id, 'o2');
  assert.equal(cultura[0].retailer_product_id, '4102', 'le produit librairie existant est conservé');
  assert.equal(stub.calls.writes.filter(write => write.entity === 'Books' && write.action === 'create').length, 0);
});

test('rejoue un datafeed AWIN avec des lignes en double sans doubler les offres', async () => {
  const csv = await readFile(new URL('./fixtures/awin-duplicates.csv', import.meta.url), 'utf8');
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(csv));
      controller.close();
    },
  });

  const records: Row[] = [];
  for await (const { row } of csvRowsFromAwinStream(stream, false)) {
    const record = productToCatalogRecord(row, IMPORTED_AT, FEED);
    if (record.book && record.offer) records.push(record);
  }
  assert.equal(records.length, 3, 'les trois lignes du datafeed doivent être importables');

  const stub = createBase44Stub({ books: [bookFixture()], offers: offerStore() });
  const result = await upsertBatch(stub.base44, records, [], 10);

  assert.equal(result.booksCreated, 1, 'seul le second ISBN du flux crée un livre');
  assert.equal(result.booksUpdated, 2, 'les deux lignes du livre existant sont fusionnées sur sa fiche');
  assert.equal(result.offersCreated, 1, 'seul le second ISBN crée une offre');
  assert.equal(result.offersUpdated, 1, 'les deux lignes Cultura convergent sur une offre unique');

  const cultura = activeOffersOf(stub, BOOK_ID, 'Cultura');
  assert.equal(cultura.length, 1, 'le doublon du flux ne crée pas de seconde offre Cultura');
  assert.equal(cultura[0].id, 'o2');
  assert.equal(cultura[0].price, 9.9, 'la ligne la plus récente du datafeed gagne');

  const nouveauLivre = stub.store.books.find(book => book.isbn13 === ISBN_ROSE);
  assert.ok(nouveauLivre, 'le second livre du flux est créé');
  const offreRose = stub.store.offers.filter(offer => offer.book_id === nouveauLivre.id);
  assert.equal(offreRose.length, 1, 'une seule offre pour le nouveau livre');
  assert.equal(offreRose[0].price, 21);

  assert.equal(stub.store.offers.filter(offer => offer.merged !== true && offer.book_id === BOOK_ID).length, 2, 'Cultura + Fnac restent les deux offres actives du livre');
});

test('lit toutes les pages d’offres avant de retenir la meilleure', async () => {
  const offers = [
    offerFixture('o-chere', { price: 12.5, availability: 'in_stock', last_updated: '2026-01-05T00:00:00Z' }),
    offerFixture('o-indispo', { price: 15, availability: 'out_of_stock', last_updated: '2026-02-01T00:00:00Z' }),
    offerFixture('o-moins-chere', { price: 9.9, availability: 'in_stock', last_updated: '2026-03-02T00:00:00Z' }),
  ];
  const stub = createBase44Stub({ offers, pageSize: 2 });

  const map = await fetchOffersByBookIds(stub.base44, [BOOK_ID]);
  const found = map.get(BOOK_ID) || [];

  assert.equal(stub.calls.offerFilters, 2, 'la seconde page doit être demandée via le curseur');
  assert.equal(found.length, 1, 'un seul couple book_id/retailer_name est exposé');
  assert.equal(found[0].id, 'o-moins-chere', 'l’offre disponible la moins chère, même en page 2, est retenue');
  assert.equal(found[0].price, 9.9);
});
