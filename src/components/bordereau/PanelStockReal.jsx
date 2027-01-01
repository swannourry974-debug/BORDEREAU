import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import ProfilsTableau from '../relais/ProfilsTableau';
import NotationRelais from '../relais/NotationRelais';
import { useLang } from '@/lib/LangContext';
import { MODE_META, modeMeta } from '@/components/scan/ScanKit';

const STATUT_LABELS = {
  payee: { labelKey: 'rel_stock_status_paid', color: 'var(--bordeaux)' },
  en_transit: { labelKey: 'rel_stock_status_transit', color: 'var(--statut-transit)' },
  au_relais: { labelKey: 'rel_stock_status_relay', color: 'var(--statut-attente)' },
  livree: { labelKey: 'rel_stock_status_delivered', color: 'var(--statut-valide)' },
  litige: { labelKey: 'rel_stock_status_dispute', color: 'var(--statut-alerte)' },
};

const PAPER = {
  background: 'var(--bordero-surface-strong)',
  border: '1px solid var(--bordero-line)',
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

const PILL = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '3px 9px',
  borderRadius: 999,
  border: '1px solid var(--bordero-line-strong)',
  fontFamily: "'Inter', sans-serif",
  fontSize: 9,
  fontWeight: 700,
  letterSpacing: '0.12em',
  textTransform: 'uppercase',
  color: 'var(--bordeaux)',
};

function SectionRule({ label, tone = 'var(--bordeaux)' }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '18px 0 10px' }}>
      <span style={{ ...EYEBROW, color: tone, letterSpacing: '0.18em' }}>{label}</span>
      <span style={{ flex: 1, height: 1, background: 'linear-gradient(90deg, var(--bordero-line-strong), transparent)' }} />
    </div>
  );
}

function ColisRow({ titre, meta, tone, badge, mode = undefined, dim = false, children = undefined }) {
  const { t } = useLang();
  const modeStyle = modeMeta(mode);
  return (
    <div
      style={{
        ...PAPER,
        padding: '12px 14px',
        marginBottom: 10,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        borderLeft: `4px solid ${modeStyle.tone}`,
        opacity: dim ? 0.72 : 1,
      }}
    >
      <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 999, flexShrink: 0, background: modeStyle.tone }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="bordero-title" style={{ fontSize: 14, color: 'var(--encre)', lineHeight: 1.25 }}>{titre}</div>
        <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 10, color: 'var(--encre-douce)', marginTop: 3 }}>{meta}</div>
        {children}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
        <span style={{ ...PILL, borderColor: modeStyle.tone, color: modeStyle.tone }}>
          {modeStyle.icon} {t(modeStyle.labelKey)}
        </span>
        <span style={{ ...PILL, borderColor: tone, color: tone }}>{badge}</span>
      </div>
    </div>
  );
}

const joursEnStock = (commande) => {
  const dateReference = commande.date_arrivee_relais || commande.updated_date || commande.created_date;
  if (!dateReference) return 0;
  return Math.floor((Date.now() - new Date(dateReference).getTime()) / (1000 * 60 * 60 * 24));
};

export default function PanelStock() {
  const { t } = useLang();
  const [view, setView] = useState('stock');
  const [stockFilter, setStockFilter] = useState('all');
  const [commandes, setCommandes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [relais, setRelais] = useState(null);
  const [user, setUser] = useState(null);
  const [stockCount, setStockCount] = useState(0);
  const [relayActive, setRelayActive] = useState(true);
  const [notificationStatus, setNotificationStatus] = useState('idle');

  const load = async () => {
    setLoading(true);
    try {
      const u = await base44.auth.me();
      setUser(u);
      if (!u) { setLoading(false); return; }
      const r = await base44.entities.PointRelais.filter({ gerant_email: u.email });
      setRelais(r[0] || null);
      setRelayActive(r[0]?.actif !== false);

      // Charger toutes les commandes liées à ce relais
      let cmds = [];
      if (r[0]) {
        cmds = await base44.entities.Commande.filter({ point_relais_id: r[0].id }, '-created_date', 100);
      } else {
        // Admin sans relais assigné : voir toutes
        cmds = await base44.entities.Commande.list('-created_date', 100);
      }
      setCommandes(cmds || []);
      setStockCount(r[0]?.stock_actuel ?? (cmds || []).filter(c => c.statut === 'au_relais').length);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const updateStockCount = async (nextValue) => {
    const previous = stockCount;
    const previousRelais = relais;
    const next = Math.max(0, nextValue);
    setStockCount(next);
    try {
      const res = await base44.functions.invoke('updateRelayInventory', { stock_actuel: next, actif: relayActive });
      if (res?.data?.relais) {
        setRelais(res.data.relais);
      }
    } catch (error) {
      setStockCount(previous);
      setRelais(previousRelais);
      throw error;
    }
  };

  const toggleRelayActive = async () => {
    const previous = relayActive;
    const previousRelais = relais;
    const next = !relayActive;
    setRelayActive(next);
    try {
      const res = await base44.functions.invoke('updateRelayInventory', { stock_actuel: stockCount, actif: next });
      if (res?.data?.relais) {
        setRelais(res.data.relais);
      }
    } catch (error) {
      setRelayActive(previous);
      setRelais(previousRelais);
      throw error;
    }
  };

  const notifyInventoryChange = async () => {
    if (!user?.email) return;
    setNotificationStatus('sending');
    try {
      const res = await base44.functions.invoke('updateRelayInventory', { stock_actuel: stockCount, actif: relayActive, notify: true });
      if (res?.data?.relais) {
        setRelais(res.data.relais);
      }
      setNotificationStatus('sent');
    } catch (e) {
      setNotificationStatus('error');
    }
  };

  const auRelais = commandes.filter(c => c.statut === 'au_relais');
  const expressAuRelais = auRelais.filter(c => c.mode_livraison === 'express').length;
  const collecteAuRelais = auRelais.length - expressAuRelais;
  const colisStagnants = auRelais.filter(c => joursEnStock(c) > 3);
  const stockAffiche = stockFilter === 'stagnants' ? colisStagnants : auRelais;
  const enTransit = commandes.filter(c => c.statut === 'en_transit');
  const livrees = commandes.filter(c => c.statut === 'livree');

  const views = [
    { id: 'stock', icon: '📦', labelKey: 'rel_stock_view_parcels' },
    { id: 'transit', icon: '🚚', labelKey: 'rel_stock_view_transit' },
    { id: 'notation', icon: '★', labelKey: 'rel_stock_view_rating' },
    { id: 'profils', icon: '📊', labelKey: 'rel_stock_view_profiles' },
  ];

  return (
    <div>
      {/* En-tête feuille papier */}
      <div style={{ ...PAPER, padding: '18px 20px', marginBottom: 16, position: 'relative', overflow: 'hidden' }}>
        <span
          aria-hidden="true"
          style={{ position: 'absolute', right: 10, bottom: -14, fontSize: 92, lineHeight: 1, color: 'var(--bordeaux)', opacity: 0.06 }}
        >⬡</span>
        <div style={EYEBROW}>{t('rel_stock_eyebrow')}</div>
        <h1 className="bordero-title" style={{ fontSize: 26, lineHeight: 1.1, margin: '6px 0 4px' }}>{t('rel_stock_title')}</h1>
        <p className="bordero-copy" style={{ fontSize: 14, fontStyle: 'italic', margin: 0 }}>
          {t('rel_stock_summary', { count: auRelais.length, stock: stockCount, status: relayActive ? t('rel_stock_summary_active') : t('rel_stock_summary_inactive') })}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          <span style={{ ...PILL, borderColor: relayActive ? 'var(--statut-valide)' : 'var(--statut-alerte)', color: relayActive ? 'var(--statut-valide)' : 'var(--statut-alerte)' }}>
            {relayActive ? t('rel_stock_open') : t('rel_stock_closed')}
          </span>
          <span style={PILL}>{t('rel_stock_registered', { n: stockCount })}</span>
          {relais?.nom && <span style={PILL}>{relais.nom}</span>}
        </div>
      </div>

      {/* Contrôles relais */}
      <div style={{ ...PAPER, padding: 16, marginBottom: 16 }}>
        <div style={{ ...EYEBROW, marginBottom: 10 }}>{t('rel_stock_controls_title')}</div>
        <div style={{ height: 1, marginBottom: 12, background: 'linear-gradient(90deg, var(--bordero-line-strong), transparent)' }} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
          <button
            type="button"
            onClick={toggleRelayActive}
            aria-label={relayActive ? t('rel_stock_toggle_aria_off') : t('rel_stock_toggle_aria_on')}
            style={{
              background: relayActive ? 'var(--statut-valide)' : 'var(--statut-alerte)',
              color: 'var(--creme)',
              border: 'none',
              padding: '12px 10px',
              borderRadius: 'var(--bordero-radius-sm)',
              fontFamily: "'Inter', sans-serif",
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              cursor: 'pointer',
            }}
          >
            {relayActive ? t('rel_stock_toggle_active') : t('rel_stock_toggle_inactive')}
          </button>
          <button
            type="button"
            aria-label={t('rel_stock_notify_aria')}
            onClick={notifyInventoryChange}
            disabled={notificationStatus === 'sending'}
            style={{
              background: 'var(--bordero-surface)',
              color: 'var(--bordeaux)',
              border: '1px solid var(--bordero-line-strong)',
              padding: '12px 10px',
              borderRadius: 'var(--bordero-radius-sm)',
              cursor: notificationStatus === 'sending' ? 'wait' : 'pointer',
              fontFamily: "'Inter', sans-serif",
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              opacity: notificationStatus === 'sending' ? 0.6 : 1,
            }}
          >
            {notificationStatus === 'sending' ? t('rel_stock_notify_sending') : notificationStatus === 'sent' ? t('rel_stock_notify_sent') : t('rel_stock_notify')}
          </button>
        </div>

        <label htmlFor="stock-quantity" style={{ ...EYEBROW, display: 'block', marginBottom: 6 }}>
          {t('rel_stock_qty_label')}
        </label>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <input
              id="stock-quantity"
              aria-label={t('rel_stock_qty_aria')}
              type="number"
              min="0"
              value={stockCount}
              onChange={(e) => updateStockCount(Number(e.target.value) || 0)}
              className="bordero-input"
              style={{
                width: 96,
                padding: '8px 10px',
                fontFamily: "'Playfair Display', serif",
                fontSize: 20,
                fontWeight: 700,
                color: 'var(--bordeaux)',
                textAlign: 'center',
              }}
            />
            <div className="bordero-copy" style={{ fontSize: 12, fontStyle: 'italic', marginTop: 4 }}>{t('rel_stock_registered_lower')}</div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              aria-label={t('rel_stock_decrease_aria')}
              onClick={() => updateStockCount(stockCount - 1)}
              style={{
                width: 46, height: 44, borderRadius: 'var(--bordero-radius-sm)',
                border: '1px solid var(--bordero-line-strong)', background: 'var(--bordero-surface-strong)',
                color: 'var(--bordeaux)', cursor: 'pointer', fontSize: 20, lineHeight: 1,
              }}
            >−</button>
            <button
              type="button"
              aria-label={t('rel_stock_increase_aria')}
              onClick={() => updateStockCount(stockCount + 1)}
              style={{
                width: 46, height: 44, borderRadius: 'var(--bordero-radius-sm)',
                border: '1px solid var(--bordeaux)', background: 'var(--bordeaux)',
                color: 'var(--creme)', cursor: 'pointer', fontSize: 20, lineHeight: 1,
              }}
            >+</button>
          </div>
        </div>
        {notificationStatus === 'error' && (
          <div className="bordero-note" data-tone="alerte" style={{ marginTop: 10 }}>
            {t('rel_stock_notify_error')}
          </div>
        )}
      </div>

      {/* Onglets */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginBottom: 18 }}>
        {views.map(v => {
          const isActive = view === v.id;
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => setView(v.id)}
              aria-pressed={isActive}
              style={{
                background: isActive ? 'var(--bordeaux)' : 'var(--bordero-surface)',
                color: isActive ? 'var(--creme)' : 'var(--bordeaux)',
                border: `1px solid ${isActive ? 'var(--bordeaux)' : 'var(--bordero-line-strong)'}`,
                padding: '12px 6px',
                borderRadius: 'var(--bordero-radius-md)',
                fontFamily: "'Inter', sans-serif",
                fontSize: 9,
                fontWeight: 700,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                cursor: 'pointer',
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 5,
              }}
            >
              <span aria-hidden="true" style={{ fontSize: 15 }}>{v.icon}</span>
              {t(v.labelKey)}
            </button>
          );
        })}
      </div>

      {/* Légende des entrées : deux couleurs distinctes */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 14 }}>
        <span style={{ ...EYEBROW }}>{t('rel_stock_mode_legend')}</span>
        <span style={{ ...PILL, borderColor: MODE_META.express.tone, color: MODE_META.express.tone }}>{MODE_META.express.icon} {t(MODE_META.express.labelKey)} ({expressAuRelais})</span>
        <span style={{ ...PILL, borderColor: MODE_META.collectif.tone, color: MODE_META.collectif.tone }}>{MODE_META.collectif.icon} {t(MODE_META.collectif.labelKey)} ({collecteAuRelais})</span>
      </div>

      {loading ? (
        <div className="bordero-copy" style={{ ...PAPER, padding: 'clamp(24px, 5vw, 36px)', textAlign: 'center', fontStyle: 'italic' }}>
          {t('rel_stock_loading')}
        </div>
      ) : (
        <>
          {view === 'stock' && (
            <>
              <SectionRule label={t('rel_stock_rule_parcels', { n: auRelais.length })} />

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
                <button
                  type="button"
                  onClick={() => setStockFilter('all')}
                  style={{
                    background: stockFilter === 'all' ? 'var(--bordeaux)' : 'var(--bordero-surface)',
                    color: stockFilter === 'all' ? 'var(--creme)' : 'var(--bordeaux)',
                    border: '1px solid var(--bordeaux)', padding: '10px 8px',
                    borderRadius: 'var(--bordero-radius-sm)',
                    fontFamily: "'Inter', sans-serif", fontSize: 9, fontWeight: 700,
                    letterSpacing: '0.1em', textTransform: 'uppercase', cursor: 'pointer',
                  }}
                >
                  {t('rel_stock_filter_all', { n: auRelais.length })}
                </button>
                <button
                  type="button"
                  onClick={() => setStockFilter('stagnants')}
                  style={{
                    background: stockFilter === 'stagnants' ? 'var(--statut-alerte)' : 'var(--bordero-surface)',
                    color: stockFilter === 'stagnants' ? 'var(--creme)' : 'var(--statut-alerte)',
                    border: '1px solid var(--statut-alerte)', padding: '10px 8px',
                    borderRadius: 'var(--bordero-radius-sm)',
                    fontFamily: "'Inter', sans-serif", fontSize: 9, fontWeight: 700,
                    letterSpacing: '0.1em', textTransform: 'uppercase', cursor: 'pointer',
                  }}
                >
                  {t('rel_stock_filter_stagnant', { n: colisStagnants.length })}
                </button>
              </div>

              {stockAffiche.length === 0 ? (
                <div className="bordero-note" style={{ textAlign: 'center' }}>
                  {stockFilter === 'stagnants'
                    ? t('rel_stock_stagnant_empty')
                    : t('rel_stock_no_parcels')}
                </div>
              ) : stockAffiche.map(c => {
                const jours = joursEnStock(c);
                const stagnant = jours > 3;
                return (
                  <ColisRow
                    key={c.id}
                    titre={c.livre_titre}
                    meta={t('rel_stock_reader_meta', { author: c.livre_auteur || '', reader: c.lecteur_email?.split('@')[0] || '—' })}
                    mode={c.mode_livraison}
                    tone={stagnant ? 'var(--statut-alerte)' : 'var(--statut-attente)'}
                    badge={stagnant ? t('rel_stock_badge_remind') : t('rel_stock_badge_hand_over')}
                  >
                    {stagnant && (
                      <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 9, letterSpacing: '0.06em', color: 'var(--statut-alerte)', marginTop: 5 }}>
                        {t('rel_stock_stagnant_meta', { days: jours, traveler: c.voyageur_email?.split('@')[0] || '—' })}
                      </div>
                    )}
                  </ColisRow>
                );
              })}

              {livrees.length > 0 && (
                <>
                  <SectionRule label={t('rel_stock_rule_delivered', { n: livrees.length })} tone="var(--statut-valide)" />
                  {livrees.slice(0, 5).map(c => (
                    <ColisRow
                      key={c.id}
                      titre={c.livre_titre}
                      meta={c.lecteur_email?.split('@')[0]}
                      mode={c.mode_livraison}
                      tone="var(--statut-valide)"
                      badge={t('rel_stock_badge_delivered')}
                      dim
                    />
                  ))}
                </>
              )}
            </>
          )}

          {view === 'transit' && (
            <>
              <SectionRule label={t('rel_stock_rule_transit', { n: enTransit.length })} tone="var(--statut-transit)" />
              {enTransit.length === 0 ? (
                <div className="bordero-note" style={{ textAlign: 'center' }}>
                  {t('rel_stock_transit_empty')}
                </div>
              ) : enTransit.map(c => (
                <ColisRow
                  key={c.id}
                  titre={c.livre_titre}
                  meta={t('rel_stock_transit_meta', { traveler: c.voyageur_email?.split('@')[0] || '—', mode: t(modeMeta(c.mode_livraison).labelKey) })}
                  mode={c.mode_livraison}
                  tone="var(--statut-transit)"
                  badge={t('rel_stock_badge_in_flight')}
                />
              ))}
            </>
          )}

          {view === 'notation' && <NotationRelais commandes={commandes} relaisEmail={user?.email} />}
          {view === 'profils' && <ProfilsTableau />}
        </>
      )}
    </div>
  );
}
