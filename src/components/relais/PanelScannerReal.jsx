import React, { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import EtiquetteBorderoModal from '@/components/etagere/EtiquetteBorderoModal';
import ScanConsole, { PAPER, EYEBROW, ScanStamp, ScanInfoRow, statutCommande, matchCommande } from '@/components/scan/ScanKit';
import { useLang } from '@/lib/LangContext';
import { resoudreScanRelais } from '../../../base44/shared/relaisScan';

// Deux actions de comptoir : Réception (vert, le colis entre au relais) et
// Dépôt (rouge, le colis est remis au lecteur et sort de l'inventaire).
const MODES = {
  reception: { tone: 'var(--statut-valide)', labelKey: 'rel_scan_mode_reception', hintKey: 'rel_scan_mode_reception_hint' },
  depot: { tone: 'var(--statut-alerte)', labelKey: 'rel_scan_mode_depot', hintKey: 'rel_scan_mode_depot_hint' },
};

const actionFromStatut = (statut) => {
  if (statut === 'en_transit') return 'reception';
  if (statut === 'au_relais') return 'depot';
  return null;
};

export default function PanelScanner() {
  const { t, locale } = useLang();
  const location = useLocation();
  const [mode, setMode] = useState('reception');
  const [commande, setCommande] = useState(null);
  const [actionDone, setActionDone] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [relais, setRelais] = useState(null);
  const [etiquette, setEtiquette] = useState(false);

  const loadRelais = async () => {
    const u = await base44.auth.me();
    if (!u) return;
    const rows = await base44.entities.PointRelais.filter({ gerant_email: u.email });
    setRelais(rows?.[0] || null);
  };

  useEffect(() => {
    loadRelais().catch(() => {});
  }, []);

  // Le bouton Réception ou Dépôt de la page d'accueil ouvre /scanner?mode=…
  useEffect(() => {
    const requested = new URLSearchParams(location.search).get('mode');
    if (requested === 'reception' || requested === 'depot') {
      setMode(requested);
      setCommande(null);
      setActionDone(null);
      setError('');
      setNotice('');
    }
  }, [location.search]);

  const reset = () => {
    setCommande(null);
    setActionDone(null);
    setError('');
    setNotice('');
  };

  const selectMode = (nextMode) => {
    setMode(nextMode);
    reset();
  };

  const handleLookup = async (raw) => {
    setCommande(null);
    setActionDone(null);
    setError('');
    setNotice('');
    setLoading(true);
    const value = raw.trim();

    try {
      if (value.startsWith('BORDERO-SECURE:')) {
        let res;
        try {
          res = await base44.functions.invoke('validerRetraitBordero', { token: value, expectedAction: mode });
        } catch (invokeError) {
          setError(invokeError?.data?.raison || invokeError?.data?.error || t('rel_scan_error_security_fallback'));
          setLoading(false);
          return;
        }
        if (!res.data?.valide) {
          setError(res.data?.raison || t('rel_scan_error_security_fallback'));
          setLoading(false);
          return;
        }
        setCommande(res.data.commande);
        setActionDone(res.data.action === 'reception_relais' ? 'reception' : 'depot');
        loadRelais().catch(() => {});
        setLoading(false);
        return;
      }

      const resultat = await resoudreScanRelais(value, {
        getCommande: (id) => base44.entities.Commande.get(id),
        listCommandes: () => base44.entities.Commande.list('-created_date', 300),
        relaisId: relais?.id ? String(relais.id) : '',
        matchCommande: (item, scan) => matchCommande(item, scan, { fields: ['stripe_session_id', 'code_secret'] }),
      });
      if (resultat.errorKey) {
        setError(t(resultat.errorKey));
        setLoading(false);
        return;
      }
      const found = resultat.commande;
      const expected = actionFromStatut(found.statut);
      setCommande(found);
      if (expected && expected !== mode) {
        setNotice(t('rel_scan_expected_mismatch', { action: t(MODES[expected].labelKey) }));
      } else {
        setNotice(t('rel_scan_counter_readonly'));
      }
    } catch {
      setError(t('rel_scan_read_error'));
    }
    setLoading(false);
  };

  const actionType = commande ? actionFromStatut(commande.statut) : null;
  const statut = commande ? statutCommande(commande.statut, t) : null;

  const chips = useMemo(() => ([
    { label: t('rel_scan_chip_stock'), value: relais?.stock_actuel ?? '—' },
    { label: t('rel_scan_chip_relay'), value: relais?.nom || '—' },
    { label: t('rel_scan_chip_city'), value: relais?.ville || '—' },
  ]), [relais, t]);

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      {/* Choix de l'action : bouton vert Réception / bouton rouge Dépôt */}
      <section style={{ ...PAPER, padding: 14 }}>
        <div style={EYEBROW}>{t('rel_scan_mode_title')}</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 10 }}>
          {['reception', 'depot'].map((value) => {
            const cfg = MODES[value];
            const active = mode === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => selectMode(value)}
                aria-pressed={active}
                style={{
                  background: cfg.tone,
                  color: 'var(--creme)',
                  border: active ? '3px solid var(--encre)' : '3px solid transparent',
                  borderRadius: 'var(--bordero-radius-md)',
                  padding: '14px 10px',
                  cursor: 'pointer',
                  opacity: active ? 1 : 0.55,
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, textAlign: 'center',
                }}
              >
                <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 14, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                  {t(cfg.labelKey)}
                </span>
                <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 10, opacity: 0.92 }}>
                  {t(cfg.hintKey)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <ScanConsole
        eyebrow={t('rel_scan_console_eyebrow')}
        title={t('rel_scan_console_title')}
        subtitle={t('rel_scan_console_subtitle')}
        chips={chips}
        scannerEyebrow={t('rel_scan_modal_eyebrow')}
        scannerTitle={t('rel_scan_modal_title')}
        scannerHint={t('rel_scan_modal_hint')}
        placeholder={t('rel_scan_placeholder')}
        loading={loading}
        error={error}
        notice={notice}
        hasResult={Boolean(commande)}
        onLookup={handleLookup}
        onReset={reset}
        guide={[
          { step: '01', text: t('rel_scan_guide1') },
          { step: '02', text: t('rel_scan_guide2') },
          { step: '03', text: t('rel_scan_guide3') },
          { step: '04', text: t('rel_scan_guide4') },
        ]}
      >
        {commande && (
          <section style={{ ...PAPER, padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div style={{ minWidth: 0 }}>
                <div style={EYEBROW}>{actionDone ? t('rel_scan_movement_saved') : t('rel_scan_parcel_identified')}</div>
                <div className="bordero-title" style={{ fontSize: 19, lineHeight: 1.2, marginTop: 4 }}>
                  {commande.livre_titre || t('rel_scan_book_fallback')}
                </div>
                <div className="bordero-copy" style={{ fontSize: 13, fontStyle: 'italic' }}>
                  {commande.livre_auteur || t('rel_scan_author_missing')}
                </div>
              </div>
              {actionDone ? (
                <ScanStamp tone={actionDone === 'reception' ? 'var(--statut-valide)' : 'var(--statut-alerte)'}>
                  {actionDone === 'reception' ? t('rel_scan_received_relay') : t('rel_scan_handed_over')}
                </ScanStamp>
              ) : (
                <ScanStamp tone={statut.tone}>{statut.label}</ScanStamp>
              )}
            </div>

            {commande.visuel_bordero_url && (
              <img
                src={commande.visuel_bordero_url}
                alt={t('rel_scan_alt_visual', { serie: commande.visuel_bordero_serie || '' })}
                style={{ width: '100%', marginTop: 12, border: '1.5px solid var(--encre)' }}
              />
            )}

            <div style={{ marginTop: 12 }}>
              <ScanInfoRow label={t('rel_scan_package_code')} value={commande.visuel_bordero_code || commande.visuel_bordero_serie} mono strong />
              <ScanInfoRow label={t('rel_scan_series_format')} value={[commande.visuel_bordero_serie, commande.format_livre_bordero].filter(Boolean).join(' · ')} mono />
              <ScanInfoRow label={t('rel_scan_destination')} value={commande.point_relais_nom || commande.zone_nom} />
              <ScanInfoRow label={t('rel_scan_mode')} value={commande.mode_livraison === 'express' ? t('rel_scan_mode_express') : t('rel_scan_mode_collective')} />
              <ScanInfoRow label={t('rel_scan_relay_entry')} value={commande.date_arrivee_relais ? new Date(commande.date_arrivee_relais).toLocaleDateString(locale) : '—'} />
              <ScanInfoRow label={t('rel_scan_pickup')} value={commande.date_retrait ? new Date(commande.date_retrait).toLocaleDateString(locale) : '—'} />
            </div>

            {!actionDone && actionType === 'reception' && (
              <div className="bordero-note" data-tone="valide" style={{ marginTop: 12 }}>
                {t('rel_scan_locked_reception')}
              </div>
            )}
            {!actionDone && actionType === 'depot' && (
              <div className="bordero-note" data-tone="alerte" style={{ marginTop: 12 }}>
                {t('rel_scan_locked_depot')}
              </div>
            )}
            {!actionDone && !actionType && (
              <div className="bordero-note" style={{ marginTop: 12 }}>
                {t('rel_scan_no_counter_action')}
              </div>
            )}
            {actionDone && (
              <div className="bordero-note" data-tone={actionDone === 'reception' ? 'valide' : 'alerte'} style={{ marginTop: 12 }}>
                {commande.recu_horodate || (actionDone === 'reception' ? t('rel_scan_deposit_saved') : t('rel_scan_pickup_done'))}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
              <button
                type="button"
                onClick={() => setEtiquette(true)}
                className="bordero-action-secondary"
                style={{ padding: '11px 16px', fontSize: 10 }}
              >
                {t('rel_scan_print_label')}
              </button>
            </div>
          </section>
        )}
      </ScanConsole>

      {etiquette && commande && (
        <EtiquetteBorderoModal commande={commande} onClose={() => setEtiquette(false)} />
      )}
    </div>
  );
}
