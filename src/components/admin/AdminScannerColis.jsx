import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import EtiquetteBorderoModal from '@/components/etagere/EtiquetteBorderoModal';
import ScanConsole, { PAPER, ScanInfoRow, ScanRule, ScanStamp, EYEBROW, statutCommande, matchCommande } from '@/components/scan/ScanKit';
import { useLang } from '@/lib/LangContext';

export default function AdminScannerColis() {
  const { t, locale } = useLang();
  const [commandes, setCommandes] = useState([]);
  const [found, setFound] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [etiquette, setEtiquette] = useState(false);

  useEffect(() => {
    base44.entities.Commande.list('-created_date', 500)
      .then((rows) => setCommandes(rows || []))
      .catch(() => setError(t('adm_scan_load_error')))
      .finally(() => setLoading(false));
  }, [t]);

  const compteurs = useMemo(() => ({
    auRelais: commandes.filter((c) => c.statut === 'au_relais').length,
    transit: commandes.filter((c) => c.statut === 'en_transit').length,
    litiges: commandes.filter((c) => c.statut === 'litige').length,
  }), [commandes]);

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

    const match = commandes.find((commande) => matchCommande(commande, value, {
      fields: ['stripe_session_id', 'code_secret', 'lecteur_email', 'voyageur_email'],
      title: true,
    }));

    if (!match) {
      setError(t('adm_scan_not_found'));
    } else {
      setFound(match);
      setNotice(t('adm_scan_readonly_notice'));
    }
    setWorking(false);
  };

  if (loading) {
    return <div style={{ ...PAPER, padding: 24, textAlign: 'center', ...EYEBROW }}>{t('adm_scan_loading')}</div>;
  }

  const statut = found ? statutCommande(found.statut, t) : null;

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <ScanConsole
        eyebrow={t('adm_scan_eyebrow')}
        title={t('adm_scan_title')}
        subtitle={t('adm_scan_subtitle')}
        chips={[
          { label: t('adm_scan_chip_parcels'), value: commandes.length },
          { label: t('adm_scan_chip_relay'), value: compteurs.auRelais, tone: compteurs.auRelais ? 'var(--statut-attente)' : undefined },
          { label: t('adm_col_transit'), value: compteurs.transit, tone: compteurs.transit ? 'var(--statut-transit)' : undefined },
          { label: t('adm_report_disputes'), value: compteurs.litiges, tone: compteurs.litiges ? 'var(--statut-alerte)' : undefined },
        ]}
        scannerEyebrow={t('adm_scan_scanner_eyebrow')}
        scannerTitle={t('adm_scan_scanner_title')}
        scannerHint={t('adm_scan_scanner_hint')}
        placeholder={t('adm_scan_placeholder')}
        loading={working}
        error={error}
        notice={notice}
        hasResult={Boolean(found)}
        onLookup={handleLookup}
        onReset={reset}
        guide={[
          { step: '01', text: t('adm_scan_guide_1') },
          { step: '02', text: t('adm_scan_guide_2') },
          { step: '03', text: t('adm_scan_guide_3') },
        ]}
      >
        {found && (
          <section style={{ ...PAPER, padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div style={{ minWidth: 0 }}>
                <div style={EYEBROW}>{t('adm_scan_found')}</div>
                <div className="bordero-title" style={{ fontSize: 19, lineHeight: 1.2, marginTop: 4 }}>
                  {found.livre_titre || t('adm_book_bordero')}
                </div>
                <div className="bordero-copy" style={{ fontSize: 13, fontStyle: 'italic' }}>
                  {found.livre_auteur || t('adm_author_missing')}
                </div>
              </div>
              <ScanStamp tone={statut.tone}>{statut.label}</ScanStamp>
            </div>

            {found.visuel_bordero_url && (
              <img
                src={found.visuel_bordero_url}
                alt={t('adm_scan_visual_alt', { serie: found.visuel_bordero_serie || '' })}
                style={{ width: '100%', marginTop: 12, border: '1.5px solid var(--encre)' }}
              />
            )}

            <div style={{ marginTop: 12 }}>
              <ScanInfoRow label={t('adm_scan_code')} value={found.visuel_bordero_code || found.visuel_bordero_serie} mono strong />
              <ScanInfoRow label={t('adm_scan_series_format')} value={[found.visuel_bordero_serie, found.format_livre_bordero].filter(Boolean).join(' · ')} mono />
              <ScanInfoRow label={t('adm_scan_order_id')} value={found.id} mono />
              <ScanInfoRow label={t('adm_col_reader')} value={found.lecteur_email} mono />
              <ScanInfoRow label={t('adm_traveler')} value={found.voyageur_email || t('adm_scan_unassigned')} mono />
              <ScanInfoRow label={t('adm_scan_relay')} value={found.point_relais_nom || found.zone_nom} />
              <ScanInfoRow label={t('adm_scan_mode')} value={found.mode_livraison === 'express' ? 'Express' : t('adm_mode_collective_label')} />
              <ScanInfoRow label={t('adm_scan_isbn')} value={found.code_barre_isbn} mono />
              <ScanInfoRow label={t('adm_col_amount')} value={found.montant_paye != null ? `${Number(found.montant_paye).toFixed(2)} €` : '—'} />
              <ScanInfoRow label={t('adm_scan_invoice')} value={found.facture_reference} mono />
              <ScanInfoRow label={t('adm_scan_invoice_sent')} value={found.facture_envoyee_le ? new Date(found.facture_envoyee_le).toLocaleDateString(locale) : '—'} />
              <ScanInfoRow label={t('adm_scan_relay_entry')} value={found.date_arrivee_relais ? new Date(found.date_arrivee_relais).toLocaleDateString(locale) : '—'} />
              <ScanInfoRow label={t('adm_scan_pickup')} value={found.date_retrait ? new Date(found.date_retrait).toLocaleDateString(locale) : '—'} />
            </div>

            {found.alerte_securite_bordero && (
              <div className="bordero-note" data-tone="alerte" style={{ marginTop: 12 }}>
                {t('adm_scan_security_alert', { value: found.alerte_securite_bordero })}
              </div>
            )}
            {found.alerte_prix_livre && (
              <div className="bordero-note" data-tone="attente" style={{ marginTop: 12 }}>
                {t('adm_scan_price_alert', { value: found.alerte_prix_livre })}
              </div>
            )}

            <ScanRule label={t('adm_scan_action_support')} />
            <button
              type="button"
              onClick={() => setEtiquette(true)}
              className="bordero-action-secondary"
              style={{ width: '100%', padding: '11px 16px', fontSize: 10 }}
            >
              {t('adm_scan_print_label')}
            </button>
          </section>
        )}
      </ScanConsole>

      {etiquette && found && <EtiquetteBorderoModal commande={found} onClose={() => setEtiquette(false)} />}
    </div>
  );
}
