import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { PAPER, EYEBROW, PILL, ScanRule, MODE_META, modeMeta } from '@/components/scan/ScanKit';
import { useLang } from '@/lib/LangContext';

// Une image d'accueil par type de commerce du point relais.
const IMAGES = {
  boulangerie: '/images/relais/boulangerie.svg',
  restaurant: '/images/relais/restaurant.svg',
  cafe: '/images/relais/cafe.svg',
};

function typeImage(type) {
  const value = String(type || '').toLowerCase();
  if (value.includes('boul')) return 'boulangerie';
  if (value.includes('rest')) return 'restaurant';
  return 'cafe';
}

export default function PanelAccueilRelais() {
  const { t } = useLang();
  const navigate = useNavigate();
  const [relais, setRelais] = useState(null);
  const [commandes, setCommandes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      if (!u?.email) { setLoading(false); return; }
      const rows = await base44.entities.PointRelais.filter({ gerant_email: u.email }, '-updated_date', 1);
      const r = rows?.[0] || null;
      setRelais(r);
      if (r?.id) {
        const cmds = await base44.entities.Commande.filter({ point_relais_id: r.id }, '-updated_date', 100).catch(() => []);
        setCommandes(cmds || []);
      }
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const type = typeImage(relais?.type_commerce);
  const typeLabel = t(`rel_home_type_${type}`);
  const auRelais = commandes.filter((c) => c.statut === 'au_relais');
  const enTransit = commandes.filter((c) => c.statut === 'en_transit');
  const expressCount = auRelais.filter((c) => c.mode_livraison === 'express').length;
  const collecteCount = auRelais.length - expressCount;
  const relayActive = Boolean(relais) && relais.actif !== false;

  if (loading) {
    return (
      <div className="bordero-copy" style={{ ...PAPER, padding: 'clamp(24px, 5vw, 36px)', textAlign: 'center', fontStyle: 'italic' }}>
        {t('rel_home_loading')}
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      {/* Image d'accueil selon le type de commerce */}
      <section style={{ ...PAPER, overflow: 'hidden', position: 'relative' }}>
        <div style={{ position: 'relative', height: 'clamp(170px, 34vw, 260px)' }}>
          <img
            src={IMAGES[type]}
            alt={typeLabel}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
          <div
            aria-hidden="true"
            style={{
              position: 'absolute', inset: 0,
              background: 'linear-gradient(180deg, rgba(26,16,8,0.02) 0%, rgba(26,16,8,0.78) 100%)',
            }}
          />
          <div style={{ position: 'absolute', left: 20, right: 20, bottom: 16, color: 'var(--creme)' }}>
            <div style={{ ...EYEBROW, color: 'rgba(255,248,234,0.85)' }}>{t('rel_home_eyebrow')}</div>
            <h1
              className="bordero-title"
              style={{ fontSize: 'clamp(24px, 5vw, 34px)', lineHeight: 1.1, margin: '6px 0 4px', color: 'var(--creme)' }}
            >
              {relais?.nom || t('rel_home_shop_fallback')}
            </h1>
            <p
              className="bordero-copy"
              style={{ fontSize: 14, fontStyle: 'italic', margin: 0, color: 'rgba(255,248,234,0.9)' }}
            >
              {t('rel_home_welcome', {
                type: typeLabel,
                city: relais?.ville || t('rel_home_city_missing'),
              })}
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: '12px 16px' }}>
          <span
            style={{
              ...PILL,
              borderColor: relayActive ? 'var(--statut-valide)' : 'var(--statut-alerte)',
              color: relayActive ? 'var(--statut-valide)' : 'var(--statut-alerte)',
            }}
          >
            {relayActive ? t('rel_home_open') : t('rel_home_closed')}
          </span>
          {relais?.horaires && <span style={PILL}>{relais.horaires}</span>}
          {relais?.telephone && <span style={PILL}>{relais.telephone}</span>}
        </div>
      </section>

      {/* Actions principales */}
      <section style={{ ...PAPER, padding: 16 }}>
        <div style={{ ...EYEBROW, marginBottom: 10 }}>{t('rel_home_actions_title')}</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button
            type="button"
            onClick={() => navigate('/scanner?mode=reception')}
            style={{
              background: 'var(--statut-valide)', color: 'var(--creme)', border: 'none',
              borderRadius: 'var(--bordero-radius-md)', padding: '16px 10px', cursor: 'pointer',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, textAlign: 'center',
            }}
          >
            <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 13, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase' }}>
              {t('rel_home_action_reception')}
            </span>
            <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 10, opacity: 0.9 }}>
              {t('rel_home_action_reception_hint')}
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/scanner?mode=depot')}
            style={{
              background: 'var(--statut-alerte)', color: 'var(--creme)', border: 'none',
              borderRadius: 'var(--bordero-radius-md)', padding: '16px 10px', cursor: 'pointer',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, textAlign: 'center',
            }}
          >
            <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 13, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase' }}>
              {t('rel_home_action_depot')}
            </span>
            <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 10, opacity: 0.9 }}>
              {t('rel_home_action_depot_hint')}
            </span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => navigate('/stock')}
          style={{
            width: '100%', marginTop: 10, padding: '12px 14px', cursor: 'pointer',
            background: 'var(--bordero-surface-strong)', color: 'var(--encre)',
            border: '1px solid var(--bordero-line-strong)', borderRadius: 'var(--bordero-radius-md)',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
          }}
        >
          <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 12, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--encre)' }}>
            {t('rel_home_action_inventaire')}
          </span>
          <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 10, color: 'var(--encre-douce)' }}>
            {t('rel_home_action_inventaire_hint')}
          </span>
        </button>
      </section>

      {/* Chiffres du comptoir */}
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
        <div style={{ ...PAPER, padding: '14px 16px' }}>
          <div style={EYEBROW}>{t('rel_home_stat_at_relay')}</div>
          <strong style={{ fontFamily: "'Playfair Display', serif", fontSize: 30, color: 'var(--bordeaux)' }}>{auRelais.length}</strong>
        </div>
        <div style={{ ...PAPER, padding: '14px 16px' }}>
          <div style={EYEBROW}>{t('rel_home_stat_in_transit')}</div>
          <strong style={{ fontFamily: "'Playfair Display', serif", fontSize: 30, color: 'var(--bordeaux)' }}>{enTransit.length}</strong>
        </div>
        <div style={{ ...PAPER, padding: '14px 16px', borderLeft: `4px solid ${MODE_META.express.tone}` }}>
          <div style={{ ...EYEBROW, color: MODE_META.express.tone }}>{t('rel_home_stat_express')}</div>
          <strong style={{ fontFamily: "'Playfair Display', serif", fontSize: 30, color: MODE_META.express.tone }}>{expressCount}</strong>
        </div>
        <div style={{ ...PAPER, padding: '14px 16px', borderLeft: `4px solid ${MODE_META.collectif.tone}` }}>
          <div style={{ ...EYEBROW, color: MODE_META.collectif.tone }}>{t('rel_home_stat_collecte')}</div>
          <strong style={{ fontFamily: "'Playfair Display', serif", fontSize: 30, color: MODE_META.collectif.tone }}>{collecteCount}</strong>
        </div>
      </section>

      {/* Derniers colis arrivés */}
      <section>
        <ScanRule label={t('rel_home_recent_title')} />
        {auRelais.length === 0 ? (
          <div className="bordero-note" style={{ textAlign: 'center' }}>{t('rel_home_empty')}</div>
        ) : auRelais.slice(0, 5).map((c) => {
          const mode = modeMeta(c.mode_livraison);
          return (
            <div
              key={c.id}
              style={{
                ...PAPER, padding: '12px 14px', marginBottom: 10,
                display: 'flex', alignItems: 'center', gap: 12, borderLeft: `4px solid ${mode.tone}`,
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="bordero-title" style={{ fontSize: 14, lineHeight: 1.25 }}>{c.livre_titre || t('rel_scan_book_fallback')}</div>
                <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 10, color: 'var(--encre-douce)', marginTop: 3 }}>
                  {c.livre_auteur || t('rel_scan_author_missing')}
                </div>
              </div>
              <span style={{ ...PILL, borderColor: mode.tone, color: mode.tone }}>
                {mode.icon} {t(mode.labelKey)}
              </span>
            </div>
          );
        })}
      </section>
    </div>
  );
}
