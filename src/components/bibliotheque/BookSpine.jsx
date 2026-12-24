import React from 'react';
import { motion } from 'framer-motion';
import { getBookPalette, hashString } from './libraryUtils';

const GOLD = '#C8A165';

export default function BookSpine({ book, index, added, selected, onClick }) {
  const palette = book.palette || getBookPalette(book, index);
  const seed = hashString(book.id || book.title || String(index));
  const width = 40 + (seed % 20); // 40 → 59 px
  const height = 118 + (seed % 4) * 12; // 118 → 154 px
  const hasRaisedBands = seed % 3 !== 0;

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={book.title}
      aria-pressed={selected}
      title={book.title}
      initial={added ? { y: 180, rotate: -9, opacity: 0 } : { y: 14, opacity: 0 }}
      animate={{ y: 0, rotate: seed % 2 ? 1.2 : -1, opacity: 1 }}
      whileHover={{ y: -5, rotate: 0 }}
      whileTap={{ y: -1 }}
      transition={{ duration: added ? 0.9 : 0.35, delay: added ? 0.05 : index * 0.04, type: 'spring', stiffness: 90 }}
      className="relative flex shrink-0 items-center justify-center overflow-hidden px-2 pb-4 pt-6 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7BB78]"
      style={{
        width,
        height,
        background: [
          'linear-gradient(90deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.05) 16%, rgba(0,0,0,0.08) 68%, rgba(0,0,0,0.34) 100%)',
          `linear-gradient(180deg, ${palette.light} 0%, ${palette.base} 46%, ${palette.dark} 100%)`,
        ].join(', '),
        color: '#F8EFDD',
        borderRadius: '3px 3px 2px 2px',
        border: selected ? `2px solid ${GOLD}` : '1px solid rgba(245,230,204,0.24)',
        boxShadow: [
          'inset 3px 0 4px rgba(0,0,0,0.28)',
          'inset -2px 0 3px rgba(0,0,0,0.32)',
          'inset 0 1px 0 rgba(255,255,255,0.18)',
          selected
            ? '0 0 0 3px rgba(215,187,120,0.32), 0 14px 22px rgba(0,0,0,0.42)'
            : '0 8px 14px rgba(0,0,0,0.34)',
        ].join(', '),
      }}
    >
      {/* Nerfs du dos */}
      {hasRaisedBands && (
        <>
          <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: '22%', height: 5, background: 'linear-gradient(180deg, rgba(255,255,255,0.16), rgba(0,0,0,0.22))' }} />
          <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: '22%', height: 1, background: 'rgba(0,0,0,0.26)' }} />
          <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: '22%', height: 5, background: 'linear-gradient(180deg, rgba(255,255,255,0.14), rgba(0,0,0,0.22))' }} />
          <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: '22%', height: 1, background: 'rgba(0,0,0,0.26)' }} />
        </>
      )}

      {/* Dorures du dos */}
      <span aria-hidden="true" style={{ position: 'absolute', left: 6, right: 6, top: 9, height: 2, borderRadius: 2, background: GOLD, opacity: 0.85 }} />
      <span aria-hidden="true" style={{ position: 'absolute', left: 10, right: 10, top: 15, height: 1, background: GOLD, opacity: 0.48 }} />
      <span aria-hidden="true" style={{ position: 'absolute', left: 10, right: 10, bottom: 27, height: 1, background: GOLD, opacity: 0.48 }} />
      <span aria-hidden="true" style={{ position: 'absolute', left: 6, right: 6, bottom: 13, height: 2, borderRadius: 2, background: GOLD, opacity: 0.8 }} />

      <span
        className="[writing-mode:vertical-rl] rotate-180 line-clamp-6 text-[11px] font-bold leading-tight tracking-[0.5px]"
        style={{ fontFamily: "'Playfair Display', serif", textShadow: '0 1px 2px rgba(0,0,0,0.45)' }}
      >
        {book.title}
      </span>

      {selected && (
        <span aria-hidden="true" style={{ position: 'absolute', inset: 0, boxShadow: 'inset 0 0 22px rgba(215,187,120,0.34)', pointerEvents: 'none' }} />
      )}
    </motion.button>
  );
}
