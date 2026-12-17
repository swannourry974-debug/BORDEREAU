import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLang } from '@/lib/LangContext';

export default function AddedBookToast({ visible }) {
  const { t } = useLang();
  return (
    <AnimatePresence>
      {visible && (
        <motion.div initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} className="fixed left-1/2 bottom-24 z-[260] -translate-x-1/2 border px-5 py-3 shadow-2xl text-sm font-bold" style={{ background: 'var(--bordeaux)', color: 'var(--creme)', borderColor: 'var(--sepia)', borderRadius: 'var(--bordero-radius-md)' }}>
          {t('cat_book_added_toast')}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
