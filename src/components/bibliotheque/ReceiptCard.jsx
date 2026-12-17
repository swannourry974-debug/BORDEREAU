import React from 'react';
import { formatDate, formatMoney } from './libraryUtils';
import { useLang } from '@/lib/LangContext';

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
  const { t, locale } = useLang();
  const reference = book.orderNumber || '—';
  const dateLabel = formatDate(book.date, t, locale);
  const subject = encodeURIComponent(t('cat_mail_subject', { ref: reference, title: book.title }));
  const body = encodeURIComponent([
    t('cat_mail_hello'),
    '',
    t('cat_mail_intro'),
    '',
    t('cat_mail_book_line', { title: `${book.title}${book.author ? ` — ${book.author}` : ''}` }),
    t('cat_mail_order_line', { ref: reference }),
    t('cat_mail_date_line', { date: dateLabel }),
    t('cat_mail_price_line', { price: formatMoney(book.price, locale) }),
    t('cat_mail_payment_line', { method: book.paymentMethod || '—' }),
    '',
    t('cat_mail_thanks'),
  ].join('\n'));

  return (
    <div style={{ ...PAPER, padding: 16, marginTop: 16 }}>
      <div style={EYEBROW}>{t('cat_receipt_eyebrow')}</div>
      <div className="bordero-title" style={{ fontSize: 18, margin: '4px 0 10px' }}>{t('cat_receipt_title')}</div>

      <div style={ROW}><span>{t('cat_receipt_book')}</span><strong style={{ color: 'var(--encre)', textAlign: 'right' }}>{book.title}</strong></div>
      <div style={ROW}><span>{t('cat_receipt_date')}</span><strong style={{ color: 'var(--encre)' }}>{dateLabel}</strong></div>
      <div style={ROW}><span>{t('cat_receipt_price')}</span><strong style={{ color: 'var(--encre)' }}>{formatMoney(book.price, locale)}</strong></div>
      <div style={ROW}><span>{t('cat_receipt_order_no')}</span><strong style={{ color: 'var(--encre)' }}>{reference}</strong></div>
      <div style={{ ...ROW, borderBottom: 'none' }}><span>{t('cat_receipt_payment')}</span><strong style={{ color: 'var(--encre)' }}>{book.paymentMethod || '—'}</strong></div>

      <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
        <a
          href={`mailto:?subject=${subject}&body=${body}`}
          className="bordero-action-primary w-full py-3 text-xs"
          style={{ textDecoration: 'none' }}
        >
          {t('cat_receipt_send')}
        </a>
        <button type="button" onClick={() => window.print()} className="bordero-action-secondary w-full py-3 text-xs">
          {t('cat_receipt_download_pdf')}
        </button>
      </div>
    </div>
  );
}
