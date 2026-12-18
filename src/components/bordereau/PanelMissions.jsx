import React, { lazy, Suspense, useState, useEffect } from 'react';
import { SectionTitle, BtnCoupon } from './shared';
import JaugeValise from '../missions/JaugeValise';
import WalletCard from '../missions/WalletCard';
import PullToRefresh from '../shared/PullToRefresh';
import FormulaireVol from '../missions/FormulaireVol';
import CalendrierVoyageur from '@/components/voyageur/CalendrierVoyageur';
import CalculatriceRevenus from '@/components/voyageur/CalculatriceRevenus';
import QuotaJauge from '@/components/voyageur/QuotaJauge';
import MissionEnCoursCard from '@/components/voyageur/MissionEnCoursCard';
import MissionAnnouncementList from '@/components/voyageur/MissionAnnouncementList';
import VoyageurSectionTabs from '@/components/voyageur/VoyageurSectionTabs';
import CollapsedMissionList from '@/components/voyageur/CollapsedMissionList';
import VoyageurSecondarySearch from '@/components/voyageur/VoyageurSecondarySearch';
import { missionMatchesDestination } from '@/components/voyageur/VoyageurTripSearch';
import FiltreVille from '@/components/missions/FiltreVille';
import { BADGES_CONFIG, getBadgesDebloques } from '@/lib/badges';
import { base44 } from '@/api/base44Client';
import { ZONES, getQuotaLivres, getQuotaKg } from '@/lib/tarifsConfig';
import { useSearchParams } from 'react-router-dom';
import { preloadOnIdle } from '@/lib/preload';
import { useLang } from '@/lib/LangContext';

const loadScanValidation = () => import('../missions/ScanValidation');
const ScanValidation = lazy(loadScanValidation);

// Commission Express par zone et rang du livre dans la valise
function getCommission(zone, rang) {
  const part = zone?.express?.part_voyageur ?? 10.00;
  // Bonus progressif : +10% par rang supplémentaire (encourage à remplir la valise)
  return Math.round(part * (1 + (rang - 1) * 0.1) * 100) / 100;
}

function getTotalCommission(missions, zone) {
  return missions.reduce((t, m, i) => t + getCommission(zone, i + 1), 0);
}

const AVAILABLE_MISSIONS = [];

function formatMissionRecord(record, t, locale = 'fr-FR') {
  return {
    id: record.id,
    source: 'db',
    ville: record.ville_destination || t('mission_destination_defaut'),
    ville_destination: record.ville_destination || t('mission_destination_defaut'),
    depart_ville: record.depart_ville || '',
    trajet_label: record.trajet_label || '',
    point_relais_nom: record.point_relais_nom || '',
    statut: record.statut,
    date: record.date_limite ? t('mission_accepte_jusqu', { date: new Date(record.date_limite).toLocaleDateString(locale) }) : t('mission_disponible'),
    livre: record.livre || t('mission_livre_defaut'),
    type: record.type || 'Poche',
    poids: record.poids || '200g',
    zone_id: record.zone_id || 'international',
    mode_livraison: record.mode_livraison || 'express',
    date_limite: record.date_limite,
    commission: record.commission,
    commande_id: record.commande_id || '',
  };
}

function MissionCard({ mission, rang = undefined, onAccept = undefined, disabled = false, onScan = undefined, onRemove = undefined }) {
  const { t, locale } = useLang();
  const [loading, setLoading] = useState(false);
  const missionZone = Object.values(ZONES).find(z => z.id === mission.zone_id) || ZONES.INTERNATIONAL;
  const commission = rang ? (mission.commission || getCommission(missionZone, rang)) : null;

  const handleAccept = () => {
    if (disabled) return;
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      onAccept(mission.id, commission);
    }, 800);
  };

  const isEngaged = !!mission.engaged;

  return (
    <div style={{
      background: 'linear-gradient(145deg, var(--bordero-surface-strong), var(--bordero-surface))',
      border: '1px solid var(--bordero-line)',
      borderRadius: 'var(--bordero-radius-md)',
      padding: 16,
      marginBottom: 12,
      position: 'relative',
      boxShadow: 'var(--bordero-shadow-paper)',
      animation: 'fadeSlideIn 0.4s ease both',
      opacity: isEngaged ? 0.75 : 1,
    }}>
      {/* Corner */}
      <div style={{
        position: 'absolute', top: 0, right: 0,
        borderStyle: 'solid', borderWidth: '0 32px 32px 0',
        borderColor: 'transparent var(--sepia) transparent transparent',
      }} />

      {isEngaged && onRemove && (
        <button
          type="button"
          aria-label={t('mission_retirer_aria')}
          title={t('mission_retirer_aria')}
          onClick={() => onRemove(mission)}
          style={{
            position: 'absolute', top: 6, right: 6, zIndex: 3,
            width: 44, height: 44, border: 'none', borderRadius: '50%',
            background: 'var(--creme)', color: 'var(--bordeaux)',
            fontFamily: 'Special Elite, monospace', fontSize: 18, lineHeight: '44px',
            cursor: 'pointer', boxShadow: '0 1px 4px rgba(26,16,8,0.25)',
          }}
        >×</button>
      )}

      <div className="font-special" style={{ fontSize: 18, letterSpacing: 3, textTransform: 'uppercase', marginBottom: 4 }}>
        {mission.ville}
      </div>
      <div className="bordero-copy" style={{ fontSize: 13, marginBottom: 10 }}>
        {isEngaged ? (mission.status === 'livree' ? t('mission_livraison_terminee') : mission.status === 'en_transit' ? t('mission_achat_confirme_transit') : t('mission_attente_scan_achat')) : mission.date}
      </div>
      <div style={{ fontSize: 13, color: 'var(--encre-douce)', marginBottom: 8 }}>
        📚 <em>{mission.livre}</em> · {mission.type} · {mission.poids}
      </div>

      {/* Badge rang si engagé */}
      {isEngaged && mission.rang && (
        <div style={{
          display: 'inline-block',
          background: mission.status === 'livree' ? 'var(--statut-valide-soft)' : mission.status === 'en_transit' ? 'var(--statut-transit-soft)' : 'var(--statut-attente-soft)',
          border: `1px solid ${mission.status === 'livree' ? 'var(--statut-valide)' : mission.status === 'en_transit' ? 'var(--statut-transit)' : 'var(--statut-attente)'}`,
          color: mission.status === 'livree' ? 'var(--statut-valide)' : mission.status === 'en_transit' ? 'var(--statut-transit)' : 'var(--statut-attente)',
          fontFamily: 'Special Elite, monospace',
          fontSize: 11, letterSpacing: 2, textTransform: 'uppercase',
          padding: '2px 8px', marginBottom: 8,
        }}>
          {mission.status === 'livree' ? t('mission_livraison_confirmee') : mission.status === 'en_transit' ? t('mission_en_transit_relais') : t('mission_achat_scanner')} · +{mission.commission?.toFixed(2)} €
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px dashed rgba(26,16,8,0.2)', paddingTop: 10, marginTop: 4 }}>
        <div>
          <span className="font-playfair" style={{ fontSize: 22, fontWeight: 700, color: isEngaged ? 'hsl(var(--muted-foreground))' : 'var(--bordeaux)' }}>
            {commission ? `${commission.toFixed(2)} €` : (mission.commission ? `${mission.commission.toFixed(2)} €` : '—')}
          </span>
          <span style={{ fontSize: 11, color: 'var(--encre-douce)', letterSpacing: 1, display: 'block', marginTop: -2 }}>
            {isEngaged ? t('mission_en_sequestre') : t('mission_commission')}
          </span>
        </div>

        {isEngaged ? (
          mission.status === 'livree' ? (
            <BtnCoupon disabled secondary style={{ borderColor: 'var(--statut-valide)', color: 'var(--statut-valide)' }}>{t('mission_livree_btn')}</BtnCoupon>
          ) : mission.status === 'en_transit' ? (
            <BtnCoupon onClick={() => onScan && onScan(mission, 'livree')} style={{ background: 'var(--statut-valide)' }}>{t('mission_confirmer_livraison')}</BtnCoupon>
          ) : (
            <BtnCoupon onClick={() => onScan && onScan(mission, 'scan')} secondary style={{ borderColor: 'var(--statut-transit)', color: 'var(--statut-transit)' }}>{t('mission_scanner_achat')}</BtnCoupon>
          )
        ) : (
          <BtnCoupon onClick={handleAccept} disabled={disabled || loading || mission.statut === 'expiree'}>
            {loading ? '⟳ ...' : disabled ? t('mission_valise_pleine') : mission.statut === 'expiree' ? t('mission_expiree') : t('mission_accepter')}
          </BtnCoupon>
        )}
      </div>

      {isEngaged && (
        <div className="font-special animate-stamp" style={{
          position: 'absolute', right: 14, top: '50%',
          transform: 'translateY(-50%) rotate(-12deg)',
          border: '3px solid var(--statut-transit)', color: 'var(--statut-transit)',
          fontSize: 9, letterSpacing: 2, textTransform: 'uppercase',
          padding: '4px 8px', opacity: 0.7, pointerEvents: 'none',
        }}>{t('mission_engagee')}</div>
      )}
    </div>
  );
}

export default function PanelMissions() {
  const { t, locale } = useLang();
  useEffect(() => { preloadOnIdle([loadScanValidation]); }, []);
  const [engagees, setEngagees] = useState([]);
  const [available, setAvailable] = useState(AVAILABLE_MISSIONS);
  const [scanMission, setScanMission] = useState(null);
  const [newBadge, setNewBadge] = useState(null);
  const [user, setUser] = useState(null);
  const [voyages, setVoyages] = useState([]);
  const [voyageActif, setVoyageActif] = useState(null);
  const [voyageurValidationStatus, setVoyageurValidationStatus] = useState('aucune');
  const [showFormVol, setShowFormVol] = useState(false);
  const [filtreVille, setFiltreVille] = useState(null);
  const [destination, setDestination] = useState('');
  const [activeVoyageurTab, setActiveVoyageurTab] = useState('missions');
  const [searchParams, setSearchParams] = useSearchParams();
  const modalParam = searchParams.get('modal');

  // Wallet (simulé)
  const [wallet] = useState({ soldeDisponible: 12.50, gainsPrevisionnels: 5.00, virementSuspendu: false });

  const loadAvailableMissions = async () => {
    const missions = await base44.entities.MissionVoyageur.filter({ statut: { $in: ['disponible', 'expiree'] }, mode_livraison: 'express' }, { sort: '-created_date', limit: 80 });
    const rows = missions?.items || missions || [];
    setAvailable(rows.length ? rows.map((r) => formatMissionRecord(r, t, locale)) : []);
  };

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      setUser(u);
      if (!u) return;
      const [voyages, missionsVoyageur] = await Promise.all([
        base44.entities.Voyage.filter({ voyageur_email: u.email }),
        base44.entities.MissionVoyageur.filter({ voyageur_email: u.email }, { sort: '-updated_date', limit: 80 }),
      ]);
      setVoyages(voyages || []);
      setEngagees((missionsVoyageur?.items || missionsVoyageur || []).filter(m => ['acceptee', 'engagee', 'en_transit', 'deposee_relais', 'livree', 'retiree'].includes(m.statut)).map((m, index) => ({ ...formatMissionRecord(m, t, locale), engaged: true, status: ['livree', 'retiree'].includes(m.statut) ? 'livree' : ['en_transit', 'deposee_relais'].includes(m.statut) ? 'en_transit' : 'engagee', rang: m.numero_ordre || index + 1 })));
      const dernierVoyage = voyages[0];
      setVoyageurValidationStatus(u.voyageur_validation_status || dernierVoyage?.validation_admin || 'aucune');
      const voyageValide = voyages.find(v => v.actif && v.validation_admin === 'valide');
      if (voyageValide) setVoyageActif(voyageValide);
      await loadAvailableMissions();
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (modalParam !== 'scan-validation') setScanMission(null);
  }, [modalParam]);

  const setModalParam = (modal) => {
    const next = new URLSearchParams(searchParams);
    next.set('modal', modal);
    setSearchParams(next);
  };

  const clearModalParam = (modal) => {
    const next = new URLSearchParams(searchParams);
    if (next.get('modal') === modal) {
      next.delete('modal');
      setSearchParams(next, { replace: true });
    }
  };

  // Détecter la zone du voyage actif pour appliquer le bon quota
  const zoneVoyage = voyageActif
    ? Object.values(ZONES).find(z => voyageActif.arrivee_ville?.toLowerCase().includes(z.id.split('_')[0])) || ZONES.INTERNATIONAL
    : ZONES.INTERNATIONAL;

  const quotaLivres = getQuotaLivres(zoneVoyage);
  const quotaKg = getQuotaKg(zoneVoyage);

  const missionsActives = engagees.filter(m => m.status !== 'livree');
  const missionsArchivees = engagees.filter(m => m.status === 'livree' || m.statut === 'retiree');
  const validationBloquee = user?.voyageur_bloque || voyageurValidationStatus === 'bloque';
  const validationEnAttente = ['en_attente', 'suspendu'].includes(voyageurValidationStatus);

  // Calcul poids total engagé (en grammes)
  const poidsEngageG = missionsActives.reduce((sum, m) => {
    const poidsStr = m.poids || '200g';
    return sum + parseInt(poidsStr.replace('g', '')) || 200;
  }, 0);

  const livresActifs = missionsActives.length;
  const totalCommission = getTotalCommission(missionsActives, zoneVoyage);
  const limitAtteinte = livresActifs >= quotaLivres || poidsEngageG / 1000 >= quotaKg;

  // Stats pour les badges (simulées — missionsAcceptees = nb total engagées)
  const statsActuelles = {
    livresLivres: 12,
    livraisonsRapides: 4,
    livraisonsUltraRapides: 1,
    maxLivresParVoyage: livresActifs,
    missionsAcceptees: 7 + engagees.filter(e => e.engaged).length,
    paysVisites: 2,
  };

  // Recherche de trajets : filtrage des missions disponibles par destination.
  const matchesDestination = (mission) => missionMatchesDestination(mission, destination);
  const missionsMode = available.filter(m => m.mode_livraison === 'express' && matchesDestination(m));
  const searchedMissionsActives = missionsActives.filter(matchesDestination);
  const searchedMissionsArchivees = missionsArchivees.filter(matchesDestination);
  const missionsFiltered = missionsMode.filter(m => {
    const matchVoyage = voyageActif
      ? m.ville.toLowerCase().includes(voyageActif.arrivee_ville.toLowerCase())
      : true;
    const matchFiltre = filtreVille
      ? (m.zone_id === filtreVille || m.ville === filtreVille)
      : true;
    return matchVoyage && matchFiltre;
  });
  const missionEnCours = searchedMissionsActives[0] || missionsFiltered[0] || null;
  const missionEnCoursCommission = missionEnCours?.engaged ? missionEnCours.commission : (missionEnCours ? getCommission(Object.values(ZONES).find(z => z.id === missionEnCours.zone_id) || zoneVoyage, livresActifs + 1) : null);

  const acceptMission = (id, commission) => {
    const mission = available.find(m => m.id === id);
    if (!mission || limitAtteinte) return;
    // Verrou critique : ne jamais autoriser l'acceptation sans vol validé
    if (!voyageActif || user?.voyageur_bloque) {
      alert(t('voy_erreur_vol_requis'));
      return;
    }
    const rang = livresActifs + 1;
    // Recalcul commission selon zone de la mission
    const missionZone = Object.values(ZONES).find(z => z.id === mission.zone_id) || zoneVoyage;
    commission = getCommission(missionZone, rang);

    const statsBefore = { ...statsActuelles };
    const statsAfter = { ...statsActuelles, missionsAcceptees: statsActuelles.missionsAcceptees + 1, maxLivresParVoyage: rang };

    const before = getBadgesDebloques(statsBefore);
    const after = getBadgesDebloques(statsAfter);
    const nouveaux = after.filter(id => !before.includes(id));

    const engagedMission = { ...mission, engaged: true, status: 'engagee', rang, commission };
    setEngagees(prev => [...prev, engagedMission]);
    setAvailable(prev => prev.filter(m => m.id !== id));

    const persist = mission.source === 'db'
      ? base44.functions.invoke('accepterMissionAnnonce', {
          mission_id: mission.id,
          numero_ordre: rang,
          commission,
        })
      : Promise.resolve();

    persist.then((response) => {
      const savedMission = response?.data?.mission;
      if (savedMission) {
        setEngagees(prev => prev.map(m => m.id === mission.id ? { ...formatMissionRecord(savedMission, t, locale), engaged: true, status: 'engagee', rang, commission } : m));
      }
      if (nouveaux.length > 0) {
        const badge = BADGES_CONFIG.find(b => b.id === nouveaux[0]);
        if (badge) setTimeout(() => setNewBadge(badge), 500);
      }
    }).catch(() => {
      setEngagees(prev => prev.filter(m => m.id !== mission.id));
      setAvailable(prev => prev.some(m => m.id === mission.id) ? prev : [mission, ...prev]);
    });
  };

  const removeMission = (mission) => {
    const previousEngagees = engagees;
    const previousAvailable = available;
    setEngagees(prev => prev
      .filter(m => m.id !== mission.id)
      .map((m, index) => ({ ...m, rang: index + 1 }))
    );
    setAvailable(prev => prev.some(m => m.id === mission.id)
      ? prev
      : [{ ...mission, engaged: false, status: undefined, rang: undefined, commission: undefined }, ...prev]
    );

    if (mission.source === 'db') {
      base44.entities.MissionVoyageur.update(mission.id, {
        voyageur_email: '',
        statut: 'disponible',
        numero_ordre: null,
        commission: null,
      }).catch(() => {
        setEngagees(previousEngagees);
        setAvailable(previousAvailable);
      });
    }
  };

  const updateMissionStatus = (missionId, status) => {
    setEngagees(prev => prev.map(m => m.id === missionId ? { ...m, status } : m));
  };

  const openMissionAction = (mission, action) => {
    if (action === 'livree') {
      updateMissionStatus(mission.id, 'livree');
      return;
    }
    setScanMission(mission);
    setModalParam('scan-validation');
  };

  const handleRefresh = async () => {
    await loadAvailableMissions();
    setFiltreVille(null);
    setDestination('');
    await new Promise(r => setTimeout(r, 800));
  };

  return (
    <PullToRefresh onRefresh={handleRefresh}>
      <div>
        {newBadge && (
          <div
            onClick={() => setNewBadge(null)}
            style={{
              position: 'fixed', top: 80, left: '50%', transform: 'translateX(-50%)',
              zIndex: 500, background: 'var(--encre)', color: 'var(--creme)',
              padding: '16px 24px', maxWidth: 320, width: '90%',
              border: '2px solid var(--sepia)',
              boxShadow: 'var(--bordero-shadow-soft)',
              animation: 'fadeSlideIn 0.4s ease',
              cursor: 'pointer', textAlign: 'center',
            }}
          >
            <div style={{ fontSize: 36, marginBottom: 6 }}>{newBadge.emoji}</div>
            <div className="bordero-ui" style={{ fontSize: 9, letterSpacing: 3, textTransform: 'uppercase', color: 'var(--sepia)', marginBottom: 4 }}>
              {t('mission_badge_debloque')}
            </div>
            <div style={{ fontFamily: 'Playfair Display, serif', fontWeight: 700, fontSize: 16, marginBottom: 4 }}>
              {t(newBadge.nameKey)}
            </div>
            <div className="bordero-copy" style={{ fontSize: 12, opacity: 0.7, lineHeight: 1.5 }}>
              {t(newBadge.descriptionKey)}
            </div>
          </div>
        )}

        {scanMission && (
          <Suspense fallback={null}>
            <ScanValidation
              mission={scanMission}
              onClose={() => { setScanMission(null); clearModalParam('scan-validation'); }}
              onValidated={() => {
                updateMissionStatus(scanMission.id, 'en_transit');
                setScanMission(null);
                clearModalParam('scan-validation');
              }}
            />
          </Suspense>
        )}

        <VoyageurSecondarySearch
          missions={missionsMode}
          destination={destination}
          onDestinationChange={setDestination}
          resultCount={missionsFiltered.length}
        />

        <MissionEnCoursCard
          mission={missionEnCours}
          isEngaged={!!missionEnCours?.engaged}
          commission={missionEnCoursCommission}
          disabled={limitAtteinte || validationBloquee || !voyageActif}
          onAccept={(mission) => acceptMission(mission.id, missionEnCoursCommission)}
          onDeposit={(mission) => openMissionAction(mission, 'scan')}
        />

        <MissionAnnouncementList title={t('voy_livres_route_titre')} missions={searchedMissionsActives} grouped emptyText={t('voy_aucune_annonce')} />
        <CollapsedMissionList
          title={t('voy_missions_acceptees')}
          missions={searchedMissionsActives}
          renderMission={(mission) => (
            <MissionCard key={mission.id} mission={mission} onAccept={() => {}} disabled={false} onScan={openMissionAction} onRemove={removeMission} />
          )}
        />
        <CollapsedMissionList
          title={t('voy_missions_passees')}
          missions={searchedMissionsArchivees}
          renderMission={(mission) => (
            <MissionCard key={mission.id} mission={mission} onAccept={() => {}} disabled={false} onScan={openMissionAction} onRemove={removeMission} />
          )}
        />

        <VoyageurSectionTabs active={activeVoyageurTab} onChange={setActiveVoyageurTab} />

        {activeVoyageurTab === 'missions' && (
          <>
            <SectionTitle>{t('voy_choix_livres')}</SectionTitle>
            <FiltreVille filtre={filtreVille} onFiltre={setFiltreVille} missions={missionsMode} />

            {!voyageActif && (
              <div className="bordero-note" data-tone={validationBloquee ? 'alerte' : 'attente'} style={{ marginBottom: 16 }}>
                {validationBloquee ? t('voy_profil_bloque_msg') : validationEnAttente ? t('voy_vol_attente_msg') : t('voy_vol_aucun_msg')}
              </div>
            )}

            {limitAtteinte && (
              <div className="bordero-note" data-tone="attente" style={{ marginBottom: 16 }}>
                {t('voy_quota_atteint_msg', { livres: quotaLivres, kg: quotaKg, zone: zoneVoyage.label })}
              </div>
            )}

            {voyageActif && (
              <div className="bordero-note" data-tone="valide" style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                ✈️ <span>{t('voy_filtre_sur', { ville: voyageActif.arrivee_ville, date: voyageActif.date_vol })}</span>
              </div>
            )}

            {missionsFiltered.length === 0 && !limitAtteinte && (
              <div className="bordero-copy" style={{ textAlign: 'center', padding: 20, fontSize: 14 }}>
                {destination.trim() ? t('voy_trip_empty') : t('voy_aucune_annonce')}
              </div>
            )}

            <MissionAnnouncementList
              title={t('voy_annonces_titre')}
              missions={missionsFiltered}
              emptyText={destination.trim() ? t('voy_trip_empty') : t('voy_aucune_annonce')}
              onAccept={(mission) => acceptMission(mission.id, mission.commission || getCommission(Object.values(ZONES).find(z => z.id === mission.zone_id) || zoneVoyage, livresActifs + 1))}
              disabled={limitAtteinte || validationBloquee || !voyageActif}
            />
          </>
        )}

        {activeVoyageurTab === 'wallet' && (
          <>
            <QuotaJauge zone={zoneVoyage} poidsActuelG={poidsEngageG} nbLivres={livresActifs} />
            <JaugeValise livresActifs={livresActifs} totalCommission={totalCommission} />
            <WalletCard soldeDisponible={wallet.soldeDisponible} gainsPrevisionnels={wallet.gainsPrevisionnels} virementSuspendu={wallet.virementSuspendu} />
            <SectionTitle>{t('voy_calculateur_titre')}</SectionTitle>
            <CalculatriceRevenus />
          </>
        )}

        {activeVoyageurTab === 'profil' && (
          <>
            <SectionTitle>{t('voy_calendrier')}</SectionTitle>
            <CalendrierVoyageur missions={engagees} voyages={voyages} />
            <SectionTitle>{t('voy_declarer_vol')}</SectionTitle>
            {!showFormVol ? (
              <div className="bordero-note" style={{ padding: 20, textAlign: 'center' }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>✈️</div>
                {voyageActif && (
                  <div className="bordero-copy" style={{ fontSize: 13, marginBottom: 10 }}>
                    {t('voy_vol_actif', { depart: voyageActif.depart_ville, arrivee: voyageActif.arrivee_ville, date: voyageActif.date_vol })}
                  </div>
                )}
                <div className="bordero-copy" style={{ fontSize: 13, marginBottom: 14 }}>
                  {voyageActif ? t('voy_declarer_autre') : t('voy_vol_prevu')}
                </div>
                <BtnCoupon onClick={() => setShowFormVol(true)} disabled={validationBloquee}>{validationBloquee ? t('voy_profil_bloque') : t('voy_declarer_vol_btn')}</BtnCoupon>
              </div>
            ) : (
              <FormulaireVol
                user={user}
                onVolDeclare={(voyage) => {
                  setVoyageurValidationStatus(voyage.validation_admin || 'en_attente');
                  setShowFormVol(false);
                }}
              />
            )}
          </>
        )}
      </div>
    </PullToRefresh>
  );
}
