import React from 'react';
import { motion } from 'framer-motion';

const GOLD = '#C8A165';

export default function BookSpine({ book, index, added, selected, onClick }) {
  const height = 118 + ((book.title?.length || 8) % 4) * 14;
  const width = 56 + (index % 3) * 8;
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={book.title}
      aria-pressed={selected}
      initial={added ? { y: 180, rotate: -9, opacity: 0 } : { y: 14, opacity: 0 }}
      animate={{ y: 0, rotate: index % 2 ? 1.2 : -1, opacity: 1 }}
      whileHover={{ y: -5, rotate: 0 }}
      whileTap={{ y: -1 }}
      transition={{ duration: added ? 0.9 : 0.35, delay: added ? 0.05 : index * 0.04, type: 'spring', stiffness: 90 }}
      className="relative flex items-center justify-center overflow-hidden px-2 pb-4 pt-6 text-left"
      style={{
        width,
        height,
        background: `linear-gradient(90deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.04) 14%, rgba(0,0,0,0.10) 70%, rgba(0,0,0,0.30) 100%), ${book.color}`,
        color: '#F5E6CC',
        border: selected ? `2px solid ${GOLD}` : '1px solid rgba(245,230,204,0.22)',
        boxShadow: selected
          ? '0 0 0 3px rgba(215,187,120,0.30), 0 12px 20px rgba(0,0,0,0.40)'
          : '0 8px 14px rgba(0,0,0,0.32)',
      }}
    >
      {/* Dorures du dos */}
      <span aria-hidden="true" style={{ position: 'absolute', left: 6, right: 6, top: 9, height: 2, borderRadius: 2, background: GOLD, opacity: 0.85 }} />
      <span aria-hidden="true" style={{ position: 'absolute', left: 10, right: 10, top: 15, height: 1, background: GOLD, opacity: 0.45 }} />
      <span aria-hidden="true" style={{ position: 'absolute', left: 10, right: 10, bottom: 27, height: 1, background: GOLD, opacity: 0.45 }} />
      <span aria-hidden="true" style={{ position: 'absolute', left: 6, right: 6, bottom: 13, height: 2, borderRadius: 2, background: GOLD, opacity: 0.8 }} />

      <span
        className="[writing-mode:vertical-rl] rotate-180 text-[11px] font-bold leading-tight tracking-[0.5px] line-clamp-6"
        style={{ fontFamily: "'Playfair Display', serif" }}
      >
        {book.title}
      </span>

      {selected && (
        <span aria-hidden="true" style={{ position: 'absolute', inset: 0, boxShadow: 'inset 0 0 22px rgba(215,187,120,0.30)', pointerEvents: 'none' }} />
      )}
    </motion.button>
  );
}
