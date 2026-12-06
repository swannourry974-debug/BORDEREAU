import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import EtiquetteBorderoModal from '@/components/etagere/EtiquetteBorderoModal';
import ScanConsole, { PAPER, EYEBROW, ScanStamp, ScanInfoRow, statutCommande, matchCommande } from '@/components/scan/ScanKit';

export default function PanelScanner() {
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
          setError(res.data?.raison || 'Échec d’authentification de sécurité Bordero : incohérence entre le visuel de commande et le code de validation.');
          setLoading(false);
          return;
        }
        setCommande(res.data.commande);
        setActionDone(res.data.action === 'reception_relais' ? 'depot' : 'retrait');
        setLoading(false);
        return;
      }

      const rows = await base44.entities.Commande.list('-created_date', 300);
      const found = (rows || []).find((item) => matchCommande(item, value, { fields: ['stripe_session_id', 'code_secret'] }));

      if (!found) {
        setError('Colis introuvable. Scannez le QR sécurisé Bordero, le code colis ou l’ISBN du livre.');
      } else {
        setCommande(found);
        setNotice('Recherche comptoir en lecture seule. La réception et la remise se valident uniquement par le QR sécurisé du voyageur ou du lecteur.');
      }
    } catch {
      setError('Erreur lors de la lecture du colis.');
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

  const statut = commande ? statutCommande(commande.statut) : null;

  const chips = useMemo(() => ([
    { label: 'Stock relais', value: relais?.stock_actuel ?? '—' },
    { label: 'Relais', value: relais?.nom || '—' },
    { label: 'Ville', value: relais?.ville || '—' },
  ]), [relais]);

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <ScanConsole
        eyebrow="Point relais · Comptoir"
        title="Scanner un colis"
        subtitle="Réception du voyageur et remise au lecteur se valident par le QR sécurisé, jamais par une donnée personnelle."
        chips={chips}
        scannerEyebrow="Bordero · Relais"
        scannerTitle="Scanner un bordero"
        scannerHint="Pointez la caméra vers le QR sécurisé du voyageur ou du lecteur, ou vers le code colis."
        placeholder="QR sécurisé, code colis, ISBN…"
        loading={loading}
        error={error}
        notice={notice}
        hasResult={Boolean(commande)}
        onLookup={handleLookup}
        onReset={reset}
        guide={[
          { step: '01', text: 'Le voyageur présente le QR sécurisé de son application : le dépôt est validé automatiquement.' },
          { step: '02', text: 'Le colis est rangé et repéré par son code colis imprimé sur l’étiquette A6.' },
          { step: '03', text: 'À la remise, le lecteur présente son QR sécurisé et son code à 3 chiffres.' },
          { step: '04', text: 'En cas de doute, recherchez le code colis : le visuel officiel confirme le bon livre.' },
        ]}
      >
        {commande && (
          <section style={{ ...PAPER, padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div style={{ minWidth: 0 }}>
                <div style={EYEBROW}>{actionDone ? 'Mouvement enregistré' : 'Colis identifié'}</div>
                <div className="bordero-title" style={{ fontSize: 19, lineHeight: 1.2, marginTop: 4 }}>
                  {commande.livre_titre || 'Livre Bordero'}
                </div>
                <div className="bordero-copy" style={{ fontSize: 13, fontStyle: 'italic' }}>
                  {commande.livre_auteur || 'Auteur non renseigné'}
                </div>
              </div>
              {actionDone ? (
                <ScanStamp tone={actionDone === 'depot' ? 'var(--statut-transit)' : 'var(--statut-valide)'}>
                  {actionDone === 'depot' ? 'Reçu au relais' : 'Remis'}
                </ScanStamp>
              ) : (
                <ScanStamp tone={statut.tone}>{statut.label}</ScanStamp>
              )}
            </div>

            {commande.visuel_bordero_url && (
              <img
                src={commande.visuel_bordero_url}
                alt={`Visuel sécurisé Bordero ${commande.visuel_bordero_serie || ''}`}
                style={{ width: '100%', marginTop: 12, border: '1.5px solid var(--encre)' }}
              />
            )}

            <div style={{ marginTop: 12 }}>
              <ScanInfoRow label="Code colis" value={commande.visuel_bordero_code || commande.visuel_bordero_serie} mono strong />
              <ScanInfoRow label="Série · format" value={[commande.visuel_bordero_serie, commande.format_livre_bordero].filter(Boolean).join(' · ')} mono />
              <ScanInfoRow label="Destination" value={commande.point_relais_nom || commande.zone_nom} />
              <ScanInfoRow label="Mode" value={commande.mode_livraison === 'express' ? 'Express' : 'Collectif'} />
              <ScanInfoRow label="Entrée relais" value={commande.date_arrivee_relais ? new Date(commande.date_arrivee_relais).toLocaleDateString('fr-FR') : '—'} />
              <ScanInfoRow label="Retrait" value={commande.date_retrait ? new Date(commande.date_retrait).toLocaleDateString('fr-FR') : '—'} />
            </div>

            {!actionDone && actionType === 'depot' && (
              <div className="bordero-note" data-tone="transit" style={{ marginTop: 12 }}>
                Réception verrouillée : scannez le QR sécurisé présenté par le voyageur pour valider le visuel, la taille S/M/L et le hash de sécurité.
              </div>
            )}
            {!actionDone && actionType === 'retrait' && (
              <div className="bordero-note" data-tone="valide" style={{ marginTop: 12 }}>
                Remise verrouillée : scannez le QR sécurisé de l’étagère du lecteur pour valider le visuel officiel, la taille physique et le hash de sécurité.
              </div>
            )}
            {!actionDone && !actionType && (
              <div className="bordero-note" style={{ marginTop: 12 }}>
                Aucune action de comptoir pour ce statut. Le colis n’est ni en transit, ni au relais.
              </div>
            )}
            {actionDone && (
              <div className="bordero-note" data-tone="valide" style={{ marginTop: 12 }}>
                {commande.recu_horodate || (actionDone === 'depot' ? 'Le livre est enregistré dans votre stock.' : 'Le lecteur a récupéré son livre.')}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
              <button
                type="button"
                onClick={() => setEtiquette(true)}
                className="bordero-action-secondary"
                style={{ padding: '11px 16px', fontSize: 10 }}
              >
                Imprimer l’étiquette du colis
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
