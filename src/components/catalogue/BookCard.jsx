import React from 'react';
import { motion } from 'framer-motion';
import BookSavingsBadge from '@/components/catalogue/BookSavingsBadge';
import { useLang } from '@/lib/LangContext';

const COVER_COLORS = [
  'bg-gradient-to-br from-bordeaux to-bordeaux-dark',
  'bg-gradient-to-br from-[#1a3a5c] to-[#0d2240]',
  'bg-gradient-to-br from-[#2d5a27] to-[#1a3a18]',
  'bg-gradient-to-br from-[#7a4a1a] to-[#4a2a08]',
];

export default function BookCard({
  book,
  index,
  onClick,
  destination = undefined,
  deliveryPrice = 0,
  showSavings = false,
  selected = false,
  onToggleSelect = undefined,
  onQuickAdd = undefined,
}) {
  const { t } = useLang();
  const coverClass = COVER_COLORS[index % COVER_COLORS.length];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, duration: 0.35 }}
      onClick={onClick}
      className="mb-3 flex cursor-pointer items-center gap-4 p-4 transition-transform hover:-translate-y-[1px]"
      style={{
        background: 'var(--bordero-surface-strong)',
        border: '1px solid var(--bordero-line)',
        borderRadius: 'var(--bordero-radius-md)',
        boxShadow: 'var(--bordero-shadow-paper)',
      }}
    >
      <div
        className={`flex h-[80px] w-[56px] shrink-0 items-end justify-center overflow-hidden ${book.coverUrl ? '' : coverClass}`}
        style={{ borderRadius: 8 }}
      >
        {book.coverUrl ? (
          <img src={book.coverUrl} alt={book.title} className="h-full w-full object-cover" />
        ) : (
          <span className="font-ui px-1 pb-2 text-[8px] uppercase tracking-[1px] text-creme/80">
            {book.coverText}
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="font-heading line-clamp-2 text-[18px] font-bold leading-tight" style={{ color: 'var(--encre)' }}>
          {book.title}
        </div>
        <div className="font-ui mt-0.5 text-[12px]" style={{ color: 'var(--encre-douce)' }}>
          {book.author}
        </div>
        {(book.isbn || book.pages) && (
          <div className="font-ui mt-1 text-[9px] uppercase tracking-[1px]" style={{ color: 'var(--encre-douce)' }}>
            {book.isbn ? `ISBN ${book.isbn}` : ''}{book.isbn && book.pages ? ' · ' : ''}{book.pages ? t('cat_pages_count', { n: book.pages }) : ''}
          </div>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span
            className="font-ui text-[11px] font-bold uppercase tracking-[1.2px]"
            style={{ padding: '3px 9px', borderRadius: 999, border: '1px solid var(--bordero-line-strong)', color: 'var(--bordeaux)' }}
          >
            {book.price}
          </span>
          {!showSavings && book.availability && (
            <span className="font-ui text-[9px] uppercase tracking-[1.2px]" style={{ color: '#3F6B4A' }}>
              {book.availability}
            </span>
          )}
        </div>
        {showSavings && <BookSavingsBadge destination={destination} price={deliveryPrice} />}
      </div>

      {(onQuickAdd || onToggleSelect) && (
        <div className="flex shrink-0 flex-col items-end gap-2 self-start">
          {onQuickAdd && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onQuickAdd(book); }}
              aria-label={`${t('cat_quick_add')} ${book.title}`}
              className="font-ui text-[10px] font-bold uppercase tracking-[1px]"
              style={{
                padding: '8px 12px', borderRadius: 999, cursor: 'pointer', whiteSpace: 'nowrap',
                border: '1.5px solid var(--bordeaux)', background: 'var(--bordeaux)', color: 'var(--creme)',
              }}
            >
              + {t('cat_quick_add')}
            </button>
          )}
          {onToggleSelect && (
            <button
              type="button"
              aria-pressed={selected}
              aria-label={selected ? t('catalogue_selected_book') : t('catalogue_select_book')}
              onClick={(e) => { e.stopPropagation(); onToggleSelect(book); }}
              className="font-ui text-[10px] font-bold uppercase tracking-[1px]"
              style={{
                padding: '7px 10px', borderRadius: 999, cursor: 'pointer', whiteSpace: 'nowrap',
                border: selected ? '1.5px solid var(--bordeaux)' : '1.5px dashed var(--bordero-line-strong)',
                background: selected ? 'var(--bordeaux)' : 'transparent',
                color: selected ? 'var(--creme)' : 'var(--bordeaux)',
              }}
            >
              {selected ? `✓ ${t('catalogue_selected_book')}` : `+ ${t('catalogue_select_book')}`}
            </button>
          )}
        </div>
      )}
    </motion.div>
  );
}
