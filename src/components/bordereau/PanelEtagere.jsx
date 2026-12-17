import React, { useEffect, useMemo, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import BibliothequeHeroStats from '@/components/bibliotheque/BibliothequeHeroStats';
import WoodenShelf from '@/components/bibliotheque/WoodenShelf';
import BookActionPanel from '@/components/bibliotheque/BookActionPanel';
import WishlistPanel from '@/components/bibliotheque/WishlistPanel';
import BadgeProgressPanel from '@/components/bibliotheque/BadgeProgressPanel';
import AddedBookToast from '@/components/bibliotheque/AddedBookToast';
import LibrarySegmentedTabs from '@/components/bibliotheque/LibrarySegmentedTabs';
import { bookFromCommande, getReaderLevel } from '@/components/bibliotheque/libraryUtils';
import { useLang } from '@/lib/LangContext';

export default function PanelEtagere({ initialTab = 'bibliotheque' }) {
  const { t } = useLang();
  const [user, setUser] = useState(null);
  const [commandes, setCommandes] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [selectedBook, setSelectedBook] = useState(null);
  const [tab, setTab] = useState(initialTab);
  const [favorites, setFavorites] = useState([]);
  const [addedBookId, setAddedBookId] = useState(null);
  const [toastVisible, setToastVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const previousCount = useRef(null);

  useEffect(() => setTab(initialTab), [initialTab]);

  const loadCommandes = async () => {
    const u = user || await base44.auth.me();
    setUser(u);
    const data = await base44.entities.Commande.filter({
      $or: [{ lecteur_email: u.email }, { created_by_id: u.id }, { created_by: u.email }],
    }, '-created_date', 100);
    if (previousCount.current !== null && data.length > previousCount.current) {
      setAddedBookId(data[0]?.id);
      setToastVisible(true);
      setTimeout(() => setToastVisible(false), 2600);
    }
    previousCount.current = data.length;
    setCommandes(data || []);
    setLoading(false);
  };

  const loadWishlist = async (u = user) => {
    if (!u) return;
    const data = await base44.entities.WishlistItem.filter({ user_email: u.email }, '-created_date', 100);
    setWishlist(data || []);
  };

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      setUser(u);
      const saved = localStorage.getItem(`bordero_favorites_${u.email}`);
      setFavorites(saved ? JSON.parse(saved) : []);
      await Promise.all([loadCommandes(), loadWishlist(u)]);
    }).catch(() => setLoading(false));
    const unsubscribe = base44.entities.Commande.subscribe(() => loadCommandes().catch(() => {}));
    return () => { if (typeof unsubscribe === 'function') unsubscribe(); };
  }, []);

  useEffect(() => {
    if (user) localStorage.setItem(`bordero_favorites_${user.email}`, JSON.stringify(favorites));
  }, [favorites, user]);

  const books = useMemo(() => commandes.map((commande, index) => bookFromCommande(commande, index, t)), [commandes, t]);
  const favoriteBooks = books.filter(book => favorites.includes(book.id));
  const readCount = commandes.filter(c => ['livree', 'au_relais'].includes(c.statut)).length;
  const level = getReaderLevel(books.length);

  const toggleFavorite = (bookId) => {
    setFavorites(prev => prev.includes(bookId) ? prev.filter(id => id !== bookId) : [...prev, bookId]);
  };

  const addWishlist = async (item) => {
    const created = await base44.entities.WishlistItem.create({ ...item, user_email: user.email });
    setWishlist(prev => [created, ...prev]);
  };

  const deleteWishlist = async (item) => {
    await base44.entities.WishlistItem.delete(item.id);
    setWishlist(prev => prev.filter(w => w.id !== item.id));
  };

  const importWishlist = async (items) => {
    const created = await base44.entities.Commande.bulkCreate(items.map(item => ({
      lecteur_email: user.email,
      livre_titre: item.title,
      livre_auteur: item.author || '',
      livre_type: 'Poche',
      zone_nom: 'Bibliothèque Vivante',
      mode_livraison: 'express',
      montant_paye: item.price || 0,
      suivi_facturation_mode: 'application',
      suivi_active: true,
      facture_reference: `BORD-${Date.now()}-${item.id.slice(0, 4)}`,
      facture_emise_le: new Date().toISOString(),
    })));
    await Promise.all(items.map(item => base44.entities.WishlistItem.delete(item.id)));
    setWishlist([]);
    setCommandes(prev => [...created, ...prev]);
    setAddedBookId(created?.[0]?.id);
    setToastVisible(true);
    setTab('bibliotheque');
    setTimeout(() => setToastVisible(false), 2600);
  };

  if (loading) return (
    <div
      className="bordero-copy"
      style={{
        margin: '8px 0',
        padding: 'clamp(24px, 5vw, 44px)',
        textAlign: 'center',
        background: 'var(--bordero-surface-strong)',
        border: '1px dashed var(--bordero-line-strong)',
        borderRadius: 'var(--bordero-radius-md)',
        boxShadow: 'var(--bordero-shadow-paper)',
      }}
    >
      {t('cat_library_loading')}
    </div>
  );

  const visibleBooks = tab === 'favoris' ? favoriteBooks : books;

  return (
    <div>
      <AddedBookToast visible={toastVisible} />
      {selectedBook && <BookActionPanel book={selectedBook} favorite={favorites.includes(selectedBook.id)} onToggleFavorite={() => toggleFavorite(selectedBook.id)} onClose={() => setSelectedBook(null)} />}
      <BibliothequeHeroStats owned={books.length} read={readCount} favorites={favorites.length} level={t(level.currentKey || 'cat_badge_curious')} />
      <LibrarySegmentedTabs active={tab} onChange={setTab} />
      {tab === 'wishlist' ? (
        <WishlistPanel items={wishlist} onAdd={addWishlist} onDelete={deleteWishlist} onImport={importWishlist} />
      ) : books.length === 0 && tab === 'bibliotheque' ? (
        <div
          style={{
            margin: '8px 0',
            padding: 'clamp(24px, 5vw, 44px)',
            textAlign: 'center',
            background: 'var(--bordero-surface-strong)',
            border: '1px dashed var(--bordero-line-strong)',
            borderRadius: 'var(--bordero-radius-md)',
            boxShadow: 'var(--bordero-shadow-paper)',
          }}
        >
          <div style={{ fontSize: 52, marginBottom: 12 }}>📚</div>
          <div className="bordero-title" style={{ fontSize: 20, color: 'var(--bordeaux)', marginBottom: 8 }}>
            {t('cat_shelf_empty')}
          </div>
          <div className="bordero-copy" style={{ fontSize: 14, marginBottom: 24 }}>
            {t('cat_shelf_empty_desc')}
          </div>
          <a href="/catalogue" className="bordero-action-primary" style={{ display: 'inline-flex', padding: '10px 24px', textDecoration: 'none', fontSize: 11 }}>
            {t('cat_browse_catalog')}
          </a>
        </div>
      ) : (
        <WoodenShelf books={visibleBooks} selectedId={selectedBook?.id} addedBookId={addedBookId} onSelect={setSelectedBook} />
      )}
      {tab === 'favoris' && favoriteBooks.length === 0 && (
        <div className="bordero-note" style={{ textAlign: 'center', marginTop: 12 }}>
          {t('cat_favorites_hint')}
        </div>
      )}
      <BadgeProgressPanel count={books.length} />
    </div>
  );
}
