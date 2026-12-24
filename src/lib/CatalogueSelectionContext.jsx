import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';

// Sélection persistante du catalogue : les livres cochés dans les résultats
// restent sélectionnés quand on revient à la recherche, qu'on recharge la page
// ou qu'on ouvre le panier. Le contexte de recherche (dernière requête) est
// conservé avec la sélection.
const CatalogueSelectionContext = createContext(null);

const storageKey = (email) => `bordero_catalogue_selection_${email || 'invite'}`;

export const selectionBookKey = (book) => book?.isbnKey || book?.isbn || book?.id || book?.title || '';

export function CatalogueSelectionProvider({ children }) {
  const [selectedBooks, setSelectedBooks] = useState([]);
  const [lastSearchQuery, setLastSearchQuery] = useState('');
  const [storageId, setStorageId] = useState(null);
  const hydratedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    base44.auth.me().then((user) => {
      if (cancelled) return;
      const id = user?.email || 'invite';
      let savedBooks = [];
      let savedQuery = '';
      try {
        const raw = localStorage.getItem(storageKey(id));
        const parsed = raw ? JSON.parse(raw) : null;
        if (Array.isArray(parsed?.books)) savedBooks = parsed.books;
        if (typeof parsed?.lastQuery === 'string') savedQuery = parsed.lastQuery;
      } catch {
        /* stockage indisponible : la sélection reste en mémoire */
      }
      setStorageId(id);
      // Une sélection déjà cochée avant la fin du chargement n'est pas écrasée.
      setSelectedBooks((current) => {
        if (!current.length) return savedBooks;
        const keys = new Set(current.map(selectionBookKey));
        return [...savedBooks.filter((book) => !keys.has(selectionBookKey(book))), ...current];
      });
      if (savedQuery) setLastSearchQuery((current) => current || savedQuery);
      hydratedRef.current = true;
    }).catch(() => {
      if (!cancelled) hydratedRef.current = true;
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!hydratedRef.current || !storageId) return;
    try {
      localStorage.setItem(storageKey(storageId), JSON.stringify({ books: selectedBooks, lastQuery: lastSearchQuery }));
    } catch {
      /* stockage indisponible */
    }
  }, [selectedBooks, lastSearchQuery, storageId]);

  const value = useMemo(() => {
    const isSelected = (book) => {
      const key = selectionBookKey(book);
      return Boolean(key) && selectedBooks.some((item) => selectionBookKey(item) === key);
    };
    const toggleSelection = (book) => {
      const key = selectionBookKey(book);
      if (!key) return;
      setSelectedBooks((prev) => (
        prev.some((item) => selectionBookKey(item) === key)
          ? prev.filter((item) => selectionBookKey(item) !== key)
          : [...prev, book]
      ));
    };
    const removeSelection = (book) => {
      const key = selectionBookKey(book);
      setSelectedBooks((prev) => prev.filter((item) => selectionBookKey(item) !== key));
    };
    const clearSelection = () => setSelectedBooks([]);
    return {
      selectedBooks,
      isSelected,
      toggleSelection,
      removeSelection,
      clearSelection,
      lastSearchQuery,
      setLastSearchQuery,
    };
  }, [selectedBooks, lastSearchQuery]);

  return (
    <CatalogueSelectionContext.Provider value={value}>
      {children}
    </CatalogueSelectionContext.Provider>
  );
}

export function useCatalogueSelection() {
  return useContext(CatalogueSelectionContext);
}
