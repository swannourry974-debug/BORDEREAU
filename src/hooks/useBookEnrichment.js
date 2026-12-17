import { useEffect, useState } from 'react';
import { extractGoogleBookPrice } from '@/lib/bookPricing';
import { useLang } from '@/lib/LangContext';

function formatGooglePrice(price, locale = 'fr-FR') {
  if (!price?.amount || !price?.currencyCode) return null;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: price.currencyCode,
    }).format(price.amount);
  } catch {
    return `${price.amount} ${price.currencyCode}`;
  }
}

const AVAILABILITY_KEYS = {
  FOR_SALE: 'cat_availability_for_sale',
  NOT_FOR_SALE: 'cat_availability_not_for_sale',
  FREE: 'cat_availability_free',
  FOR_PREORDER: 'cat_availability_preorder',
};

function availabilityLabel(value, t) {
  const key = AVAILABILITY_KEYS[value];
  return key ? t(key) : null;
}

function normalizeVolume(item, t, locale) {
  if (!item) return null;
  const saleInfo = item.saleInfo || {};
  const volumeInfo = item.volumeInfo || {};
  const googlePrice = extractGoogleBookPrice(saleInfo, locale);
  return {
    priceLabel: googlePrice.label || formatGooglePrice(saleInfo.retailPrice || saleInfo.listPrice, locale),
    priceValue: googlePrice.value,
    priceAvailable: googlePrice.available,
    priceSource: googlePrice.source,
    availability: availabilityLabel(saleInfo.saleability, t),
    buyLink: saleInfo.buyLink || null,
    publisher: volumeInfo.publisher || null,
    description: volumeInfo.description || null,
    categories: volumeInfo.categories || [],
  };
}

function buildQueries(book) {
  const queries = [];
  if (book?.isbn) queries.push(`isbn:${book.isbn}`);
  if (book?.title) {
    const title = `intitle:${book.title}`;
    const author = book.author ? `+inauthor:${book.author}` : '';
    queries.push(`${title}${author}`);
  }
  return queries;
}

export function useBookEnrichment(book) {
  const { t, locale, lang } = useLang();
  const [enrichment, setEnrichment] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const queries = buildQueries(book);
    if (!queries.length) {
      setEnrichment(null);
      return;
    }

    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError(null);
      setEnrichment(null);

      try {
        for (const query of queries) {
          const res = await fetch(
            `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=1&langRestrict=${lang}`,
            { signal: controller.signal }
          );
          const data = await res.json();
          const normalized = normalizeVolume(data.items?.[0], t, locale);
          if (normalized) {
            setEnrichment(normalized);
            return;
          }
        }
      } catch (e) {
        if (e.name !== 'AbortError') setError(t('cat_enrich_error'));
      } finally {
        setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [book?.isbn, book?.title, book?.author, t, locale, lang]);

  return { enrichment, loading, error };
}
