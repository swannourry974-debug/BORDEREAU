import React, { useState, useEffect } from 'react';
import SectionTitle from '@/components/shared/SectionTitle';
import SearchBlock from '@/components/catalogue/SearchBlock';
import CatalogueSearchIntro from '@/components/catalogue/CatalogueSearchIntro';
import CatalogueOrderStep from '@/components/catalogue/CatalogueOrderStep';
import CatalogueStepDots from '@/components/catalogue/CatalogueStepDots';
import BookCard from '@/components/catalogue/BookCard';
import AddToCartForm from '@/components/catalogue/AddToCartForm';
import PullToRefresh from '@/components/shared/PullToRefresh';
import PanierCheckout from '@/components/catalogue/PanierCheckout';
import ConfirmationBordero from '@/components/catalogue/ConfirmationBordereau';
import { useBookSearch } from '@/hooks/useBookSearch';
import { useCart } from '@/lib/CartContext';
import { useSearchParams } from 'react-router-dom';
import { useLang } from '@/lib/LangContext';

const DEFAULT_BOOKS_BASE = [];

async function fetchCoverUrl(title, author) {
  try {
    const q = encodeURIComponent(`${title} ${author}`);
    const res = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${q}&maxResults=1&langRestrict=fr`);
    const data = await res.json();
    const thumb = data?.items?.[0]?.volumeInfo?.imageLinks?.thumbnail;
    return thumb ? thumb.replace('http://', 'https://').replace('&edge=curl', '') : null;
  } catch {
    return null;
  }
}

export default function PanelCatalogue() {
  const { t } = useLang();
  const { results, loading, error, searchDebounced, reset } = useBookSearch();
  const { items } = useCart();
  const [hasSearched, setHasSearched] = useState(false);
  const [orderingBook, setOrderingBook] = useState(null);
  const [panierOpen, setPanierOpen] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [defaultBooks, setDefaultBooks] = useState(DEFAULT_BOOKS_BASE);
  const [catalogueStep, setCatalogueStep] = useState(1);
  const [searchParams, setSearchParams] = useSearchParams();
  const modalParam = searchParams.get('modal');

  const setModalParam = (modal) => {
    const next = new URLSearchParams(searchParams);
    next.set('modal', modal);
    setSearchParams(next);
  };

  const clearModalParam = (modal) => {
    const next = new URLSearchParams(searchParams);
    if (next.get('modal') === modal) {
      next.delete('modal');
      setSearchParams(next, { replace: true });
    }
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all(
      DEFAULT_BOOKS_BASE.map(async (book) => {
        const coverUrl = await fetchCoverUrl(book.title, book.author);
        return { ...book, coverUrl };
      })
    ).then((enriched) => {
      if (!cancelled) setDefaultBooks(enriched);
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (modalParam !== 'panier') setPanierOpen(false);
    if (modalParam !== 'add-to-cart') setOrderingBook(null);
  }, [modalParam]);

  const handleSearch = (query) => {
    if (!query || query.trim().length < 2) {
      reset();
      setHasSearched(false);
      return;
    }
    setCatalogueStep(1);
    setHasSearched(true);
    searchDebounced(query, 350);
  };

  const openBookChoice = (book) => {
    setOrderingBook(book);
    setCatalogueStep(2);
    setModalParam('add-to-cart');
  };

  const displayBooks = hasSearched ? results : defaultBooks;

  const handleRefresh = async () => {
    if (hasSearched) { reset(); setHasSearched(false); }
    setCatalogueStep(1);
    await new Promise(r => setTimeout(r, 800));
  };

  return (
    <>
      {panierOpen && <PanierCheckout onClose={() => { setPanierOpen(false); clearModalParam('panier'); }} />}

      <PullToRefresh onRefresh={handleRefresh}>
        <div>
          <CatalogueStepDots step={catalogueStep} />

          {items.length > 0 && catalogueStep !== 3 && (
            <button
              onClick={() => setCatalogueStep(3)}
              style={{
                position: 'sticky', top: 12, zIndex: 50, width: '100%',
                background: 'linear-gradient(135deg, var(--cta-orange), var(--cta-orange-dark))', color: 'var(--cta-foreground)',
                border: 'none', borderRadius: 16, padding: '13px 18px', cursor: 'pointer',
                fontFamily: "'Inter', sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: 1.6, textTransform: 'uppercase',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                marginBottom: 16, boxShadow: '0 10px 22px rgba(194,65,12,0.22)',
              }}
            >
              <span>{t(items.length > 1 ? 'catalogue_cart_view_plural' : 'catalogue_cart_view', { n: items.length })}</span>
              <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 15, fontWeight: 700 }}>
                {items.reduce((s, i) => s + i.prixVal, 0).toFixed(2)} € →
              </span>
            </button>
          )}

          {confirmation && (
            <ConfirmationBordero
              commandeId={confirmation.commandeId}
              bookTitle={confirmation.bookTitle}
              onClose={() => setConfirmation(null)}
            />
          )}

          {catalogueStep === 1 && (
            <>
              <CatalogueSearchIntro />
              <SectionTitle>{t('catalogue_search_title')}</SectionTitle>
              <SearchBlock onSearch={handleSearch} />

              <SectionTitle>{hasSearched ? t('catalogue_results') : t('catalogue_discovery')}</SectionTitle>

              {loading && (
                <div className="text-center py-8 text-foreground/40 italic font-fell text-[13px]">
                  {t('catalogue_searching')}
                </div>
              )}

              {error && (
                <div style={{
                  background: 'rgba(180,20,20,0.06)',
                  border: '1px dashed #b41414',
                  padding: '12px 16px',
                  marginBottom: 12,
                  display: 'flex', alignItems: 'flex-start', gap: 10,
                }}>
                  <span style={{ fontSize: 18, flexShrink: 0 }}>⚠️</span>
                  <div>
                    <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 10, letterSpacing: 2, textTransform: 'uppercase', color: '#b41414', marginBottom: 3 }}>{t('catalogue_search_error_title')}</div>
                    <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 13, color: 'rgba(26,16,8,0.65)', lineHeight: 1.6 }}>{error}</div>
                  </div>
                </div>
              )}

              {!loading && (
                <div className="pl-0 sm:pl-7">
                  {displayBooks.map((book, i) => (
                    <BookCard
                      key={book.id}
                      book={book}
                      index={i}
                      deliveryPrice={0}
                      showSavings={false}
                      onClick={() => openBookChoice(book)}
                    />
                  ))}
                  {!hasSearched && displayBooks.length === 0 && (
                    <div className="text-center py-8 text-foreground/40 italic font-fell text-[13px]">
                      {t('catalogue_empty_hint')}
                    </div>
                  )}
                  {hasSearched && displayBooks.length === 0 && (
                    <div className="text-center py-8 text-foreground/40 italic font-fell text-[13px]">
                      {t('catalogue_no_results')}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {catalogueStep === 2 && (
            <AddToCartForm
              book={orderingBook}
              onItemAdded={() => setCatalogueStep(3)}
              onClose={() => { setOrderingBook(null); setCatalogueStep(1); clearModalParam('add-to-cart'); }}
            />
          )}

          {catalogueStep === 3 && (
            <CatalogueOrderStep
              onBack={() => setCatalogueStep(1)}
              onPay={() => { setPanierOpen(true); setModalParam('panier'); }}
            />
          )}
        </div>
      </PullToRefresh>
    </>
  );
}