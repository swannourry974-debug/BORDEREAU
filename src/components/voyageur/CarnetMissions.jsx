import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, MapPin, ShoppingCart } from 'lucide-react';
import { useLang } from '@/lib/LangContext';

const FONT_DISPLAY = "'Playfair Display', serif";
const FONT_BODY = "'Cormorant Garamond', serif";
const FONT_UI = "'Inter', sans-serif";

export const CARNET_PER_PAGE = 9;

export const MOBILE_ROTATIONS = [-2, 1.4, -1.2, 1.8];
export const TABLET_ROTATIONS = [-1.6, 1.4, -1.2, 1.6, -1.4, 1.2, -1.5, 1.5, -1.1];
export const TAPE_ROTATIONS = [-3, 2, -2, 3, -2, 3, -3, 2, -2];

/** Vrai à partir de la taille tablette / portable (768 px). */
export function useIsTablet() {
  const query = '(min-width: 768px)';
  const [isTablet, setIsTablet] = useState(() => (
    typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false
  ));

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mql = window.matchMedia(query);
    const onChange = (event) => setIsTablet(event.matches);
    setIsTablet(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  return isTablet;
}

function Tape({ compact = false, rotate = -3 }) {
  return (
    <span
      aria-hidden="true"
      style={{
        position: 'absolute',
        top: compact ? -10 : -12,
        left: '50%',
        transform: `translateX(-50%) rotate(${rotate}deg)`,
        width: compact ? 74 : 94,
        height: compact ? 18 : 22,
        background: 'rgba(215, 187, 120, 0.70)',
        border: '1px solid rgba(199, 161, 90, 0.60)',
        boxShadow: '0 1px 2px rgba(59, 42, 35, 0.12)',
        pointerEvents: 'none',
        display: 'block',
      }}
    />
  );
}

export function AnnonceFrame({ rotate, tapeRotate, compact, onClick, children }) {
  return (
    <article
      onClick={onClick}
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? 7 : 10,
        padding: compact ? '18px 14px 14px' : '26px 18px 16px',
        background: 'linear-gradient(145deg, var(--bordero-surface-strong), var(--bordero-surface))',
        border: '1px solid var(--bordero-line)',
        borderRadius: 'var(--bordero-radius-md)',
        boxShadow: '0 6px 14px rgba(59, 42, 35, 0.14), 0 1px 2px rgba(59, 42, 35, 0.10)',
        transform: `rotate(${rotate}deg)`,
        color: 'var(--encre)',
        minWidth: 0,
        cursor: onClick ? 'pointer' : undefined,
      }}
    >
      <Tape compact={compact} rotate={tapeRotate} />
      {children}
    </article>
  );
}

export function formatPrice(value, locale) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  return `${Number(value).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
}

/** Annonce scotchée : une mission disponible à accepter. */
export function CarnetAnnonce({ mission, commission, index = 0, compact = false, onAccept, onDetail, disabled = false }) {
  const { t, locale } = useLang();
  const rotations = compact ? TABLET_ROTATIONS : MOBILE_ROTATIONS;
  const rotation = rotations[index % rotations.length];
  const tapeRotation = TAPE_ROTATIONS[index % TAPE_ROTATIONS.length];
  const daysLeft = mission.date_limite
    ? Math.ceil((new Date(mission.date_limite).getTime() - Date.now()) / 86400000)
    : null;
  const expired = mission.statut === 'expiree' || (daysLeft !== null && daysLeft < 0);
  const price = commission ?? mission.commission;
  const meta = [mission.auteur, mission.type, mission.poids].filter(Boolean).join(' · ');
  const relais = mission.point_relais_nom
    ? (mission.ville ? `${mission.point_relais_nom} · ${mission.ville}` : mission.point_relais_nom)
    : mission.ville;
  const blocked = disabled || expired;

  return (
    <AnnonceFrame rotate={rotation} tapeRotate={tapeRotation} compact={compact}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{
            fontFamily: FONT_UI, fontSize: compact ? 9 : 10, fontWeight: 800,
            letterSpacing: 1.2, textTransform: 'uppercase', color: 'var(--cta-orange-dark)',
          }}>
            {t('carnet_kicker')}
          </div>
          <h3 style={{
            margin: '2px 0 0', fontFamily: FONT_DISPLAY, fontWeight: 700,
            fontSize: compact ? 19 : 22, lineHeight: 1.1, color: 'var(--bordeaux-dark)',
            overflowWrap: 'anywhere',
          }}>
            {mission.ville}
          </h3>
        </div>
        {daysLeft !== null && !expired && (
          <span style={{
            flexShrink: 0, padding: compact ? '3px 7px' : '4px 8px',
            background: 'var(--statut-attente-soft)', border: '1px solid var(--bordero-line)',
            borderRadius: 999, fontFamily: FONT_UI, fontSize: compact ? 9 : 10,
            fontWeight: 700, letterSpacing: 0.8, color: 'var(--encre-douce)', whiteSpace: 'nowrap',
          }}>
            {t(daysLeft > 1 ? 'carnet_jours' : 'carnet_jour', { n: daysLeft })}
          </span>
        )}
        {expired && (
          <span style={{
            flexShrink: 0, padding: compact ? '3px 7px' : '4px 8px',
            background: 'var(--statut-attente-soft)', border: '1px solid var(--statut-attente)',
            borderRadius: 999, fontFamily: FONT_UI, fontSize: compact ? 9 : 10,
            fontWeight: 700, letterSpacing: 0.8, color: 'var(--statut-attente)', whiteSpace: 'nowrap',
          }}>
            {t('mission_expiree')}
          </span>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div style={{
          fontFamily: FONT_BODY, fontWeight: 700, fontSize: compact ? 16 : 18,
          lineHeight: 1.25, color: 'var(--encre)', overflowWrap: 'anywhere',
        }}>
          « {mission.livre} »
        </div>
        {meta && (
          <div style={{ fontFamily: FONT_BODY, fontSize: compact ? 13 : 14, color: 'var(--encre-douce)' }}>
            {meta}
          </div>
        )}
        {relais && (
          <div style={{ fontFamily: FONT_UI, fontSize: compact ? 11 : 12, color: 'var(--bois-fonce)', overflowWrap: 'anywhere' }}>
            → {t('carnet_depot', { relais })}
          </div>
        )}
      </div>

      <div aria-hidden="true" style={{ borderTop: '1px dashed var(--bordero-line-strong)' }} />

      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{
            fontFamily: FONT_UI, fontSize: compact ? 9 : 10, fontWeight: 700,
            letterSpacing: 1.4, textTransform: 'uppercase', color: 'var(--encre-douce)',
          }}>
            {t('mission_commission')}
          </div>
          <div style={{
            fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: compact ? 22 : 26,
            lineHeight: 1.1, color: 'var(--bordeaux)', whiteSpace: 'nowrap',
          }}>
            {formatPrice(price, locale)}
          </div>
        </div>
        {onAccept && (
          <button
            type="button"
            onClick={() => onAccept(mission)}
            disabled={blocked}
            className="bordero-action-primary"
            style={{
              minHeight: 44, padding: '10px 16px', fontSize: 11, letterSpacing: '0.08em',
              opacity: blocked ? 0.45 : 1, cursor: blocked ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap',
            }}
          >
            {expired ? t('mission_expiree') : t('carnet_accepter')}
          </button>
        )}
      </div>

      {onDetail && (
        <button
          type="button"
          onClick={() => onDetail(mission)}
          className="bordero-action-secondary"
          style={{ minHeight: 38, padding: '8px 12px', fontSize: 10, letterSpacing: '0.08em', alignSelf: 'flex-start' }}
        >
          {t('voy_detail_voir')}
        </button>
      )}
    </AnnonceFrame>
  );
}

/** Annonce acceptée : mission engagée sur la valise du voyageur. */
export function CarnetAnnonceAcceptee({ mission, index = 0, compact = false, onScan, onRemove, onDetail, onValidate, onRecap, onDepart }) {
  const { t, locale } = useLang();
  const rotations = compact ? TABLET_ROTATIONS : MOBILE_ROTATIONS;
  const rotation = rotations[index % rotations.length];
  const tapeRotation = TAPE_ROTATIONS[index % TAPE_ROTATIONS.length];
  const isReserved = mission.statut === 'acceptee' || mission.status === 'a_valider';
  const pendingValidation = isReserved && Boolean(mission.validation_soumise_at);
  const isDelivered = mission.status === 'livree' || ['livree', 'retiree'].includes(mission.statut);
  const isDeposited = mission.statut === 'deposee_relais';
  const isTransit = mission.status === 'en_transit';
  const isRecapAvailable = ['engagee', 'en_transit', 'deposee_relais'].includes(mission.statut);
  const stampColor = isDelivered || isDeposited ? 'var(--statut-valide)' : isReserved ? 'var(--statut-attente)' : 'var(--bordeaux)';
  const stampLabel = isDelivered
    ? t('carnet_stamp_livree')
    : isDeposited
      ? t('mission_deposee_relais')
      : isReserved
        ? (pendingValidation ? t('mission_en_verification') : t('mission_a_valider'))
        : mission.statut === 'en_transit'
          ? t('mission_en_transit')
          : t('mission_engagee');
  const meta = [mission.auteur, mission.type, mission.poids].filter(Boolean).join(' · ');
  const relais = mission.point_relais_nom || mission.ville;

  return (
    <AnnonceFrame rotate={rotation} tapeRotate={tapeRotation} compact={compact}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{
            fontFamily: FONT_UI, fontSize: compact ? 9 : 10, fontWeight: 800,
            letterSpacing: 1.2, textTransform: 'uppercase', color: 'var(--cta-orange-dark)',
          }}>
            {t('carnet_kicker')}
          </div>
          <h3 style={{
            margin: '2px 0 0', fontFamily: FONT_DISPLAY, fontWeight: 700,
            fontSize: compact ? 19 : 22, lineHeight: 1.1, color: 'var(--bordeaux-dark)',
            overflowWrap: 'anywhere',
          }}>
            {mission.ville}
          </h3>
        </div>
        <span style={{
          flexShrink: 0, padding: compact ? '3px 8px' : '4px 10px',
          border: `2px solid ${stampColor}`,
          borderRadius: 4, transform: 'rotate(-6deg)',
          fontFamily: FONT_UI, fontSize: compact ? 9 : 11, fontWeight: 800,
          letterSpacing: 1.5, textTransform: 'uppercase',
          color: stampColor, whiteSpace: 'nowrap',
        }}>
          {stampLabel}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div style={{
          fontFamily: FONT_BODY, fontWeight: 700, fontSize: compact ? 16 : 18,
          lineHeight: 1.25, color: 'var(--encre)', overflowWrap: 'anywhere',
        }}>
          « {mission.livre} »
        </div>
        {meta && (
          <div style={{ fontFamily: FONT_BODY, fontSize: compact ? 13 : 14, color: 'var(--encre-douce)' }}>
            {meta}
          </div>
        )}
        {relais && (
          <div style={{ fontFamily: FONT_UI, fontSize: compact ? 11 : 12, color: 'var(--bois-fonce)', overflowWrap: 'anywhere' }}>
            → {t('carnet_depot', { relais })}
          </div>
        )}
        <div style={{ fontFamily: FONT_UI, fontSize: compact ? 11 : 12, color: 'var(--bois-fonce)', overflowWrap: 'anywhere' }}>
          ← {t('carnet_retrait')}
        </div>
      </div>

      <div aria-hidden="true" style={{ borderTop: '1px dashed var(--bordero-line-strong)' }} />

      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{
            fontFamily: FONT_UI, fontSize: compact ? 9 : 10, fontWeight: 700,
            letterSpacing: 1.2, textTransform: 'uppercase', color: 'var(--encre-douce)',
          }}>
            {isDelivered ? t('carnet_commission_versee') : t('carnet_en_sequestre')}
          </div>
          <div style={{
            fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: compact ? 22 : 26,
            lineHeight: 1.1, color: 'var(--bordeaux)', whiteSpace: 'nowrap',
          }}>
            {formatPrice(mission.commission, locale)}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {onRemove && !isDelivered && isReserved && !pendingValidation && (
            <button
              type="button"
              onClick={() => onRemove(mission)}
              className="bordero-action-secondary"
              style={{ minHeight: 44, padding: '10px 14px', fontSize: 11, letterSpacing: '0.08em' }}
            >
              {t('carnet_retirer')}
            </button>
          )}
          {isReserved ? (
            pendingValidation ? (
              <span style={{
                display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '10px 14px',
                border: '1px solid var(--statut-attente)', color: 'var(--statut-attente)',
                fontFamily: FONT_UI, fontSize: 11, fontWeight: 700, letterSpacing: '0.08em',
                textTransform: 'uppercase', whiteSpace: 'nowrap',
              }}>
                {t('mission_en_verification')}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onValidate && onValidate(mission)}
                className="bordero-action-primary"
                style={{ minHeight: 44, padding: '10px 14px', fontSize: 11, letterSpacing: '0.08em', whiteSpace: 'nowrap' }}
              >
                {t('voy_detail_valider')}
              </button>
            )
          ) : isDelivered ? (
            <span style={{
              display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '10px 14px',
              border: '1px solid var(--statut-valide)', color: 'var(--statut-valide)',
              fontFamily: FONT_UI, fontSize: 11, fontWeight: 700, letterSpacing: '0.08em',
              textTransform: 'uppercase', whiteSpace: 'nowrap',
            }}>
              {t('mission_livree_btn')}
            </span>
          ) : isTransit ? (
            <button
              type="button"
              onClick={() => onScan && onScan(mission, 'livree')}
              className="bordero-action-primary"
              style={{ minHeight: 44, padding: '10px 14px', fontSize: 11, letterSpacing: '0.08em', whiteSpace: 'nowrap' }}
            >
              {t('mission_confirmer_livraison')}
            </button>
          ) : (
            <>
              {onDepart && (
                <button
                  type="button"
                  onClick={() => onDepart(mission)}
                  className="bordero-action-primary"
                  style={{ minHeight: 44, padding: '10px 14px', fontSize: 11, letterSpacing: '0.08em', whiteSpace: 'nowrap' }}
                >
                  🚚 {t('voy_depart_btn')}
                </button>
              )}
              <button
                type="button"
                onClick={() => onScan && onScan(mission, 'scan')}
                className={onDepart ? 'bordero-action-secondary' : 'bordero-action-primary'}
                style={{ minHeight: 44, padding: '10px 14px', fontSize: 11, letterSpacing: '0.08em', whiteSpace: 'nowrap' }}
              >
                {t('mission_scanner_achat')}
              </button>
            </>
          )}
        </div>
      </div>

      {isRecapAvailable && onRecap && (
        <button
          type="button"
          onClick={() => onRecap(mission)}
          className="bordero-action-secondary"
          style={{ minHeight: 40, padding: '9px 12px', fontSize: 10, letterSpacing: '0.08em' }}
        >
          📋 {t('voy_recap_bouton')}
        </button>
      )}

      {onDetail && (
        <button
          type="button"
          onClick={() => onDetail(mission)}
          className="bordero-action-secondary"
          style={{ minHeight: 38, padding: '8px 12px', fontSize: 10, letterSpacing: '0.08em', alignSelf: 'flex-start' }}
        >
          {t('voy_detail_voir')}
        </button>
      )}

      {!isDelivered && (
        <div style={{
          display: 'flex', flexDirection: 'column', gap: 8,
          padding: '12px 12px', background: '#FBF0D8', border: '1px solid var(--bordero-line)',
          borderRadius: 12,
        }}>
          <div style={{
            fontFamily: FONT_UI, fontSize: 10, fontWeight: 700, letterSpacing: 1.5,
            textTransform: 'uppercase', color: 'var(--cta-orange-dark)',
          }}>
            {t('carnet_etapes')}
          </div>
          {isReserved ? (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              <MapPin size={18} aria-hidden="true" style={{ flexShrink: 0, color: 'var(--bordeaux)' }} />
              <span style={{ fontFamily: FONT_BODY, fontSize: compact ? 14 : 15, lineHeight: 1.35, color: 'var(--encre)' }}>
                {pendingValidation ? t('carnet_etape_verification') : t('carnet_etape_valider')}
              </span>
            </div>
          ) : (
            <>
              {!isTransit && (
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                  <ShoppingCart size={18} aria-hidden="true" style={{ flexShrink: 0, color: 'var(--bordeaux)' }} />
                  <span style={{ fontFamily: FONT_BODY, fontSize: compact ? 14 : 15, lineHeight: 1.35, color: 'var(--encre)' }}>
                    {t('carnet_etape_acheter')}
                  </span>
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <MapPin size={18} aria-hidden="true" style={{ flexShrink: 0, color: 'var(--bordeaux)' }} />
                <span style={{ fontFamily: FONT_BODY, fontSize: compact ? 14 : 15, lineHeight: 1.35, color: 'var(--encre)' }}>
                  {t('carnet_etape_deposer', { relais })}
                </span>
              </div>
            </>
          )}
        </div>
      )}
    </AnnonceFrame>
  );
}

/**
 * Liste des annonces :
 * - mobile : liste simple qui défile ;
 * - tablette / portable : grille 3 × 3 (9 par page) avec slide de droite à gauche.
 */
export default function CarnetSlideshow({ items = [], renderItem, emptyText, totalLabel, mobileNote = null, resetKey = '' }) {
  const { t } = useLang();
  const isTablet = useIsTablet();
  const [page, setPage] = useState(0);
  const dragX = useRef(null);

  const pageCount = Math.max(1, Math.ceil(items.length / CARNET_PER_PAGE));
  const safePage = Math.min(page, pageCount - 1);

  useEffect(() => {
    setPage(0);
  }, [resetKey, isTablet]);

  useEffect(() => {
    setPage((current) => Math.min(current, pageCount - 1));
  }, [pageCount]);

  if (items.length === 0) {
    return (
      <div>
        {!isTablet && mobileNote}
        <div className="bordero-empty-state">
          {emptyText || t('voy_aucune_annonce')}
        </div>
      </div>
    );
  }

  if (!isTablet) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 34, padding: '14px 4px 8px' }}>
        {mobileNote}
        {items.map((item, index) => (
          <React.Fragment key={item.key}>
            {renderItem(item, index, false)}
          </React.Fragment>
        ))}
      </div>
    );
  }

  const pages = [];
  for (let i = 0; i < items.length; i += CARNET_PER_PAGE) {
    pages.push(items.slice(i, i + CARNET_PER_PAGE));
  }

  const goTo = (next) => setPage(Math.max(0, Math.min(pageCount - 1, next)));

  const handlePointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    dragX.current = event.clientX;
  };
  const handlePointerUp = (event) => {
    if (dragX.current === null) return;
    const dx = event.clientX - dragX.current;
    dragX.current = null;
    if (dx <= -40) goTo(safePage + 1);
    else if (dx >= 40) goTo(safePage - 1);
  };

  const arrowStyle = (disabled) => ({
    position: 'absolute',
    top: '50%',
    transform: 'translateY(-50%)',
    width: 44,
    height: 44,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--bordero-surface-strong)',
    border: '1px solid var(--bordero-line)',
    boxShadow: '0 2px 8px rgba(59, 42, 35, 0.15)',
    color: '#6E1E2E',
    cursor: disabled ? 'default' : 'pointer',
    opacity: disabled ? 0.4 : 1,
    zIndex: 2,
  });

  return (
    <div>
      <div style={{ position: 'relative', padding: '6px 0 4px' }}>
        <div
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => { dragX.current = null; }}
          onPointerLeave={() => { dragX.current = null; }}
          style={{ overflow: 'hidden', touchAction: 'pan-y', cursor: 'grab', padding: '8px 0 4px' }}
        >
          <div style={{
            display: 'flex',
            transform: `translateX(-${safePage * 100}%)`,
            transition: 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
          }}>
            {pages.map((pageItems, pageIndex) => (
              <div
                key={pageIndex}
                aria-hidden={pageIndex !== safePage}
                style={{
                  flex: '0 0 100%',
                  minWidth: '100%',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: 20,
                  rowGap: 28,
                  padding: '12px 8px 10px',
                  alignItems: 'start',
                  boxSizing: 'border-box',
                }}
              >
                {pageItems.map((item, indexInPage) => {
                  const globalIndex = pageIndex * CARNET_PER_PAGE + indexInPage;
                  return (
                    <React.Fragment key={item.key}>
                      {renderItem(item, globalIndex, true)}
                    </React.Fragment>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          aria-label={t('carnet_precedent')}
          title={t('carnet_precedent')}
          onClick={() => goTo(safePage - 1)}
          disabled={safePage === 0}
          style={{ ...arrowStyle(safePage === 0), left: -10 }}
        >
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={t('carnet_suivant')}
          title={t('carnet_suivant')}
          onClick={() => goTo(safePage + 1)}
          disabled={safePage >= pageCount - 1}
          style={{ ...arrowStyle(safePage >= pageCount - 1), right: -10 }}
        >
          <ChevronRight size={22} aria-hidden="true" />
        </button>
      </div>

      <div style={{
        display: 'flex', flexWrap: 'wrap', alignItems: 'center',
        justifyContent: 'space-between', gap: '10px 12px', padding: '12px 4px 0',
      }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <span style={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: 14, color: 'var(--encre)' }}>
            {t('carnet_page', { page: safePage + 1, total: pageCount })}
          </span>
          <span style={{
            padding: '4px 10px', background: 'var(--bordero-surface-strong)',
            border: '1px solid var(--bordero-line)', borderRadius: 999,
            fontFamily: FONT_UI, fontSize: 10, fontWeight: 700, letterSpacing: 1.2,
            textTransform: 'uppercase', color: 'var(--bordeaux)', whiteSpace: 'nowrap',
          }}>
            {t('carnet_perpage')}
          </span>
          <span style={{ fontFamily: FONT_BODY, fontSize: 14, color: 'var(--encre-douce)' }}>
            {totalLabel || t('carnet_total_annonces', { n: items.length })}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontFamily: FONT_BODY, fontSize: 13, color: 'var(--encre-douce)' }}>
            {t('carnet_glissez')}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            {pages.map((_, index) => {
              const active = index === safePage;
              return (
                <button
                  key={index}
                  type="button"
                  aria-label={t('carnet_page_go', { page: index + 1 })}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => goTo(index)}
                  style={{
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    width: active ? 28 : 22, height: 24, padding: 0,
                    background: 'transparent', border: 'none', cursor: 'pointer',
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      display: 'block', width: active ? 20 : 8, height: 8,
                      background: active ? 'var(--bordeaux)' : 'var(--statut-attente-soft)',
                      border: active ? 'none' : '1px solid var(--sepia)',
                      borderRadius: 999,
                    }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
