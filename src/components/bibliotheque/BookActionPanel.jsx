import React, { useState } from 'react';
import ReceiptCard from './ReceiptCard';
import CommandeFactureModal from '@/components/etagere/CommandeFactureModal';
import EtiquetteBorderoModal from '@/components/etagere/EtiquetteBorderoModal';
import { formatMoney } from './libraryUtils';
import { useLang } from '@/lib/LangContext';

export default function BookActionPanel({ book, favorite, onToggleFavorite, onClose }) {
  const { t, locale } = useLang();
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [factureOpen, setFactureOpen] = useState(false);
  const [etiquetteOpen, setEtiquetteOpen] = useState(false);
  const shareBook = async () => {
    const text = t('cat_share_text', { title: book.title });
    if (navigator.share) await navigator.share({ title: book.title, text });
    else await navigator.clipboard.writeText(text);
  };
  const actions = [
    { label: t('cat_action_read'), fn: () => setReceiptOpen(false), disabled: true },
    { label: t('cat_action_download'), fn: () => setReceiptOpen(false), disabled: true },
    { label: t('cat_action_view_receipt'), fn: () => setReceiptOpen(v => !v) },
    { label: t('cat_action_invoice'), fn: () => setFactureOpen(true) },
    { label: t('cat_action_shipping_label'), fn: () => setEtiquetteOpen(true) },
    { label: t('cat_action_purchase_details'), fn: () => setReceiptOpen(true) },
    { label: t('cat_action_gift'), fn: shareBook },
    { label: favorite ? t('cat_action_remove_favorite') : t('cat_action_add_favorite'), fn: onToggleFavorite },
  ];
  return (
    <aside className="fixed inset-y-0 right-0 z-[220] w-full max-w-sm overflow-y-auto p-5 shadow-2xl" style={{ background: 'var(--bordero-surface-strong)', color: 'var(--encre)', borderLeft: '1px solid var(--bordero-line-strong)' }}>
      <button type="button" onClick={onClose} aria-label={t('cat_close')} className="absolute right-4 top-4 text-2xl" style={{ color: '#6E1E2E' }}>×</button>
      <div className="bordero-ui mb-3 text-[10px] uppercase tracking-[3px]" style={{ color: 'var(--sepia)' }}>{t('cat_selected_book')}</div>
      <h2 className="bordero-title pr-8 text-2xl" style={{ color: 'var(--bordeaux)' }}>{book.title}</h2>
      <p className="mt-1 text-sm" style={{ color: 'var(--encre-douce)' }}>{book.author}</p>
      <p className="mt-4 border-y py-3 text-sm" style={{ borderColor: 'var(--bordero-line)', color: 'var(--encre)' }}>{t('cat_price_paid_label')} <strong>{formatMoney(book.price, locale)}</strong></p>
      <div className="mt-4 space-y-2">
        {actions.map(action => (
          <button key={action.label} type="button" onClick={action.fn} disabled={action.disabled} className="flex w-full items-center justify-between border px-4 py-3 text-left text-sm transition-colors disabled:opacity-40" style={{ borderColor: 'var(--bordero-line-strong)', background: 'var(--bordero-surface)', color: 'var(--encre)', borderRadius: 'var(--bordero-radius-md)' }}>
            <span>{action.label}</span><span style={{ color: 'var(--encre-douce)' }}>{action.disabled ? t('cat_soon') : '›'}</span>
          </button>
        ))}
      </div>
      {receiptOpen && <ReceiptCard book={book} />}
      {factureOpen && (
        <CommandeFactureModal
          commande={book.raw || book}
          onClose={() => setFactureOpen(false)}
        />
      )}
      {etiquetteOpen && (
        <EtiquetteBorderoModal
          commande={book.raw || book}
          onClose={() => setEtiquetteOpen(false)}
        />
      )}
    </aside>
  );
}
