import React from 'react';
import BookSpine from './BookSpine';
import { chunkBooks } from './libraryUtils';
import { useLang } from '@/lib/LangContext';

const WOOD = 'linear-gradient(180deg, #4C362B 0%, #3B2A23 38%, #33241E 72%, #2A1D18 100%)';
const GRAIN = [
  'repeating-linear-gradient(90deg, rgba(243,232,210,0.07) 0 1px, transparent 1px 11px)',
  'repeating-linear-gradient(90deg, rgba(26,16,8,0.20) 0 2px, transparent 2px 27px)',
].join(', ');

export default function WoodenShelf({ books, selectedId, addedBookId, onSelect }) {
  const { t } = useLang();
  const rows = chunkBooks(books, 5);
  return (
    <div
      className="relative"
      style={{
        background: WOOD,
        border: '1px solid rgba(215,187,120,0.34)',
        borderRadius: 'var(--bordero-radius-md)',
        boxShadow: 'var(--bordero-shadow-soft), inset 0 1px 0 rgba(243,232,210,0.14)',
        padding: '12px 12px 4px',
        overflow: 'hidden',
      }}
    >
      {/* Veines du bois */}
      <span
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0, background: GRAIN, opacity: 0.55, pointerEvents: 'none' }}
      />

      {/* Plaque laiton */}
      <div
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          margin: '2px 2px 14px',
          padding: '7px 12px',
          background: 'linear-gradient(180deg, #E7D1A0 0%, #C7A15A 55%, #B08A45 100%)',
          border: '1px solid rgba(59,42,35,0.45)',
          borderRadius: 8,
          boxShadow: 'inset 0 1px 0 rgba(255,248,234,0.6), 0 2px 6px rgba(26,16,8,0.32)',
        }}
      >
        <span
          style={{
            fontFamily: "'Inter', sans-serif",
            fontSize: 9,
            fontWeight: 800,
            letterSpacing: '0.24em',
            textTransform: 'uppercase',
            color: '#3B2A23',
          }}
        >
          {t('cat_shelf_label')}
        </span>
        <span
          style={{
            fontFamily: "'Inter', sans-serif",
            fontSize: 9,
            fontWeight: 700,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: 'rgba(59,42,35,0.72)',
          }}
        >
          {t(books.length > 1 ? 'cat_books_label_plural' : 'cat_books_label', { n: books.length })}
        </span>
      </div>

      {rows.map((row, rowIndex) => (
        <div key={rowIndex} className="relative" style={{ marginBottom: rowIndex === rows.length - 1 ? 2 : 18 }}>
          {/* Fond de niche */}
          <div
            className="flex min-h-[184px] items-end gap-2 px-3 pb-1 pt-5 sm:gap-3"
            style={{
              position: 'relative',
              background: 'linear-gradient(180deg, #241813 0%, #2F211A 62%, #382820 100%)',
              borderRadius: '6px 6px 0 0',
              boxShadow: 'inset 0 12px 24px rgba(0,0,0,0.45), inset 0 -2px 0 rgba(215,187,120,0.18)',
            }}
          >
            {row.length === 0 ? (
              <div
                className="bordero-copy w-full pb-14 text-center text-sm"
                style={{ color: 'rgba(243,232,210,0.6)', fontStyle: 'italic' }}
              >
                {t('cat_shelf_placeholder')}
              </div>
            ) : row.map((book, index) => (
              <BookSpine
                key={book.id}
                book={book}
                index={rowIndex * 5 + index}
                selected={selectedId === book.id}
                added={addedBookId === book.id}
                onClick={() => onSelect(book)}
              />
            ))}
          </div>

          {/* Planche */}
          <div
            aria-hidden="true"
            style={{
              height: 16,
              background: 'linear-gradient(180deg, #6A4C3A 0%, #4A3428 42%, #33241D 100%)',
              borderTop: '2px solid var(--sepia)',
              borderRadius: '0 0 6px 6px',
              boxShadow: '0 8px 16px rgba(0,0,0,0.45), inset 0 -1px 0 rgba(243,232,210,0.10)',
            }}
          />
        </div>
      ))}
    </div>
  );
}
