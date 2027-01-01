import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import SectionTitle from '@/components/shared/SectionTitle';
import CouponButton from '@/components/shared/CouponButton';
import SearchBlock from '@/components/catalogue/SearchBlock';
import CatalogueSearchIntro from '@/components/catalogue/CatalogueSearchIntro';
import CatalogueStepDots from '@/components/catalogue/CatalogueStepDots';
import BookResultCard from '@/components/catalogue/BookResultCard';
import CarnetSlideshow from '@/components/voyageur/CarnetMissions';
import AddToCartForm from '@/components/catalogue/AddToCartForm';
import PanierCheckout from '@/components/catalogue/PanierCheckout';
import ConfirmationCommande from '@/components/catalogue/ConfirmationCommande';
import { useBookSearch } from '@/hooks/useBookSearch';
import { useCart } from '@/lib/CartContext';
import { useCatalogueSelection } from '@/lib/CatalogueSelectionContext';
import { buildCartItemFromDestination, readLastDestination } from '@/lib/deliveryDestination';
import { useLang } from '@/lib/LangContext';
import { toast } from 'sonner';

// Deux pages distinctes :
//  - /catalogue            : saisie uniquement (titre, auteur, ISBN, voix).
//  - /catalogue/resultats  : liste des résultats pour `?q=…`.
// Le contexte de recherche est porté par l'URL ; la sélection des livres et la
// dernière recherche sont conservées par CatalogueSelectionContext.
const RESULTS_PATH = '/catalogue/resultats';

export default function PanelCatalogue() {
  const { t, locale } = useLang();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isResultsPage = location.pathname.replace(/\/+$/, '') === RESULTS_PATH;
  const query = (searchParams.get('q') || '').trim();
  const modalParam = searchParams.get('modal');
  const { results, loading, error, search, reset } = useBookSearch();
  const { items, addItem } = useCart();
  const { selectedBooks, isSelected, toggleSelection, clearSelection, lastSearchQuery, setLastSearchQuery } = useCatalogueSelection();
  const [orderingBook, setOrderingBook] = useState(null);
  const [orderingSelection, setOrderingSelection] = useState(false);
  const [confirmation, setConfirmation] = useState(null);

  const panierOpen = modalParam === 'panier';

  useEffect(() => {
    if (isResultsPage && query.length >= 2) {
      setLastSearchQuery(query);
      search(query);
    } else {
      reset();
    }
    return () => reset();
  }, [isResultsPage, query, search, reset, setLastSearchQuery]);

  const goToResults = (value) => {
    const clean = String(value || '').trim();
    if (clean.length < 2) return;
    setLastSearchQuery(clean);
    navigate(`${RESULTS_PATH}?q=${encodeURIComponent(clean)}`);
  };

  const goToSearch = (keepQuery = true) => {
    navigate(keepQuery && query ? `/catalogue?q=${encodeURIComponent(query)}` : '/catalogue');
  };

  const openPanier = () => {
    setConfirmation(null);
    const next = new URLSearchParams(searchParams);
    next.set('modal', 'panier');
    setSearchParams(next);
  };

  const closePanier = () => {
    const next = new URLSearchParams(searchParams);
    if (next.get('modal') === 'panier') next.delete('modal');
    setSearchParams(next, { replace: true });
  };

  const closeOrder = () => {
    setOrderingBook(null);
    setOrderingSelection(false);
  };

  const handleItemAdded = () => {
    // La sélection vient d'être ajoutée au panier : on la vide, le panier prend le relais.
    if (orderingSelection) clearSelection();
    closeOrder();
  };

  const handleConfirmed = (payload) => {
    setConfirmation(payload);
    closePanier();
  };

  // Ajout en un geste : réutilise la dernière destination mémorisée.
  // Sans destination connue, la feuille « Où livrer ? » s'ouvre.
  const handleQuickAdd = async (book) => {
    const destination = readLastDestination();
    const item = destination ? buildCartItemFromDestination(book, destination, locale) : null;
    if (!item) {
      setOrderingBook(book);
      return;
    }
    try {
      await addItem(item);
      toast.success(t('cat_toast_added_to_cart', { title: book.title }), {
        description: t('cat_quick_added_desc', { destination: item.adresse }),
        action: { label: t('cat_view_cart'), onClick: openPanier },
      });
    } catch {
      toast.error(t('cat_purchase_error'));
    }
  };

  const selectionCount = selectedBooks.length;
  const selectionLabel = t(selectionCount > 1 ? 'catalogue_selection_count_plural' : 'catalogue_selection_count', { n: selectionCount });
  const cartLabel = t(items.length > 1 ? 'catalogue_cart_view_plural' : 'catalogue_cart_view', { n: items.length });

  return (
    <>
      {confirmation ? (
        <ConfirmationCommande
          commandes={confirmation.commandes}
          total={confirmation.total}
          suiviMode={confirmation.suiviMode}
          onClose={() => setConfirmation(null)}
          onTrack={() => { setConfirmation(null); navigate('/profil'); }}
        />
      ) : panierOpen && (
        <PanierCheckout onClose={closePanier} onConfirmed={handleConfirmed} />
      )}

      <div>
        <CatalogueStepDots step={confirmation || panierOpen ? 3 : (orderingBook || orderingSelection) ? 2 : 1} />

        {items.length > 0 && !panierOpen && (
          <button
            type="button"
            onClick={openPanier}
            style={{
              position: 'sticky', top: 12, zIndex: 50, width: '100%',
              background: 'linear-gradient(135deg, var(--cta-orange), var(--cta-orange-dark))', color: 'var(--cta-foreground)',
              border: 'none', borderRadius: 16, padding: '13px 18px', cursor: 'pointer',
              fontFamily: "'Inter', sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: 1.6, textTransform: 'uppercase',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              marginBottom: 16, boxShadow: '0 10px 22px rgba(194,65,12,0.22)',
            }}
          >
            <span>{cartLabel}</span>
            <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 15, fontWeight: 700 }}>
              {items.reduce((s, i) => s + i.prixVal, 0).toFixed(2)} € →
            </span>
          </button>
        )}

        {orderingBook || orderingSelection ? (
          <AddToCartForm
            book={orderingSelection ? null : orderingBook}
            books={orderingSelection ? selectedBooks : null}
            onItemAdded={handleItemAdded}
            onClose={closeOrder}
          />
        ) : !isResultsPage ? (
          /* PAGE 1 — saisie uniquement */
          <>
            <CatalogueSearchIntro />
            <SectionTitle>{t('catalogue_search_title')}</SectionTitle>
            <SearchBlock initialQuery={query} onSearch={goToResults} />

            {lastSearchQuery && lastSearchQuery !== query && (
              <button
                type="button"
                onClick={() => goToResults(lastSearchQuery)}
                className="mb-4 w-full text-left"
                style={{
                  background: 'transparent', border: '1px dashed var(--bordero-line-strong)', borderRadius: 12,
                  padding: '10px 14px', cursor: 'pointer', fontFamily: "'Inter', sans-serif",
                  fontSize: 11, letterSpacing: 0.6, color: 'var(--bordeaux)',
                }}
              >
                ↺ {t('catalogue_resume_search', { query: lastSearchQuery })}
              </button>
            )}

            {selectionCount > 0 && (
              <div
                className="p-4"
                style={{ background: 'var(--bordero-surface-strong)', border: '1px solid var(--bordero-line)', borderRadius: 'var(--bordero-radius-md)', boxShadow: 'var(--bordero-shadow-paper)' }}
              >
                <div className="font-ui text-[11px] font-bold uppercase tracking-[1.4px]" style={{ color: 'var(--bordeaux)' }}>
                  {selectionLabel}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {lastSearchQuery && (
                    <CouponButton onClick={() => goToResults(lastSearchQuery)}>{t('catalogue_open_selection', { n: selectionCount })}</CouponButton>
                  )}
                  <CouponButton secondary onClick={clearSelection}>{t('catalogue_clear_selection')}</CouponButton>
                </div>
              </div>
            )}
          </>
        ) : (
          /* PAGE 2 — résultats */
          <>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="font-ui text-[10px] font-bold uppercase tracking-[2px]" style={{ color: 'var(--encre-douce)' }}>
                  {t('catalogue_results')}
                </div>
                <h2 className="font-heading text-[24px] font-bold leading-tight" style={{ color: 'var(--bordeaux)' }}>
                  {t('catalogue_results_for', { query })}
                </h2>
                {query.length >= 2 && !loading && !error && (
                  <div className="font-ui text-[11px]" style={{ color: 'var(--encre-douce)' }}>
                    {t(results.length > 1 ? 'catalogue_results_count_plural' : 'catalogue_results_count', { n: results.length })}
                  </div>
                )}
              </div>
              <CouponButton secondary onClick={() => goToSearch(true)}>{t('catalogue_new_search')}</CouponButton>
            </div>

            {query.length < 2 ? (
              <div
                className="p-6 text-center"
                style={{ background: 'var(--bordero-surface-strong)', border: '1px dashed var(--bordero-line-strong)', borderRadius: 'var(--bordero-radius-md)' }}
              >
                <div className="font-heading text-[20px] font-bold" style={{ color: 'var(--bordeaux)' }}>{t('catalogue_no_query_title')}</div>
                <p className="font-body mt-2 text-[15px]" style={{ color: 'var(--encre-douce)' }}>{t('catalogue_no_query_desc')}</p>
                <div className="mt-4 flex justify-center">
                  <CouponButton onClick={() => goToSearch(false)}>{t('catalogue_start_search')}</CouponButton>
                </div>
              </div>
            ) : (
              <>
                {loading && (
                  <div className="text-center py-8 text-foreground/40 italic font-fell text-[13px]">{t('catalogue_searching')}</div>
                )}

                {error && (
                  <div style={{
                    background: 'rgba(180,20,20,0.06)', border: '1px dashed #b41414', padding: '12px 16px', marginBottom: 12,
                    display: 'flex', alignItems: 'flex-start', gap: 10,
                  }}>
                    <span style={{ fontSize: 18, flexShrink: 0 }}>⚠️</span>
                    <div>
                      <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 10, letterSpacing: 2, textTransform: 'uppercase', color: '#b41414', marginBottom: 3 }}>{t('catalogue_search_error_title')}</div>
                      <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 13, color: 'rgba(26,16,8,0.65)', lineHeight: 1.6 }}>{error}</div>
                    </div>
                  </div>
                )}

                {!loading && !error && (
                  <>
                    {results.length > 0 && (
                      <div className="mb-3 font-ui text-[11px]" style={{ color: 'var(--encre-douce)' }}>
                        {t('catalogue_selection_hint_v2')}
                      </div>
                    )}
                    <CarnetSlideshow
                      items={results.map((book) => ({ key: book.id || `${book.isbn || ''}-${book.title}`, book }))}
                      renderItem={(item, index, compact) => (
                        <BookResultCard
                          book={item.book}
                          index={index}
                          compact={compact}
                          selected={isSelected(item.book)}
                          onToggleSelect={toggleSelection}
                          onQuickAdd={handleQuickAdd}
                          onOrder={() => setOrderingBook(item.book)}
                        />
                      )}
                      emptyText={t('catalogue_no_results')}
                      totalLabel={t(results.length > 1 ? 'catalogue_results_count_plural' : 'catalogue_results_count', { n: results.length })}
                      resetKey={`${query}|${results.length}`}
                    />
                  </>
                )}

                {selectionCount > 0 && (
                  <div
                    className="sticky bottom-3 z-40 mt-4 flex flex-wrap items-center justify-between gap-3 p-4"
                    style={{ background: 'var(--bordeaux-dark)', color: 'var(--creme)', borderRadius: 16, boxShadow: '0 12px 24px rgba(75,18,32,0.25)' }}
                  >
                    <div>
                      <div className="font-ui text-[11px] font-bold uppercase tracking-[1.6px]">{selectionLabel}</div>
                      <button
                        type="button"
                        onClick={clearSelection}
                        className="font-ui mt-1 text-[10px] underline"
                        style={{ background: 'transparent', border: 'none', color: 'var(--or-clair)', cursor: 'pointer' }}
                      >
                        {t('catalogue_clear_selection')}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOrderingSelection(true)}
                      style={{
                        background: 'var(--or-clair)', color: 'var(--bordeaux-dark)', border: 'none', borderRadius: 12,
                        padding: '11px 16px', fontFamily: "'Inter', sans-serif", fontSize: 11, fontWeight: 700,
                        letterSpacing: 1.2, textTransform: 'uppercase', cursor: 'pointer',
                      }}
                    >
                      {t('catalogue_add_selection_to_cart')}
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </>
  );
}
