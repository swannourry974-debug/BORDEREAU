import React, { lazy, Suspense, useEffect, useState } from 'react';
import { preloadOnIdle } from '@/lib/preload';
import { useLang } from '@/lib/LangContext';
// Modale caméra (html5-qrcode) hors du bundle initial, préchargée au repos.
const loadQrScannerModal = () => import('@/components/relais/QrScannerModal');
const QrScannerModal = lazy(loadQrScannerModal);

export const PAPER = {
  background: 'var(--bordero-surface-strong)',
  border: '1px solid var(--bordero-line)',
  borderRadius: 'var(--bordero-radius-md)',
  boxShadow: 'var(--bordero-shadow-paper)',
};

export const EYEBROW = {
  fontFamily: "'Inter', sans-serif",
  fontSize: 9,
  fontWeight: 800,
  letterSpacing: '0.22em',
  textTransform: 'uppercase',
  color: 'var(--encre-douce)',
};

export const PILL = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: '3px 10px',
  borderRadius: 999,
  border: '1px solid var(--bordero-line-strong)',
  fontFamily: "'Inter', sans-serif",
  fontSize: 9,
  fontWeight: 700,
  letterSpacing: '0.12em',
  textTransform: 'uppercase',
  color: 'var(--bordeaux)',
};

// Deux couleurs distinctes pour les entrées de l'inventaire : bleu = Express, orange = Collecte.
export const MODE_META = {
  express: { tone: '#1F4FA8', labelKey: 'rel_stock_mode_express', icon: '✈' },
  collectif: { tone: '#B45309', labelKey: 'rel_stock_mode_collecte', icon: '📦' },
};
export const modeMeta = (mode) => MODE_META[mode === 'express' ? 'express' : 'collectif'];

const STATUTS_COMMANDE = {
  payee: { labelKey: 'rel_scan_status_paid', fallback: 'Payé', tone: 'var(--bordeaux)' },
  en_preparation: { labelKey: 'rel_scan_status_preparing', fallback: 'En préparation', tone: 'var(--statut-transit)' },
  en_transit: { labelKey: 'rel_scan_status_transit', fallback: 'En transit', tone: 'var(--statut-transit)' },
  au_relais: { labelKey: 'rel_scan_status_relay', fallback: 'Au relais', tone: 'var(--statut-attente)' },
  livree: { labelKey: 'rel_scan_status_delivered', fallback: 'Livré', tone: 'var(--statut-valide)' },
  litige: { labelKey: 'rel_scan_status_dispute', fallback: 'Litige', tone: 'var(--statut-alerte)' },
};

// Le libellé est traduit si `t` est fourni ; sinon on garde un libellé lisible.
export function statutCommande(statut, t = undefined) {
  if (STATUTS_COMMANDE[statut]) {
    const cfg = STATUTS_COMMANDE[statut];
    return {
      label: t ? t(cfg.labelKey) : cfg.fallback,
      labelKey: cfg.labelKey,
      tone: cfg.tone,
    };
  }
  return {
    label: String(statut || (t ? t('rel_scan_status_unknown') : 'Inconnu')).replace(/_/g, ' '),
    labelKey: '',
    tone: 'var(--encre-douce)',
  };
}

export const digits = (value) => String(value || '').replace(/[^0-9X]/gi, '').toUpperCase();

// Un même code doit retrouver un colis quel que soit le rôle : références imprimées,
// champs propres au rôle, ISBN (8 caractères et plus) et, au besoin, titre du livre.
export function matchCommande(commande, value, { fields = [], title = false } = {}) {
  const needle = String(value || '').trim().toLowerCase();
  const isbn = digits(value);
  const keys = ['id', 'visuel_bordero_code', 'visuel_bordero_serie', 'facture_reference', ...fields];
  return keys.some((key) => String(commande?.[key] || '').trim().toLowerCase() === needle)
    || (isbn.length >= 8 && digits(commande?.code_barre_isbn) === isbn)
    || (title && String(commande?.livre_titre || '').toLowerCase().includes(needle));
}

export function ScanRule({ label, tone = 'var(--bordeaux)' }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '16px 0 10px' }}>
      <span style={{ ...EYEBROW, color: tone, letterSpacing: '0.18em' }}>{label}</span>
      <span style={{ flex: 1, height: 1, background: 'linear-gradient(90deg, var(--bordero-line-strong), transparent)' }} />
    </div>
  );
}

export function ScanStamp({ children, tone = 'var(--statut-valide)' }) {
  return (
    <span
      style={{
        display: 'inline-block',
        border: `2px solid ${tone}`,
        color: tone,
        fontFamily: "'Inter', sans-serif",
        fontSize: 9,
        fontWeight: 800,
        letterSpacing: '0.18em',
        textTransform: 'uppercase',
        padding: '4px 9px',
        transform: 'rotate(-6deg)',
        opacity: 0.85,
      }}
    >
      {children}
    </span>
  );
}

export function ScanInfoRow({ label, value, mono = false, strong = false }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        gap: 12,
        padding: '7px 0',
        borderBottom: '1px dashed rgba(110,30,46,0.16)',
      }}
    >
      <span style={{ ...EYEBROW, fontSize: 8, letterSpacing: '0.16em' }}>{label}</span>
      <span
        style={{
          fontFamily: mono ? "'Inter', monospace" : "'Cormorant Garamond', serif",
          fontSize: mono ? 11 : 13,
          fontWeight: strong ? 700 : 500,
          color: 'var(--encre)',
          textAlign: 'right',
          wordBreak: 'break-word',
        }}
      >
        {value || '—'}
      </span>
    </div>
  );
}

export function ScanSteps({ steps = [] }) {
  const { t } = useLang();
  if (!steps.length) return null;
  return (
    <section style={{ ...PAPER, padding: '14px 16px' }}>
      <ScanRule label={t('rel_scan_howto')} />
      {steps.map(({ step, text }) => (
        <div
          key={step}
          style={{
            display: 'flex',
            gap: 12,
            alignItems: 'flex-start',
            padding: '9px 0',
            borderBottom: '1px dashed rgba(110,30,46,0.14)',
          }}
        >
          <span style={{ ...EYEBROW, color: 'var(--bordeaux)', minWidth: 22, paddingTop: 2 }}>{step}</span>
          <span style={{ fontFamily: "'Cormorant Garamond', serif", fontStyle: 'italic', fontSize: 13, lineHeight: 1.55, color: 'var(--encre-douce)' }}>
            {text}
          </span>
        </div>
      ))}
    </section>
  );
}

export default function ScanConsole({
  eyebrow,
  title,
  subtitle,
  chips = [],
  scannerEyebrow,
  scannerTitle,
  scannerHint,
  placeholder,
  guide = [],
  error = '',
  notice = '',
  loading = false,
  hasResult = false,
  onLookup,
  onReset,
  children,
}) {
  const { t } = useLang();
  const resolvedPlaceholder = placeholder || t('rel_scan_placeholder_default');
  const [scanning, setScanning] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [draft, setDraft] = useState('');

  useEffect(() => { preloadOnIdle([loadQrScannerModal]); }, []);

  const submit = (value) => {
    const clean = String(value || '').trim();
    if (!clean || !onLookup) return;
    setDraft('');
    setShowManual(false);
    onLookup(clean);
  };

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <header style={{ ...PAPER, padding: '18px 20px', position: 'relative', overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <div style={EYEBROW}>{eyebrow}</div>
            <h1 className="bordero-title" style={{ fontSize: 'clamp(20px, 4vw, 26px)', lineHeight: 1.15, margin: '6px 0 0' }}>
              {title}
            </h1>
            {subtitle && (
              <p className="bordero-copy" style={{ fontSize: 14, fontStyle: 'italic', margin: '4px 0 0' }}>
                {subtitle}
              </p>
            )}
          </div>
          <span aria-hidden="true" style={{ fontSize: 34, lineHeight: 1, opacity: 0.18, color: 'var(--bordeaux)' }}>⬡</span>
        </div>
        {chips.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            {chips.map((chip) => (
              <span
                key={chip.label}
                style={{ ...PILL, borderColor: chip.tone || 'var(--bordero-line-strong)', color: chip.tone || 'var(--bordeaux)' }}
              >
                {chip.label}
                {chip.value !== undefined && chip.value !== null ? (
                  <strong style={{ fontFamily: "'Playfair Display', serif", fontSize: 12 }}>{chip.value}</strong>
                ) : null}
              </span>
            ))}
          </div>
        )}
      </header>

      {!hasResult && (
        <section style={{ ...PAPER, padding: 16 }}>
          <button
            type="button"
            onClick={() => setScanning(true)}
            className="bordero-action-primary"
            style={{ width: '100%', padding: '14px 18px', fontSize: 12 }}
          >
            <span aria-hidden="true" style={{ fontSize: 18 }}>📷</span>
            {t('rel_scan_launch')}
          </button>
          <button
            type="button"
            onClick={() => setShowManual((value) => !value)}
            className="bordero-action-secondary"
            style={{ width: '100%', padding: '11px 16px', fontSize: 11, marginTop: 10 }}
          >
            ✎ {showManual ? t('rel_scan_hide_manual') : t('rel_scan_manual_entry')}
          </button>

          {showManual && (
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <input
                type="text"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => { if (event.key === 'Enter') submit(draft); }}
                placeholder={resolvedPlaceholder}
                aria-label={resolvedPlaceholder}
                className="bordero-input"
                style={{ flex: 1, padding: '10px 12px', fontSize: 12 }}
              />
              <button
                type="button"
                onClick={() => submit(draft)}
                disabled={!draft.trim()}
                className="bordero-action-primary"
                style={{ padding: '10px 16px', fontSize: 10, opacity: draft.trim() ? 1 : 0.5 }}
              >
                {t('rel_scan_search')}
              </button>
            </div>
          )}
        </section>
      )}

      {notice && <div className="bordero-note" data-tone="transit">{notice}</div>}
      {error && <div className="bordero-note" data-tone="alerte">{error}</div>}
      {loading && (
        <div style={{ ...PAPER, padding: 18, textAlign: 'center', ...EYEBROW }}>{t('rel_scan_reading')}</div>
      )}

      {children}

      {hasResult && onReset && (
        <button
          type="button"
          onClick={onReset}
          className="bordero-action-secondary"
          style={{ width: '100%', padding: '12px 16px', fontSize: 11 }}
        >
          {t('rel_scan_new_scan')}
        </button>
      )}

      {!hasResult && !loading && <ScanSteps steps={guide} />}

      {scanning && (
        <Suspense fallback={null}>
          <QrScannerModal
            onScan={(text) => { setScanning(false); submit(text); }}
            onClose={() => setScanning(false)}
            eyebrow={scannerEyebrow}
            title={scannerTitle}
            hint={scannerHint}
          />
        </Suspense>
      )}
    </div>
  );
}
