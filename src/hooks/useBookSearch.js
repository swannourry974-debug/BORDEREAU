import { useState, useCallback, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { runCatalogPipeline } from '@/lib/catalogPipeline';
import { isbnMetadataKeys, mergeIsbnMetadata } from '@/lib/isbnMetadata';

/**
 * Recherche de livres via le pipeline unifié du catalogue :
 * Cultura (catalogue local) + Open Library + Google Books, réconciliés par ISBN.
 */
export function useBookSearch() {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const debounceRef = useRef(null);
  const abortRef = useRef(null);

  const search = useCallback(async (query) => {
    if (!query || query.trim().length < 2) {
      setResults([]);
      setError(null);
      return;
    }

    // Annuler la requête précédente si encore en vol
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();
    const signal = abortRef.current.signal;

    setLoading(true);
    setError(null);

    try {
      const books = await runCatalogPipeline(query.trim(), {
        signal,
        invoke: (...args) => base44.functions.invoke(...args),
      });
      if (signal.aborted) return;
      setResults(books);
      // Format et prix par ISBN : la réponse est fusionnée dès qu'elle arrive,
      // sans bloquer l'affichage de la liste.
      const isbns = isbnMetadataKeys(books);
      if (isbns.length) {
        base44.functions.invoke('enrichBookByIsbn', { isbns })
          .then((response) => {
            if (signal.aborted) return;
            const metadata = response?.data?.results;
            if (metadata) setResults((prev) => mergeIsbnMetadata(prev, metadata));
          })
          .catch(() => {});
      }
    } catch (e) {
      if (signal.aborted || e?.name === 'AbortError') return;
      if (e?.response?.status === 401) {
        base44.auth.redirectToLogin(window.location.pathname + window.location.search);
        return;
      }
      // Message d'erreur lisible par l'utilisateur selon le type de problème
      if (!navigator.onLine) {
        setError('Pas de connexion internet. Vérifiez votre réseau et réessayez.');
      } else if (e.message?.includes('Failed to fetch') || e.message?.includes('NetworkError')) {
        setError('Impossible d’atteindre le catalogue. Réessayez dans quelques secondes.');
      } else {
        setError('Erreur de recherche — réessayez ou modifiez votre recherche.');
      }
      setResults([]);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, []);

  // Recherche avec debounce (évite une requête par touche)
  const searchDebounced = useCallback((query, delay = 400) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!query || query.trim().length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    debounceRef.current = setTimeout(() => search(query), delay);
  }, [search]);

  const reset = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setResults([]);
    setError(null);
    setLoading(false);
  }, []);

  return { results, loading, error, search, searchDebounced, reset };
}
