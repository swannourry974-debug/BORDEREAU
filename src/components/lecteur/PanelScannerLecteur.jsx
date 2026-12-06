import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import BorderoSecurityPass from '@/components/security/BorderoSecurityPass';
import ScanConsole, { PAPER, EYEBROW, PILL, ScanStamp, ScanInfoRow, ScanRule, statutCommande, matchCommande } from '@/components/scan/ScanKit';

const RANG_SUIVI = { payee: 1, en_preparation: 1, en_transit: 2, au_relais: 3, livree: 4 };

const ETAPES = [
  { label: 'Paiement validé', rang: 1 },
  { label: 'Livre acheté par le voyageur', rang: 2 },
  { label: 'Colis arrivé au relais', rang: 3 },
  { label: 'Retrait au comptoir', rang: 4 },
];

function SuiviColis({ commande }) {
  const rang = RANG_SUIVI[commande.statut] || 0;
  return (
    <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {ETAPES.map((etape) => {
        const fait = rang >= etape.rang;
        const courant = rang === etape.rang;
        return (
          <li
            key={etape.label}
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
              {etape.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default function PanelScannerLecteur() {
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
      setNotice('Ce QR est votre pass de retrait personnel : présentez-le au comptoir du relais. Pour suivre le colis, scannez l’étiquette ou saisissez son code colis.');
      setWorking(false);
      return;
    }

    const match = commandes.find((commande) => matchCommande(commande, value, {
      fields: ['stripe_session_id', 'code_secret'],
      title: true,
    }));

    if (!match) {
      setError('Aucun colis de votre étagère ne correspond à ce code. Vérifiez le code colis imprimé sous le visuel.');
    } else {
      setFound(match);
    }
    setWorking(false);
  };

  if (loading) {
    return <div style={{ ...PAPER, padding: 24, textAlign: 'center', ...EYEBROW }}>Chargement de vos colis…</div>;
  }

  const statut = found ? statutCommande(found.statut) : null;

  return (
    <ScanConsole
      eyebrow="Lecteur · Suivi de colis"
      title="Scanner mon étiquette"
      subtitle="Un scan suffit pour savoir où en est votre livre, du paiement jusqu’au comptoir du relais."
      chips={[
        { label: 'Colis suivis', value: commandes.length },
        { label: 'Au relais', value: auRelais, tone: auRelais ? 'var(--statut-attente)' : undefined },
        { label: 'Lecteur', value: user?.full_name?.split(' ')[0] || '—' },
      ]}
      scannerEyebrow="Bordero · Lecteur"
      scannerTitle="Scanner mon colis"
      scannerHint="Scannez le QR de suivi ou le code colis imprimé sur votre étiquette Bordero."
      placeholder="Code colis (S04-K7M2), ISBN ou ID commande…"
      loading={working}
      error={error}
      notice={notice}
      hasResult={Boolean(found)}
      onLookup={handleLookup}
      onReset={reset}
      guide={[
        { step: '01', text: 'Scannez l’étiquette collée sur le livre ou saisissez son code colis.' },
        { step: '02', text: 'Bordero affiche le statut réel, le relais de destination et la date limite de retrait.' },
        { step: '03', text: 'Au relais, présentez le QR sécurisé et votre code à 3 chiffres — jamais vos coordonnées.' },
      ]}
    >
      {found && (
        <>
          <section style={{ ...PAPER, padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div style={{ minWidth: 0 }}>
                <div style={EYEBROW}>Colis identifié</div>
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
              <ScanInfoRow
                label="Série · format"
                value={[found.visuel_bordero_serie, found.format_livre_bordero].filter(Boolean).join(' · ')}
                mono
              />
              <ScanInfoRow label="Relais de retrait" value={found.point_relais_nom || found.zone_nom} />
              <ScanInfoRow label="Mode" value={found.mode_livraison === 'express' ? 'Express' : 'Collectif'} />
              <ScanInfoRow
                label="Date limite"
                value={found.date_limite_collecte ? new Date(found.date_limite_collecte).toLocaleDateString('fr-FR') : '—'}
              />
              <ScanInfoRow label="Facture" value={found.facture_reference} mono />
            </div>

            {found.code_secret && (
              <div className="bordero-note" data-tone="attente" style={{ marginTop: 12 }}>
                Code de retrait : <strong>{found.code_secret}</strong> — à donner au comptoir avec le QR sécurisé.
              </div>
            )}

            <ScanRule label="Parcours du colis" />
            <SuiviColis commande={found} />

            <div style={{ marginTop: 12 }}>
              <BorderoSecurityPass commande={found} />
            </div>

            {found.statut === 'en_transit' && (
              <div className="bordero-note" style={{ marginTop: 10 }}>
                Votre livre est en route vers le relais. Vous recevrez le pass de retrait dès son arrivée.
              </div>
            )}
            {found.statut === 'livree' && (
              <div className="bordero-note" data-tone="valide" style={{ marginTop: 10 }}>
                Colis remis. Bonne lecture — votre étagère est à jour.
              </div>
            )}
          </section>

          <section style={{ ...PAPER, padding: 16 }}>
            <ScanRule label="Étiquette imprimable" />
            <div className="bordero-copy" style={{ fontSize: 13 }}>
              Le relais retrouve votre colis uniquement par le code <strong>{found.visuel_bordero_code || found.visuel_bordero_serie}</strong>.
              Aucune donnée personnelle n’est imprimée sur le livre.
            </div>
          </section>
        </>
      )}

      {!found && commandes.length > 0 && (
        <section style={{ ...PAPER, padding: 16 }}>
          <ScanRule label="Mes colis récents" />
          {commandes.slice(0, 5).map((commande) => {
            const etat = statutCommande(commande.statut);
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
                    {commande.livre_titre || 'Livre Bordero'}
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
          Aucun colis enregistré pour l’instant. Une commande validée apparaîtra ici avec son code de suivi.
        </div>
      )}
    </ScanConsole>
  );
}
