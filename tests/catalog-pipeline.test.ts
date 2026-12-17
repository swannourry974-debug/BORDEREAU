// Règles du pipeline d'import unifié du catalogue :
// réconciliation par ISBN, prix commercial prioritaire, métadonnées les plus exhaustives.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  isbnReconciliationKey,
  reconcileCatalogRecords,
  recordFromCultura,
  recordFromGoogle,
  recordFromOpenLibrary,
} from '../src/lib/catalogPipeline.js';

const ISBN13 = '9782070360024';
const ISBN10 = '2070360024';

test('l’ISBN-10 et l’ISBN-13 se réconcilient sur la même clé', () => {
  assert.equal(isbnReconciliationKey(ISBN13), ISBN13);
  assert.equal(isbnReconciliationKey(ISBN10), ISBN13);
  assert.equal(isbnReconciliationKey('pas un isbn'), '');
});

test('les notices Cultura, Google et Open Library sont fusionnées par ISBN', () => {
  const cultura = recordFromCultura({
    id: 'cat-1',
    title: 'Le Petit Prince',
    author: 'Antoine de Saint-Exupéry',
    isbn13: ISBN13,
    price: 8.5,
    availability: 'in_stock',
    offers: [{ retailer_name: 'Cultura', price: 8.5, availability: 'in_stock' }],
  });
  const google = recordFromGoogle({
    id: 'g-1',
    volumeInfo: {
      title: 'Le Petit Prince',
      authors: ['Antoine de Saint-Exupéry'],
      industryIdentifiers: [{ type: 'ISBN_10', identifier: ISBN10 }],
      pageCount: 96,
      language: 'fr',
      description: 'Un aviateur rencontre un petit prince dans le désert.',
    },
    saleInfo: { saleability: 'FOR_SALE', retailPrice: { amount: 6.2, currencyCode: 'EUR' } },
  });
  const openLibrary = recordFromOpenLibrary({
    key: '/works/OL1W',
    title: 'Le Petit Prince',
    author_name: ['Antoine de Saint-Exupéry'],
    isbn: [ISBN13],
    number_of_pages_median: 112,
    publish_year: [1943],
    publisher: ['Reynal & Hitchcock'],
    language: ['fre'],
  });

  const merged = reconcileCatalogRecords([openLibrary, google, cultura]);
  assert.equal(merged.length, 1);
  const book = merged[0];
  assert.equal(book.isbnKey, ISBN13);
  assert.deepEqual(book.sources, ['cultura', 'google', 'openlibrary']);
  assert.equal(book.pages, 112, 'les pages de la notice la plus complète sont conservées');
  assert.equal(book.publisher, 'Reynal & Hitchcock');
  assert.equal(book.year, '1943');
  assert.match(book.description, /aviateur/, 'la description Google complète les métadonnées');
});

test('le prix commercial Cultura est priorisé sur Google Books', () => {
  const cultura = recordFromCultura({
    id: 'cat-1', title: 'Le Petit Prince', author: 'Saint-Exupéry', isbn13: ISBN13,
    price: 8.5, availability: 'in_stock',
  });
  const google = recordFromGoogle({
    id: 'g-1',
    volumeInfo: { title: 'Le Petit Prince', authors: ['Saint-Exupéry'], industryIdentifiers: [{ type: 'ISBN_13', identifier: ISBN13 }] },
    saleInfo: { saleability: 'FOR_SALE', retailPrice: { amount: 6.2, currencyCode: 'EUR' } },
  });

  const [book] = reconcileCatalogRecords([google, cultura]);
  assert.equal(book.priceVal, 8.5);
  assert.equal(book.prixLivreSource, 'cultura');
  assert.equal(book.prixLivreDisponible, true);
});

test('le prix Google est utilisé quand Cultura n’a pas de prix commercial', () => {
  const openLibrary = recordFromOpenLibrary({ key: '/works/OL2W', title: 'Dune', author_name: ['Frank Herbert'], isbn: [ISBN13] });
  const google = recordFromGoogle({
    id: 'g-2',
    volumeInfo: { title: 'Dune', authors: ['Frank Herbert'], industryIdentifiers: [{ type: 'ISBN_13', identifier: ISBN13 }] },
    saleInfo: { saleability: 'FOR_SALE', retailPrice: { amount: 11.9, currencyCode: 'EUR' } },
  });

  const [book] = reconcileCatalogRecords([openLibrary, google]);
  assert.equal(book.priceVal, 11.9);
  assert.equal(book.prixLivreSource, 'google');
});

test('sans prix commercial, le livre reste remboursé sur justificatif', () => {
  const openLibrary = recordFromOpenLibrary({ key: '/works/OL3W', title: 'Dune', author_name: ['Frank Herbert'], isbn: [ISBN13] });
  const [book] = reconcileCatalogRecords([openLibrary]);
  assert.equal(book.priceVal, 0);
  assert.equal(book.prixLivreDisponible, false);
  assert.equal(book.prixLivreSource, 'livraison_seule');
});

test('deux ISBN différents ne sont pas fusionnés', () => {
  const a = recordFromGoogle({ id: 'a', volumeInfo: { title: 'Dune', authors: ['Frank Herbert'], industryIdentifiers: [{ type: 'ISBN_13', identifier: ISBN13 }] }, saleInfo: {} });
  const b = recordFromGoogle({ id: 'b', volumeInfo: { title: 'Dune', authors: ['Frank Herbert'], industryIdentifiers: [{ type: 'ISBN_13', identifier: '9782070368228' }] }, saleInfo: {} });
  const merged = reconcileCatalogRecords([a, b]);
  assert.equal(merged.length, 2);
});
