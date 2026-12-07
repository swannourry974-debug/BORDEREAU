import React from 'react';
import { formatDate, formatMoney } from './libraryUtils';

const PAPER = {
  background: 'var(--bordero-surface)',
  border: '1px dashed var(--bordero-line-strong)',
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

const ROW = {
  display: 'flex',
  justifyContent: 'space-between',
  gap: 12,
  padding: '7px 0',
  borderBottom: '1px dashed rgba(110,30,46,0.16)',
  fontFamily: "'Cormorant Garamond', serif",
  fontSize: 14,
  color: 'var(--encre-douce)',
};

export default function ReceiptCard({ book }) {
  const reference = book.orderNumber || '—';
  const subject = encodeURIComponent(`Facture Bordero ${reference} — ${book.title}`);
  const body = encodeURIComponent([
    'Bonjour,',
    '',
    'Voici le récapitulatif de ma commande Bordero.',
    '',
    `Livre : ${book.title}${book.author ? ` — ${book.author}` : ''}`,
    `N° de commande : ${reference}`,
    `Date d’achat : ${formatDate(book.date)}`,
    `Prix payé : ${formatMoney(book.price)}`,
    `Moyen de paiement : ${book.paymentMethod || '—'}`,
    '',
    'Merci,',
  ].join('\n'));

  return (
    <div style={{ ...PAPER, padding: 16, marginTop: 16 }}>
      <div style={EYEBROW}>Justificatif d’achat</div>
      <div className="bordero-title" style={{ fontSize: 18, margin: '4px 0 10px' }}>Reçu d’achat</div>

      <div style={ROW}><span>Livre</span><strong style={{ color: 'var(--encre)', textAlign: 'right' }}>{book.title}</strong></div>
      <div style={ROW}><span>Date d’achat</span><strong style={{ color: 'var(--encre)' }}>{formatDate(book.date)}</strong></div>
      <div style={ROW}><span>Prix payé</span><strong style={{ color: 'var(--encre)' }}>{formatMoney(book.price)}</strong></div>
      <div style={ROW}><span>N° de commande</span><strong style={{ color: 'var(--encre)' }}>{reference}</strong></div>
      <div style={{ ...ROW, borderBottom: 'none' }}><span>Moyen de paiement</span><strong style={{ color: 'var(--encre)' }}>{book.paymentMethod || '—'}</strong></div>

      <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
        <a
          href={`mailto:?subject=${subject}&body=${body}`}
          className="bordero-action-primary w-full py-3 text-xs"
          style={{ textDecoration: 'none' }}
        >
          Envoyer la facture
        </a>
        <button type="button" onClick={() => window.print()} className="bordero-action-secondary w-full py-3 text-xs">
          Télécharger le PDF
        </button>
      </div>
    </div>
  );
}
