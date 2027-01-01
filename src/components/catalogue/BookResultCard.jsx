import React from 'react';
import { useLang } from '@/lib/LangContext';
import {
  AnnonceFrame,
  MOBILE_ROTATIONS,
  TABLET_ROTATIONS,
  TAPE_ROTATIONS,
  formatPrice,
} from '@/components/voyageur/CarnetMissions';

const FONT_DISPLAY = "'Playfair Display', serif";
const FONT_BODY = "'Cormorant Garamond', serif";
const FONT_UI = "'Inter', sans-serif";

const COVER_COLORS = [
  'linear-gradient(145deg, #6E1E2E, #4B1220)',
  'linear-gradient(145deg, #1a3a5c, #0d2240)',
  'linear-gradient(145deg, #2d5a27, #1a3a18)',
  'linear-gradient(145deg, #7a4a1a, #4a2a08)',
];

/** Résultat de recherche : fiche scotchée du carnet, comme les annonces voyageur. */
export default function BookResultCard({
  book,
  index = 0,
  compact = false,
  selected = false,
  onToggleSelect,
  onQuickAdd,
  onOrder,
}) {
  const { t, locale } = useLang();
  const rotations = compact ? TABLET_ROTATIONS : MOBILE_ROTATIONS;
  const rotation = rotations[index % rotations.length];
  const tapeRotation = TAPE_ROTATIONS[index % TAPE_ROTATIONS.length];
  const refs = [
    book.isbn ? `ISBN ${book.isbn}` : '',
    book.pages ? t('cat_pages_count', { n: book.pages }) : '',
  ].filter(Boolean).join(' · ');
  const price = book.priceVal > 0 ? formatPrice(book.priceVal, locale) : (book.price || '—');
  const longPrice = String(price).length > 12;

  return (
    <AnnonceFrame rotate={rotation} tapeRotate={tapeRotation} compact={compact} onClick={onOrder}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{
            fontFamily: FONT_UI, fontSize: compact ? 9 : 10, fontWeight: 800,
            letterSpacing: 1.2, textTransform: 'uppercase', color: 'var(--cta-orange-dark)',
          }}>
            {t('cat_result_kicker')}
          </div>
          <h3 style={{
            margin: '2px 0 0', fontFamily: FONT_DISPLAY, fontWeight: 700,
            fontSize: compact ? 19 : 22, lineHeight: 1.1, color: 'var(--bordeaux-dark)',
            overflowWrap: 'anywhere',
          }}>
            {book.title}
          </h3>
        </div>
        {selected ? (
          <span style={{
            flexShrink: 0, padding: compact ? '3px 8px' : '4px 10px',
            border: '2px solid var(--bordeaux)', borderRadius: 4,
            transform: 'rotate(-6deg)', fontFamily: FONT_UI,
            fontSize: compact ? 9 : 11, fontWeight: 800, letterSpacing: 1.5,
            textTransform: 'uppercase', color: 'var(--bordeaux)', whiteSpace: 'nowrap',
          }}>
            {t('catalogue_selected_book')}
          </span>
        ) : book.type && (
          <span style={{
            flexShrink: 0, padding: compact ? '3px 7px' : '4px 8px',
            background: 'var(--statut-attente-soft)', border: '1px solid var(--bordero-line)',
            borderRadius: 999, fontFamily: FONT_UI, fontSize: compact ? 9 : 10,
            fontWeight: 700, letterSpacing: 0.8, color: 'var(--encre-douce)', whiteSpace: 'nowrap',
          }}>
            {book.type}
          </span>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
        <div style={{
          flexShrink: 0, width: compact ? 44 : 50, height: compact ? 62 : 70,
          borderRadius: 4, overflow: 'hidden', display: 'flex', alignItems: 'flex-end',
          justifyContent: 'center', border: '1px solid var(--bordero-line)',
          background: book.coverUrl ? 'var(--bordero-surface)' : COVER_COLORS[index % COVER_COLORS.length],
          boxShadow: '0 2px 5px rgba(59, 42, 35, 0.18)',
        }}>
          {book.coverUrl ? (
            <img src={book.coverUrl} alt={book.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <span style={{
              fontFamily: FONT_UI, fontSize: 7, letterSpacing: 0.8, textTransform: 'uppercase',
              color: 'rgba(243,232,210,0.85)', padding: '0 3px 6px', textAlign: 'center', lineHeight: 1.3,
            }}>
              {book.coverText || book.title}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
          {book.author && (
            <div style={{
              fontFamily: FONT_BODY, fontWeight: 700, fontSize: compact ? 16 : 18,
              lineHeight: 1.25, color: 'var(--encre)', overflowWrap: 'anywhere',
            }}>
              {book.author}
            </div>
          )}
          {refs && (
            <div style={{ fontFamily: FONT_UI, fontSize: compact ? 10 : 11, color: 'var(--bois-fonce)', overflowWrap: 'anywhere' }}>
              {refs}
            </div>
          )}
        </div>
      </div>

      <div aria-hidden="true" style={{ borderTop: '1px dashed var(--bordero-line-strong)' }} />

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ minWidth: 0, flex: '1 1 130px' }}>
          <div style={{
            fontFamily: FONT_UI, fontSize: compact ? 9 : 10, fontWeight: 700,
            letterSpacing: 1.4, textTransform: 'uppercase', color: 'var(--encre-douce)',
          }}>
            {t('cat_result_price')}
          </div>
          {longPrice ? (
            <div style={{
              fontFamily: FONT_BODY, fontStyle: 'italic', fontWeight: 700,
              fontSize: compact ? 14 : 15, lineHeight: 1.3, color: 'var(--bordeaux)',
            }}>
              {price}
            </div>
          ) : (
            <div style={{
              fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: compact ? 22 : 26,
              lineHeight: 1.1, color: 'var(--bordeaux)', whiteSpace: 'nowrap',
            }}>
              {price}
            </div>
          )}
        </div>
        {onQuickAdd && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onQuickAdd(book); }}
            aria-label={`${t('cat_quick_add')} ${book.title}`}
            className="bordero-action-primary"
            style={{
              minHeight: 44, padding: '10px 16px', fontSize: 11, letterSpacing: '0.08em',
              cursor: 'pointer', whiteSpace: 'nowrap',
            }}
          >
            + {t('cat_quick_add')}
          </button>
        )}
      </div>

      {onToggleSelect && (
        <button
          type="button"
          aria-pressed={selected}
          aria-label={selected ? t('catalogue_selected_book') : t('catalogue_select_book')}
          onClick={(e) => { e.stopPropagation(); onToggleSelect(book); }}
          className="bordero-action-secondary"
          style={{ minHeight: 38, padding: '8px 12px', fontSize: 10, letterSpacing: '0.08em', alignSelf: 'flex-start' }}
        >
          {selected ? `✓ ${t('catalogue_selected_book')}` : `+ ${t('catalogue_select_book')}`}
        </button>
      )}
    </AnnonceFrame>
  );
}
