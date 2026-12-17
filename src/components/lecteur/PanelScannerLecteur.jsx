import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import BorderoSecurityPass from '@/components/security/BorderoSecurityPass';
import ScanConsole, { PAPER, EYEBROW, PILL, ScanStamp, ScanInfoRow, ScanRule, statutCommande, matchCommande } from '@/components/scan/ScanKit';
import { useLang } from '@/lib/LangContext';

const RANG_SUIVI = { payee: 1, en_preparation: 1, en_transit: 2, au_relais: 3, livree: 4 };

const ETAPES = [
  { key: 'rel_reader_step_paid', rang: 1 },
  { key: 'rel_reader_step_bought', rang: 2 },
  { key: 'rel_reader_step_arrived', rang: 3 },
  { key: 'rel_reader_step_pickup', rang: 4 },
];

function SuiviColis({ commande }) {
  const { t } = useLang();
  const rang = RANG_SUIVI[commande.statut] || 0;
  return (
    <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {ETAPES.map((etape) => {
        const fait = rang >= etape.rang;
        const courant = rang === etape.rang;
        return (
          <li
            key={etape.key}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '7px 0',
              borderBottom: '1px dashed rgba(110,30,46,0.14)',
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: 9,
                height: 9,
                borderRadius: '50%',
                flexShrink: 0,
                background: fait ? 'var(--statut-valide)' : 'transparent',
                border: `1.5px solid ${fait ? 'var(--statut-valide)' : 'var(--bordero-line-strong)'}`,
                boxShadow: courant ? '0 0 0 4px rgba(45,106,45,0.14)' : 'none',
              }}
            />
            <span
              style={{
                fontFamily: "'Inter', sans-serif",
                fontSize: 10,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                fontWeight: fait ? 700 : 500,
                color: fait ? 'var(--encre)' : 'var(--encre-douce)',
              }}
            >
              {t(etape.key)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default function PanelScannerLecteur() {
  const { t, locale } = useLang();
  const [user, setUser] = useState(null);
  const [commandes, setCommandes] = useState([]);
  const [found, setFound] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      setUser(u);
      if (!u?.email) { setLoading(false); return; }
      const rows = await base44.entities.Commande.filter({
        $or: [{ lecteur_email: u.email }, { created_by_id: u.id }, { created_by: u.email }],
      }, '-created_date', 100);
      setCommandes(rows || []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const auRelais = useMemo(() => commandes.filter((c) => c.statut === 'au_relais').length, [commandes]);

  const reset = () => {
    setFound(null);
    setError('');
    setNotice('');
  };

  const handleLookup = (raw) => {
    setError('');
    setNotice('');
    setFound(null);
    setWorking(true);
    const value = raw.trim();

    if (value.startsWith('BORDERO-SECURE:')) {
      setNotice(t('rel_reader_secure_qr_notice'));
      setWorking(false);
      return;
    }

    const match = commandes.find((commande) => matchCommande(commande, value, {
      fields: ['stripe_session_id', 'code_secret'],
      title: true,
    }));

    if (!match) {
      setError(t('rel_reader_not_found'));
    } else {
      setFound(match);
    }
    setWorking(false);
  };

  if (loading) {
    return <div style={{ ...PAPER, padding: 24, textAlign: 'center', ...EYEBROW }}>{t('rel_reader_loading')}</div>;
  }

  const statut = found ? statutCommande(found.statut, t) : null;

  return (
    <ScanConsole
      eyebrow={t('rel_reader_console_eyebrow')}
      title={t('rel_reader_console_title')}
      subtitle={t('rel_reader_console_subtitle')}
      chips={[
        { label: t('rel_reader_chip_tracked'), value: commandes.length },
        { label: t('rel_reader_chip_relay'), value: auRelais, tone: auRelais ? 'var(--statut-attente)' : undefined },
        { label: t('rel_reader_chip_reader'), value: user?.full_name?.split(' ')[0] || '—' },
      ]}
      scannerEyebrow={t('rel_reader_scanner_eyebrow')}
      scannerTitle={t('rel_reader_scanner_title')}
      scannerHint={t('rel_reader_scanner_hint')}
      placeholder={t('rel_reader_placeholder')}
      loading={working}
      error={error}
      notice={notice}
      hasResult={Boolean(found)}
      onLookup={handleLookup}
      onReset={reset}
      guide={[
        { step: '01', text: t('rel_reader_guide1') },
        { step: '02', text: t('rel_reader_guide2') },
        { step: '03', text: t('rel_reader_guide3') },
      ]}
    >
      {found && (
        <>
          <section style={{ ...PAPER, padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div style={{ minWidth: 0 }}>
                <div style={EYEBROW}>{t('rel_reader_identified')}</div>
                <div className="bordero-title" style={{ fontSize: 19, lineHeight: 1.2, marginTop: 4 }}>
                  {found.livre_titre || t('rel_reader_book_fallback')}
                </div>
                <div className="bordero-copy" style={{ fontSize: 13, fontStyle: 'italic' }}>
                  {found.livre_auteur || t('rel_reader_author_missing')}
                </div>
              </div>
              <ScanStamp tone={statut.tone}>{statut.label}</ScanStamp>
            </div>

            {found.visuel_bordero_url && (
              <img
                src={found.visuel_bordero_url}
                alt={t('rel_reader_alt_visual', { serie: found.visuel_bordero_serie || '' })}
                style={{ width: '100%', marginTop: 12, border: '1.5px solid var(--encre)' }}
              />
            )}

            <div style={{ marginTop: 12 }}>
              <ScanInfoRow label={t('rel_reader_code_colis')} value={found.visuel_bordero_code || found.visuel_bordero_serie} mono strong />
              <ScanInfoRow
                label={t('rel_reader_series_format')}
                value={[found.visuel_bordero_serie, found.format_livre_bordero].filter(Boolean).join(' · ')}
                mono
              />
              <ScanInfoRow label={t('rel_reader_pickup_relay')} value={found.point_relais_nom || found.zone_nom} />
              <ScanInfoRow label={t('rel_reader_mode')} value={found.mode_livraison === 'express' ? t('rel_reader_mode_express') : t('rel_reader_mode_collective')} />
              <ScanInfoRow
                label={t('rel_reader_deadline')}
                value={found.date_limite_collecte ? new Date(found.date_limite_collecte).toLocaleDateString(locale) : '—'}
              />
              <ScanInfoRow label={t('rel_reader_invoice')} value={found.facture_reference} mono />
            </div>

            {found.code_secret && (
              <div className="bordero-note" data-tone="attente" style={{ marginTop: 12 }}>
                {t('rel_reader_pickup_code', { code: found.code_secret })}
              </div>
            )}

            <ScanRule label={t('rel_reader_journey')} />
            <SuiviColis commande={found} />

            <div style={{ marginTop: 12 }}>
              <BorderoSecurityPass commande={found} />
            </div>

            {found.statut === 'en_transit' && (
              <div className="bordero-note" style={{ marginTop: 10 }}>
                {t('rel_reader_in_transit')}
              </div>
            )}
            {found.statut === 'livree' && (
              <div className="bordero-note" data-tone="valide" style={{ marginTop: 10 }}>
                {t('rel_reader_delivered')}
              </div>
            )}
          </section>

          <section style={{ ...PAPER, padding: 16 }}>
            <ScanRule label={t('rel_reader_printable_label')} />
            <div className="bordero-copy" style={{ fontSize: 13 }}>
              {t('rel_reader_label_explanation_before')} <strong>{found.visuel_bordero_code || found.visuel_bordero_serie}</strong>.
              {' '}{t('rel_reader_label_explanation_after')}
            </div>
          </section>
        </>
      )}

      {!found && commandes.length > 0 && (
        <section style={{ ...PAPER, padding: 16 }}>
          <ScanRule label={t('rel_reader_recent')} />
          {commandes.slice(0, 5).map((commande) => {
            const etat = statutCommande(commande.statut, t);
            return (
              <button
                key={commande.id}
                type="button"
                onClick={() => setFound(commande)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  width: '100%',
                  textAlign: 'left',
                  padding: '10px 0',
                  background: 'none',
                  border: 'none',
                  borderBottom: '1px dashed rgba(110,30,46,0.16)',
                  cursor: 'pointer',
                }}
              >
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontFamily: "'Playfair Display', serif", fontWeight: 700, fontSize: 14, color: 'var(--encre)' }}>
                    {commande.livre_titre || t('rel_reader_book_fallback')}
                  </span>
                  <span style={{ display: 'block', fontFamily: "'Inter', sans-serif", fontSize: 10, color: 'var(--encre-douce)', marginTop: 2 }}>
                    {commande.visuel_bordero_code || commande.visuel_bordero_serie || commande.facture_reference || '—'}
                  </span>
                </span>
                <span style={{ ...PILL, borderColor: etat.tone, color: etat.tone }}>{etat.label}</span>
              </button>
            );
          })}
        </section>
      )}

      {!found && commandes.length === 0 && (
        <div className="bordero-note" style={{ textAlign: 'center' }}>
          {t('rel_reader_no_parcels')}
        </div>
      )}
    </ScanConsole>
  );
}
