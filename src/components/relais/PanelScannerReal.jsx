import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import EtiquetteBorderoModal from '@/components/etagere/EtiquetteBorderoModal';
import ScanConsole, { PAPER, EYEBROW, ScanStamp, ScanInfoRow, statutCommande, matchCommande } from '@/components/scan/ScanKit';
import { useLang } from '@/lib/LangContext';
import { parseQrLibre } from '../../../base44/shared/qr';

export default function PanelScanner() {
  const { t, locale } = useLang();
  const [commande, setCommande] = useState(null);
  const [actionDone, setActionDone] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [relais, setRelais] = useState(null);
  const [etiquette, setEtiquette] = useState(false);

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      if (!u) return;
      const rows = await base44.entities.PointRelais.filter({ gerant_email: u.email });
      setRelais(rows?.[0] || null);
    }).catch(() => {});
  }, []);

  const reset = () => {
    setCommande(null);
    setActionDone(null);
    setError('');
    setNotice('');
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
        const res = await base44.functions.invoke('validerRetraitBordero', { token: value });
        if (!res.data?.valide) {
          setError(res.data?.raison || t('rel_scan_error_security_fallback'));
          setLoading(false);
          return;
        }
        setCommande(res.data.commande);
        setActionDone(res.data.action === 'reception_relais' ? 'depot' : 'retrait');
        setLoading(false);
        return;
      }

      const libre = parseQrLibre(value);
      if (libre) {
        const found = await base44.entities.Commande.get(libre.commandeId).catch(() => null);
        if (!found || String(found.qr_libre_texte || '').trim() !== libre.texte) {
          setError(t('rel_scan_not_found'));
        } else {
          setCommande(found);
          setNotice(t('rel_scan_counter_readonly'));
        }
        setLoading(false);
        return;
      }

      const rows = await base44.entities.Commande.list('-created_date', 300);
      let found = (rows || []).find((item) => matchCommande(item, value, { fields: ['stripe_session_id', 'code_secret'] }));

      // Ancien QR libre (texte seul) : accepté seulement s'il désigne une seule commande.
      if (!found) {
        const sameText = (rows || []).filter((item) => String(item.qr_libre_texte || '').trim() === value);
        if (sameText.length === 1) {
          found = sameText[0];
        } else if (sameText.length > 1) {
          const relayId = relais?.id ? String(relais.id) : '';
          const own = relayId ? sameText.filter((item) => String(item.point_relais_id || '') === relayId) : [];
          if (own.length === 1) found = own[0];
          else {
            setError(t('rel_scan_free_qr_ambiguous'));
            setLoading(false);
            return;
          }
        }
      }

      if (!found) {
        setError(t('rel_scan_not_found'));
      } else {
        setCommande(found);
        setNotice(t('rel_scan_counter_readonly'));
      }
    } catch {
      setError(t('rel_scan_read_error'));
    }
    setLoading(false);
  };

  const actionType = commande
    ? commande.statut === 'en_transit'
      ? 'depot'
      : commande.statut === 'au_relais'
        ? 'retrait'
        : null
    : null;

  const statut = commande ? statutCommande(commande.statut, t) : null;

  const chips = useMemo(() => ([
    { label: t('rel_scan_chip_stock'), value: relais?.stock_actuel ?? '—' },
    { label: t('rel_scan_chip_relay'), value: relais?.nom || '—' },
    { label: t('rel_scan_chip_city'), value: relais?.ville || '—' },
  ]), [relais, t]);

  return (
    <div style={{ display: 'grid', gap: 14 }}>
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
                <ScanStamp tone={actionDone === 'depot' ? 'var(--statut-transit)' : 'var(--statut-valide)'}>
                  {actionDone === 'depot' ? t('rel_scan_received_relay') : t('rel_scan_handed_over')}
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

            {!actionDone && actionType === 'depot' && (
              <div className="bordero-note" data-tone="transit" style={{ marginTop: 12 }}>
                {t('rel_scan_locked_deposit')}
              </div>
            )}
            {!actionDone && actionType === 'retrait' && (
              <div className="bordero-note" data-tone="valide" style={{ marginTop: 12 }}>
                {t('rel_scan_locked_pickup')}
              </div>
            )}
            {!actionDone && !actionType && (
              <div className="bordero-note" style={{ marginTop: 12 }}>
                {t('rel_scan_no_counter_action')}
              </div>
            )}
            {actionDone && (
              <div className="bordero-note" data-tone="valide" style={{ marginTop: 12 }}>
                {commande.recu_horodate || (actionDone === 'depot' ? t('rel_scan_deposit_saved') : t('rel_scan_pickup_done'))}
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
