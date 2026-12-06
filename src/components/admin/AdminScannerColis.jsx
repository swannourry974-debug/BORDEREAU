import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import EtiquetteBorderoModal from '@/components/etagere/EtiquetteBorderoModal';
import ScanConsole, { PAPER, ScanInfoRow, ScanRule, ScanStamp, EYEBROW, statutCommande, matchCommande } from '@/components/scan/ScanKit';

export default function AdminScannerColis() {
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
      .catch(() => setError('Chargement des colis impossible.'))
      .finally(() => setLoading(false));
  }, []);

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
      setError('Aucun colis ne correspond à cette recherche. Essayez le code colis, l’ID commande, l’ISBN ou l’e-mail.');
    } else {
      setFound(match);
      setNotice('Vue support en lecture seule : aucune réception, remise ou facture n’est modifiée depuis cet écran.');
    }
    setWorking(false);
  };

  if (loading) {
    return <div style={{ ...PAPER, padding: 24, textAlign: 'center', ...EYEBROW }}>Chargement des colis…</div>;
  }

  const statut = found ? statutCommande(found.statut) : null;

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <ScanConsole
        eyebrow="Admin · Support comptoir"
        title="Scanner / rechercher un colis"
        subtitle="Retrouvez un colis par son étiquette pour répondre au relais, au lecteur ou au voyageur."
        chips={[
          { label: 'Colis', value: commandes.length },
          { label: 'Au relais', value: compteurs.auRelais, tone: compteurs.auRelais ? 'var(--statut-attente)' : undefined },
          { label: 'En transit', value: compteurs.transit, tone: compteurs.transit ? 'var(--statut-transit)' : undefined },
          { label: 'Litiges', value: compteurs.litiges, tone: compteurs.litiges ? 'var(--statut-alerte)' : undefined },
        ]}
        scannerEyebrow="Bordero · Admin"
        scannerTitle="Scanner une étiquette"
        scannerHint="Scannez le QR du colis ou le code-barres ISBN, ou importez une photo."
        placeholder="Code colis, ID, ISBN, e-mail…"
        loading={working}
        error={error}
        notice={notice}
        hasResult={Boolean(found)}
        onLookup={handleLookup}
        onReset={reset}
        guide={[
          { step: '01', text: 'Scannez l’étiquette A6 ou saisissez le code colis pour retrouver la commande.' },
          { step: '02', text: 'Vérifiez le statut, le relais, le visuel et le voyageur avant de répondre au comptoir.' },
          { step: '03', text: 'Réimprimez l’étiquette si le relais l’a perdue — le code reste identique.' },
        ]}
      >
        {found && (
          <section style={{ ...PAPER, padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div style={{ minWidth: 0 }}>
                <div style={EYEBROW}>Colis retrouvé</div>
                <div className="bordero-title" style={{ fontSize: 19, lineHeight: 1.2, marginTop: 4 }}>
                  {found.livre_titre || 'Livre Bordero'}
                </div>
                <div className="bordero-copy" style={{ fontSize: 13, fontStyle: 'italic' }}>
                  {found.livre_auteur || 'Auteur non renseigné'}
                </div>
              </div>
              <ScanStamp tone={statut.tone}>{statut.label}</ScanStamp>
            </div>

            {found.visuel_bordero_url && (
              <img
                src={found.visuel_bordero_url}
                alt={`Visuel Bordero ${found.visuel_bordero_serie || ''}`}
                style={{ width: '100%', marginTop: 12, border: '1.5px solid var(--encre)' }}
              />
            )}

            <div style={{ marginTop: 12 }}>
              <ScanInfoRow label="Code colis" value={found.visuel_bordero_code || found.visuel_bordero_serie} mono strong />
              <ScanInfoRow label="Série · format" value={[found.visuel_bordero_serie, found.format_livre_bordero].filter(Boolean).join(' · ')} mono />
              <ScanInfoRow label="ID commande" value={found.id} mono />
              <ScanInfoRow label="Lecteur" value={found.lecteur_email} mono />
              <ScanInfoRow label="Voyageur" value={found.voyageur_email || 'Non assigné'} mono />
              <ScanInfoRow label="Relais" value={found.point_relais_nom || found.zone_nom} />
              <ScanInfoRow label="Mode" value={found.mode_livraison === 'express' ? 'Express' : 'Collectif'} />
              <ScanInfoRow label="ISBN" value={found.code_barre_isbn} mono />
              <ScanInfoRow label="Montant" value={found.montant_paye != null ? `${Number(found.montant_paye).toFixed(2)} €` : '—'} />
              <ScanInfoRow label="Facture" value={found.facture_reference} mono />
              <ScanInfoRow label="Facture envoyée le" value={found.facture_envoyee_le ? new Date(found.facture_envoyee_le).toLocaleDateString('fr-FR') : '—'} />
              <ScanInfoRow label="Entrée relais" value={found.date_arrivee_relais ? new Date(found.date_arrivee_relais).toLocaleDateString('fr-FR') : '—'} />
              <ScanInfoRow label="Retrait" value={found.date_retrait ? new Date(found.date_retrait).toLocaleDateString('fr-FR') : '—'} />
            </div>

            {found.alerte_securite_bordero && (
              <div className="bordero-note" data-tone="alerte" style={{ marginTop: 12 }}>
                Alerte sécurité : {found.alerte_securite_bordero}
              </div>
            )}
            {found.alerte_prix_livre && (
              <div className="bordero-note" data-tone="attente" style={{ marginTop: 12 }}>
                Alerte prix : {found.alerte_prix_livre}
              </div>
            )}

            <ScanRule label="Action support" />
            <button
              type="button"
              onClick={() => setEtiquette(true)}
              className="bordero-action-secondary"
              style={{ width: '100%', padding: '11px 16px', fontSize: 10 }}
            >
              Imprimer / réimprimer l’étiquette A6
            </button>
          </section>
        )}
      </ScanConsole>

      {etiquette && found && <EtiquetteBorderoModal commande={found} onClose={() => setEtiquette(false)} />}
    </div>
  );
}
