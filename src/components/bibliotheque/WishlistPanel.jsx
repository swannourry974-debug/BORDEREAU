import React, { useState } from 'react';
import { formatMoney } from './libraryUtils';

const PAPER = {
  background: 'var(--bordero-surface-strong)',
  border: '1px solid var(--bordero-line)',
  borderRadius: 'var(--bordero-radius-md)',
  boxShadow: 'var(--bordero-shadow-paper)',
};

const EYEBROW = {
  fontFamily: "'Inter', sans-serif",
  fontSize: 9,
  fontWeight: 800,
  letterSpacing: '0.22em',
  textTransform: 'uppercase',
  color: 'var(--encre-douce)',
};

export default function WishlistPanel({ items, onAdd, onDelete, onImport }) {
  const [sort, setSort] = useState('popularite');
  const [form, setForm] = useState({ title: '', author: '', price: '' });
  const sorted = [...items].sort((a, b) => {
    if (sort === 'prix') return (a.price || 0) - (b.price || 0);
    if (sort === 'auteur') return (a.author || '').localeCompare(b.author || '');
    return (b.popularity || 0) - (a.popularity || 0);
  });
  const submit = () => {
    if (!form.title.trim()) return;
    onAdd({ ...form, price: Number(form.price) || 0, popularity: Math.floor(60 + Math.random() * 40) });
    setForm({ title: '', author: '', price: '' });
  };
  return (
    <div className="mb-2">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div style={EYEBROW}>Carnet d’envies</div>
          <h2 className="bordero-title mt-1 text-xl" style={{ color: 'var(--bordeaux)', lineHeight: 1.1 }}>Wishlist Bordero</h2>
          <p className="bordero-copy mt-1 text-sm">{items.length} livre{items.length > 1 ? 's' : ''} en attente d’embarquement</p>
        </div>
        <div>
          <label htmlFor="wishlist-sort" style={{ ...EYEBROW, display: 'block', marginBottom: 4 }}>Trier par</label>
          <select
            id="wishlist-sort"
            value={sort}
            onChange={e => setSort(e.target.value)}
            className="bordero-input px-3"
            style={{ width: 'auto', minWidth: 150, fontSize: 12 }}
          >
            <option value="popularite">Popularité</option><option value="prix">Prix</option><option value="auteur">Auteur</option>
          </select>
        </div>
      </div>

      <div className="mb-4" style={{ ...PAPER, padding: 16 }}>
        <div style={{ ...EYEBROW, marginBottom: 10 }}>Ajouter une envie</div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
          <input
            value={form.title}
            onChange={e => setForm({ ...form, title: e.target.value })}
            placeholder="Titre"
            aria-label="Titre du livre"
            className="bordero-input px-3 sm:col-span-2"
            style={{ fontSize: 13 }}
          />
          <input
            value={form.author}
            onChange={e => setForm({ ...form, author: e.target.value })}
            placeholder="Auteur"
            aria-label="Auteur du livre"
            className="bordero-input px-3"
            style={{ fontSize: 13 }}
          />
          <input
            value={form.price}
            onChange={e => setForm({ ...form, price: e.target.value })}
            placeholder="Prix"
            aria-label="Prix indicatif"
            type="number"
            className="bordero-input px-3"
            style={{ fontSize: 13 }}
          />
        </div>
        <button type="button" onClick={submit} className="bordero-action-primary mt-3 w-full py-3 text-xs">
          Ajouter à ma wishlist
        </button>
      </div>

      {items.length === 0 ? (
        <div className="bordero-note" style={{ textAlign: 'center' }}>
          ★ Votre liste d’envies est vide — ajoutez un titre, ou importez les livres repérés au catalogue.
        </div>
      ) : (
        <div className="space-y-2">
          {sorted.map((item, index) => (
            <div
              key={item.id}
              className="flex items-center gap-3"
              style={{ ...PAPER, padding: '12px 14px' }}
            >
              <span
                aria-hidden="true"
                className="bordero-title shrink-0"
                style={{
                  width: 28,
                  fontSize: 15,
                  fontWeight: 700,
                  color: 'var(--sepia)',
                  textAlign: 'center',
                  borderRight: '1px dashed var(--bordero-line-strong)',
                  paddingRight: 8,
                }}
              >
                {String(index + 1).padStart(2, '0')}
              </span>
              <div className="min-w-0 flex-1">
                <div className="bordero-title text-sm" style={{ color: 'var(--encre)' }}>{item.title}</div>
                <div className="bordero-ui mt-0.5 text-[11px]" style={{ color: 'var(--encre-douce)' }}>
                  {item.author || 'Auteur inconnu'}
                </div>
              </div>
              <span
                className="bordero-ui shrink-0 text-[11px] font-bold uppercase"
                style={{
                  padding: '3px 9px',
                  borderRadius: 999,
                  border: '1px solid var(--bordero-line-strong)',
                  color: 'var(--bordeaux)',
                }}
              >
                {formatMoney(item.price)}
              </span>
              <button
                type="button"
                onClick={() => onDelete(item)}
                aria-label={`Retirer ${item.title} de la wishlist`}
                className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center text-lg"
                style={{ background: 'transparent', border: 'none', color: 'var(--bordeaux)', cursor: 'pointer' }}
              >
                ♡
              </button>
            </div>
          ))}
        </div>
      )}

      {items.length > 0 && (
        <button type="button" onClick={() => onImport(sorted)} className="bordero-action-secondary mt-4 w-full py-3 text-xs">
          Importer sur Bordero
        </button>
      )}
    </div>
  );
}
