import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import ProfilsTableau from '../relais/ProfilsTableau';
import NotationRelais from '../relais/NotationRelais';

const STATUT_LABELS = {
  payee: { label: 'Payé', color: 'var(--bordeaux)' },
  en_transit: { label: 'En transit', color: 'var(--statut-transit)' },
  au_relais: { label: 'Au relais', color: 'var(--statut-attente)' },
  livree: { label: 'Livré', color: 'var(--statut-valide)' },
  litige: { label: 'Litige', color: 'var(--statut-alerte)' },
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

function ColisRow({ titre, meta, tone, badge, dim = false, children = undefined }) {
  return (
    <div
      style={{
        ...PAPER,
        padding: '12px 14px',
        marginBottom: 10,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        borderLeft: `3px solid ${tone}`,
        opacity: dim ? 0.72 : 1,
      }}
    >
      <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 999, flexShrink: 0, background: tone }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="bordero-title" style={{ fontSize: 14, color: 'var(--encre)', lineHeight: 1.25 }}>{titre}</div>
        <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 10, color: 'var(--encre-douce)', marginTop: 3 }}>{meta}</div>
        {children}
      </div>
      <span style={{ ...PILL, borderColor: tone, color: tone }}>{badge}</span>
    </div>
  );
}

const joursEnStock = (commande) => {
  const dateReference = commande.date_arrivee_relais || commande.updated_date || commande.created_date;
  if (!dateReference) return 0;
  return Math.floor((Date.now() - new Date(dateReference).getTime()) / (1000 * 60 * 60 * 24));
};

export default function PanelStock() {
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
  const colisStagnants = auRelais.filter(c => joursEnStock(c) > 3);
  const stockAffiche = stockFilter === 'stagnants' ? colisStagnants : auRelais;
  const enTransit = commandes.filter(c => c.statut === 'en_transit');
  const livrees = commandes.filter(c => c.statut === 'livree');

  const views = [
    { id: 'stock', icon: '📦', label: 'Colis au relais' },
    { id: 'transit', icon: '🚚', label: 'En transit' },
    { id: 'notation', icon: '★', label: 'Notation' },
    { id: 'profils', icon: '📊', label: 'Profils' },
  ];

  return (
    <div>
      {/* En-tête feuille papier */}
      <div style={{ ...PAPER, padding: '18px 20px', marginBottom: 16, position: 'relative', overflow: 'hidden' }}>
        <span
          aria-hidden="true"
          style={{ position: 'absolute', right: 10, bottom: -14, fontSize: 92, lineHeight: 1, color: 'var(--bordeaux)', opacity: 0.06 }}
        >⬡</span>
        <div style={EYEBROW}>Tableau de bord · Relais</div>
        <h1 className="bordero-title" style={{ fontSize: 26, lineHeight: 1.1, margin: '6px 0 4px' }}>Gestion du stock</h1>
        <p className="bordero-copy" style={{ fontSize: 14, fontStyle: 'italic', margin: 0 }}>
          {auRelais.length} colis en attente · Stock : {stockCount} · Relais {relayActive ? 'actif' : 'inactif'}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          <span style={{ ...PILL, borderColor: relayActive ? 'var(--statut-valide)' : 'var(--statut-alerte)', color: relayActive ? 'var(--statut-valide)' : 'var(--statut-alerte)' }}>
            {relayActive ? 'Relais ouvert' : 'Relais fermé'}
          </span>
          <span style={PILL}>{stockCount} colis enregistrés</span>
          {relais?.nom && <span style={PILL}>{relais.nom}</span>}
        </div>
      </div>

      {/* Contrôles relais */}
      <div style={{ ...PAPER, padding: 16, marginBottom: 16 }}>
        <div style={{ ...EYEBROW, marginBottom: 10 }}>Statut & inventaire relais</div>
        <div style={{ height: 1, marginBottom: 12, background: 'linear-gradient(90deg, var(--bordero-line-strong), transparent)' }} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
          <button
            type="button"
            onClick={toggleRelayActive}
            aria-label={relayActive ? 'Désactiver le relais' : 'Activer le relais'}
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
            {relayActive ? '✓ Relais actif — désactiver' : '⏸ Relais inactif — activer'}
          </button>
          <button
            type="button"
            aria-label="Notifier les changements d'inventaire"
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
            {notificationStatus === 'sending' ? 'Envoi…' : notificationStatus === 'sent' ? '✓ Inventaire notifié' : 'Notifier inventaire'}
          </button>
        </div>

        <label htmlFor="stock-quantity" style={{ ...EYEBROW, display: 'block', marginBottom: 6 }}>
          Mettre à jour la quantité de stock
        </label>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <input
              id="stock-quantity"
              aria-label="Quantité de stock"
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
            <div className="bordero-copy" style={{ fontSize: 12, fontStyle: 'italic', marginTop: 4 }}>colis enregistrés</div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              aria-label="Réduire le stock"
              onClick={() => updateStockCount(stockCount - 1)}
              style={{
                width: 46, height: 44, borderRadius: 'var(--bordero-radius-sm)',
                border: '1px solid var(--bordero-line-strong)', background: 'var(--bordero-surface-strong)',
                color: 'var(--bordeaux)', cursor: 'pointer', fontSize: 20, lineHeight: 1,
              }}
            >−</button>
            <button
              type="button"
              aria-label="Augmenter le stock"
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
            Notification impossible pour le moment.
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
              {v.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="bordero-copy" style={{ ...PAPER, padding: 'clamp(24px, 5vw, 36px)', textAlign: 'center', fontStyle: 'italic' }}>
          Chargement du stock relais…
        </div>
      ) : (
        <>
          {view === 'stock' && (
            <>
              <SectionRule label={`Colis au relais (${auRelais.length})`} />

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
                  Tous ({auRelais.length})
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
                  +3 jours ({colisStagnants.length})
                </button>
              </div>

              {stockAffiche.length === 0 ? (
                <div className="bordero-note" style={{ textAlign: 'center' }}>
                  {stockFilter === 'stagnants'
                    ? 'Aucun colis ne stagne depuis plus de trois jours.'
                    : 'Aucun colis au relais pour le moment.'}
                </div>
              ) : stockAffiche.map(c => {
                const jours = joursEnStock(c);
                const stagnant = jours > 3;
                return (
                  <ColisRow
                    key={c.id}
                    titre={c.livre_titre}
                    meta={`${c.livre_auteur} · Lecteur : ${c.lecteur_email?.split('@')[0]}`}
                    tone={stagnant ? 'var(--statut-alerte)' : 'var(--statut-attente)'}
                    badge={stagnant ? 'À relancer' : 'À remettre'}
                  >
                    {stagnant && (
                      <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 9, letterSpacing: '0.06em', color: 'var(--statut-alerte)', marginTop: 5 }}>
                        ⚠️ {jours} jours au relais · Voyageur : {c.voyageur_email?.split('@')[0] || '—'}
                      </div>
                    )}
                  </ColisRow>
                );
              })}

              {livrees.length > 0 && (
                <>
                  <SectionRule label={`Livrés récemment (${livrees.length})`} tone="var(--statut-valide)" />
                  {livrees.slice(0, 5).map(c => (
                    <ColisRow
                      key={c.id}
                      titre={c.livre_titre}
                      meta={c.lecteur_email?.split('@')[0]}
                      tone="var(--statut-valide)"
                      badge="✓ Livré"
                      dim
                    />
                  ))}
                </>
              )}
            </>
          )}

          {view === 'transit' && (
            <>
              <SectionRule label={`En transit vers votre relais (${enTransit.length})`} tone="var(--statut-transit)" />
              {enTransit.length === 0 ? (
                <div className="bordero-note" style={{ textAlign: 'center' }}>
                  Aucun livre en transit pour le moment.
                </div>
              ) : enTransit.map(c => (
                <ColisRow
                  key={c.id}
                  titre={c.livre_titre}
                  meta={`Voyageur : ${c.voyageur_email?.split('@')[0] || '—'} · Mode : ${c.mode_livraison}`}
                  tone="var(--statut-transit)"
                  badge="En vol"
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
