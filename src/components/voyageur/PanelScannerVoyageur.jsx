import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { preloadOnIdle } from '@/lib/preload';
import ScanConsole, { PAPER, EYEBROW, PILL, ScanStamp, ScanInfoRow, ScanRule, statutCommande, matchCommande } from '@/components/scan/ScanKit';

const loadScanValidation = () => import('@/components/missions/ScanValidation');
const ScanValidation = lazy(loadScanValidation);
const loadJustificatifPhotoModal = () => import('./JustificatifPhotoModal');
const JustificatifPhotoModal = lazy(loadJustificatifPhotoModal);

const validationLabel = (status) => {
  if (status === 'validee') return 'Validée';
  if (status === 'rejetee') return 'Rejetée';
  return 'En attente';
};

const asArray = (result) => result?.items || result || [];

export default function PanelScannerVoyageur() {
  const [missions, setMissions] = useState([]);
  const [commandes, setCommandes] = useState([]);
  const [selectedMission, setSelectedMission] = useState(null);
  const [photoMission, setPhotoMission] = useState(null);
  const [found, setFound] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [working, setWorking] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const user = await base44.auth.me();
    if (!user?.email) { setLoading(false); return; }
    const [userMissions, userCommandes] = await Promise.all([
      base44.entities.MissionVoyageur.filter({ voyageur_email: user.email }, '-updated_date', 100),
      base44.entities.Commande.filter({ voyageur_email: user.email }, '-updated_date', 100),
    ]);
    setMissions(asArray(userMissions));
    setCommandes(asArray(userCommandes));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  useEffect(() => { preloadOnIdle([loadScanValidation, loadJustificatifPhotoModal]); }, []);

  const aScanner = useMemo(() => missions.filter((m) => ['acceptee', 'engagee'].includes(m.statut)), [missions]);
  const enRoute = useMemo(() => missions.filter((m) => ['en_transit', 'deposee_relais'].includes(m.statut)), [missions]);

  const handleValidated = async () => {
    const missionId = selectedMission?._missionId;
    if (missionId) {
      await base44.entities.MissionVoyageur.update(missionId, { statut: 'engagee' }).catch(() => {});
    }
    setSelectedMission(null);
    setFound(null);
    await load();
  };

  const handlePhotoSaved = (updatedMission) => {
    setMissions((prev) => prev.map((m) => (m.id === updatedMission.id ? updatedMission : m)));
  };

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
      setNotice('Ce QR sécurisé se lit au comptoir du relais, pas dans l’espace voyageur. Scannez ici l’ISBN du livre ou le code colis de votre valise.');
      setWorking(false);
      return;
    }

    const needle = value.toLowerCase();

    const mission = missions.find((m) => [m.id, m.commande_id].some((field) => String(field || '').trim().toLowerCase() === needle)
      || String(m.livre || '').toLowerCase().includes(needle));

    if (mission) {
      setFound({ type: 'mission', mission });
      setWorking(false);
      return;
    }

    const commande = commandes.find((c) => matchCommande(c, value, { title: true }));

    if (commande) {
      setFound({ type: 'commande', commande });
      setWorking(false);
      return;
    }

    setError('Aucun livre de votre valise ne correspond à ce code. Vérifiez l’ISBN ou le code colis, ou choisissez une mission ci-dessous.');
    setWorking(false);
  };

  // On mémorise la commande exacte trouvée par le scan : jamais de recherche par titre au moment de valider.
  const openScanValidation = (mission) => {
    setSelectedMission({ ...mission, _commandeId: mission?.commande_id || '' });
  };

  const pseudoMissionFromCommande = (commande) => ({
    livre: commande.livre_titre || 'Livre',
    ville_destination: commande.zone_nom || commande.point_relais_nom || '',
    lecteur_email: commande.lecteur_email,
    _commandeId: commande.id,
  });

  if (loading) {
    return <div style={{ ...PAPER, padding: 24, textAlign: 'center', ...EYEBROW }}>Chargement du scanner…</div>;
  }

  const foundCommande = found?.type === 'commande' ? found.commande : null;
  const foundMission = found?.type === 'mission' ? found.mission : null;
  const statut = foundCommande ? statutCommande(foundCommande.statut) : null;

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <ScanConsole
        eyebrow="Voyageur · Achat & dépôt"
        title="Scanner un livre"
        subtitle="Scannez l’ISBN à l’achat, puis présentez l’étiquette du colis au relais."
        chips={[
          { label: 'À scanner', value: aScanner.length, tone: aScanner.length ? 'var(--statut-attente)' : undefined },
          { label: 'En route', value: enRoute.length, tone: enRoute.length ? 'var(--statut-transit)' : undefined },
          { label: 'Validations', value: commandes.length },
        ]}
        scannerEyebrow="Bordero · Voyageur"
        scannerTitle="Scanner ISBN ou colis"
        scannerHint="Cadrez le code-barres ISBN du livre, ou le QR de votre étiquette colis."
        placeholder="ISBN, code colis ou titre…"
        loading={working}
        error={error}
        notice={notice}
        hasResult={Boolean(found)}
        onLookup={handleLookup}
        onReset={reset}
        guide={[
          { step: '01', text: 'À l’achat : scannez l’ISBN, photographiez le ticket et saisissez son montant.' },
          { step: '02', text: 'Au relais : le comptoir scanne le QR sécurisé de votre application pour valider la réception.' },
          { step: '03', text: 'Le code colis et le visuel officiel permettent au relais de retrouver le bon livre.' },
        ]}
      >
        {foundMission && (
          <section style={{ ...PAPER, padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
              <div>
                <div style={EYEBROW}>Mission identifiée</div>
                <div className="bordero-title" style={{ fontSize: 19, marginTop: 4, lineHeight: 1.2 }}>{foundMission.livre || 'Livre'}</div>
                <div className="bordero-copy" style={{ fontSize: 13, fontStyle: 'italic' }}>
                  {foundMission.ville_destination || 'Destination'} · {foundMission.statut}
                </div>
              </div>
              <ScanStamp tone={foundMission.justificatif_photo_uri ? 'var(--statut-valide)' : 'var(--statut-attente)'}>
                {foundMission.justificatif_photo_uri ? 'Photo reçue' : 'Ticket à faire'}
              </ScanStamp>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
              <button
                type="button"
                onClick={() => openScanValidation(foundMission)}
                className="bordero-action-primary"
                style={{ padding: '12px 16px', fontSize: 11 }}
              >
                Scanner l’achat (ISBN + ticket)
              </button>
              <button
                type="button"
                onClick={() => setPhotoMission(foundMission)}
                className="bordero-action-secondary"
                style={{ padding: '11px 16px', fontSize: 11 }}
              >
                {foundMission.justificatif_photo_uri ? 'Photo reçue · remplacer' : 'Prendre le livre en photo'}
              </button>
            </div>
          </section>
        )}

        {foundCommande && (
          <section style={{ ...PAPER, padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
              <div>
                <div style={EYEBROW}>Colis identifié</div>
                <div className="bordero-title" style={{ fontSize: 19, marginTop: 4, lineHeight: 1.2 }}>
                  {foundCommande.livre_titre || 'Livre Bordero'}
                </div>
                <div className="bordero-copy" style={{ fontSize: 13, fontStyle: 'italic' }}>
                  {foundCommande.livre_auteur || 'Auteur non renseigné'}
                </div>
              </div>
              <ScanStamp tone={statut.tone}>{statut.label}</ScanStamp>
            </div>

            {foundCommande.visuel_bordero_url && (
              <img
                src={foundCommande.visuel_bordero_url}
                alt={`Visuel Bordero ${foundCommande.visuel_bordero_serie || ''}`}
                style={{ width: '100%', marginTop: 12, border: '1.5px solid var(--encre)' }}
              />
            )}

            <div style={{ marginTop: 12 }}>
              <ScanInfoRow label="Code colis" value={foundCommande.visuel_bordero_code || foundCommande.visuel_bordero_serie} mono strong />
              <ScanInfoRow label="Format" value={foundCommande.format_livre_bordero} mono />
              <ScanInfoRow label="ISBN" value={foundCommande.code_barre_isbn} mono />
              <ScanInfoRow label="Relais" value={foundCommande.point_relais_nom || foundCommande.zone_nom} />
              <ScanInfoRow label="Validation admin" value={validationLabel(foundCommande.validation_admin)} />
            </div>

            {foundCommande.statut === 'payee' && (
              <div className="bordero-note" data-tone="attente" style={{ marginTop: 12 }}>
                Achat à scanner : ISBN + ticket de caisse. Le visuel officiel sera attribué après validation.
              </div>
            )}
            {['en_transit', 'au_relais'].includes(foundCommande.statut) && (
              <div className="bordero-note" data-tone="transit" style={{ marginTop: 12 }}>
                Colis à présenter au relais. Montrez le QR sécurisé de l’application : le comptoir valide la réception avec le visuel et le code colis.
              </div>
            )}

            <button
              type="button"
              onClick={() => openScanValidation(pseudoMissionFromCommande(foundCommande))}
              className="bordero-action-primary"
              style={{ width: '100%', padding: '12px 16px', fontSize: 11, marginTop: 12 }}
            >
              Scanner l’achat (ISBN + ticket)
            </button>
          </section>
        )}

        <section style={{ ...PAPER, padding: 16 }}>
          <ScanRule label="Livres à valider" />
          {aScanner.length === 0 ? (
            <div className="bordero-note" style={{ textAlign: 'center' }}>Aucun livre à scanner pour le moment.</div>
          ) : (
            aScanner.map((mission) => (
              <div
                key={mission.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  padding: '11px 0',
                  borderBottom: '1px dashed rgba(110,30,46,0.16)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div className="bordero-title" style={{ fontSize: 15, lineHeight: 1.25 }}>{mission.livre || 'Livre'}</div>
                  <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 10, color: 'var(--encre-douce)', marginTop: 3 }}>
                    {mission.ville_destination || 'Destination'} · {mission.statut}
                  </div>
                </div>
                <div style={{ display: 'grid', gap: 8, minWidth: 128 }}>
                  <button
                    type="button"
                    onClick={() => openScanValidation(mission)}
                    className="bordero-action-primary"
                    style={{ padding: '10px 12px', fontSize: 9 }}
                  >
                    Scanner
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoMission(mission)}
                    className="bordero-action-secondary"
                    style={{ padding: '9px 12px', fontSize: 9 }}
                  >
                    {mission.justificatif_photo_uri ? 'Photo reçue' : 'Photo'}
                  </button>
                </div>
              </div>
            ))
          )}
        </section>

        <section style={{ ...PAPER, padding: 16 }}>
          <ScanRule label="Tableau des validations" />
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 440 }}>
              <thead>
                <tr>
                  {['Livre', 'ISBN', 'Statut', 'Ticket'].map((label) => (
                    <th
                      key={label}
                      style={{
                        ...EYEBROW,
                        fontSize: 8,
                        textAlign: 'left',
                        padding: '0 0 8px',
                        borderBottom: '1px solid var(--bordero-line)',
                      }}
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {commandes.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="bordero-copy" style={{ padding: 16, textAlign: 'center', fontStyle: 'italic' }}>
                      Aucune validation envoyée.
                    </td>
                  </tr>
                ) : (
                  commandes.map((commande) => (
                    <tr key={commande.id} style={{ borderBottom: '1px dashed rgba(110,30,46,0.14)' }}>
                      <td style={{ padding: '9px 0', fontSize: 12, color: 'var(--encre)' }}>{commande.livre_titre || 'Livre'}</td>
                      <td style={{ padding: '9px 0', fontFamily: "'Inter', monospace", fontSize: 10, color: 'var(--encre-douce)' }}>
                        {commande.code_barre_isbn || '—'}
                      </td>
                      <td style={{ padding: '9px 0', fontSize: 11, fontWeight: 700, color: commande.validation_admin === 'rejetee' ? 'var(--statut-alerte)' : commande.validation_admin === 'validee' ? 'var(--statut-valide)' : 'var(--bordeaux)' }}>
                        {validationLabel(commande.validation_admin)}
                      </td>
                      <td style={{ padding: '9px 0' }}>
                        {commande.ticket_caisse_url ? (
                          String(commande.ticket_caisse_url).startsWith('http') ? (
                            <a href={commande.ticket_caisse_url} target="_blank" rel="noreferrer" style={{ fontFamily: "'Inter', sans-serif", fontSize: 10, color: 'var(--bordeaux)', textDecoration: 'underline' }}>
                              Voir
                            </a>
                          ) : (
                            <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 10, color: 'var(--statut-valide)' }}>Privé</span>
                          )
                        ) : (
                          <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 10, color: 'var(--encre-douce)' }}>—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {enRoute.length > 0 && (
          <section style={{ ...PAPER, padding: 16 }}>
            <ScanRule label="Colis en route" />
            {enRoute.map((mission) => (
              <div key={mission.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 0', borderBottom: '1px dashed rgba(110,30,46,0.14)' }}>
                <span style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 13, color: 'var(--encre)' }}>{mission.livre || 'Livre'}</span>
                <span style={{ ...PILL, borderColor: 'var(--statut-transit)', color: 'var(--statut-transit)' }}>
                  {mission.ville_destination || 'Relais'}
                </span>
              </div>
            ))}
          </section>
        )}
      </ScanConsole>

      {selectedMission && (
        <Suspense fallback={null}>
          <ScanValidation
            mission={{ ...selectedMission, _missionId: selectedMission.id }}
            commandeId={selectedMission._commandeId}
            onClose={() => setSelectedMission(null)}
            onValidated={handleValidated}
          />
        </Suspense>
      )}
      {photoMission && (
        <Suspense fallback={null}>
          <JustificatifPhotoModal mission={photoMission} onClose={() => setPhotoMission(null)} onSaved={handlePhotoSaved} />
        </Suspense>
      )}
    </div>
  );
}
