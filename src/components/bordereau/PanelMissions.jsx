import React, { lazy, Suspense, useState, useEffect } from 'react';
import { Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { SectionTitle, BtnCoupon } from './shared';
import JaugeValise from '../missions/JaugeValise';
import WalletCard from '../missions/WalletCard';
import PullToRefresh from '../shared/PullToRefresh';
import FormulaireVol from '../missions/FormulaireVol';
import CalendrierVoyageur from '@/components/voyageur/CalendrierVoyageur';
import CalculatriceRevenus from '@/components/voyageur/CalculatriceRevenus';
import QuotaJauge from '@/components/voyageur/QuotaJauge';
import VoyageurSectionTabs from '@/components/voyageur/VoyageurSectionTabs';
import CarnetSlideshow, { CarnetAnnonce, CarnetAnnonceAcceptee, useIsTablet } from '@/components/voyageur/CarnetMissions';
import { missionMatchesDestination } from '@/components/voyageur/VoyageurTripSearch';
import MissionDetailModal from '@/components/missions/MissionDetailModal';
import ValidationMissions from '@/components/missions/ValidationMissions';
import RecapitulatifDepot from '@/components/missions/RecapitulatifDepot';
import { BADGES_CONFIG, getBadgesDebloques } from '@/lib/badges';
import { base44 } from '@/api/base44Client';
import { ZONES, getQuotaLivres, getQuotaKg } from '@/lib/tarifsConfig';
import { useSearchParams } from 'react-router-dom';
import { preloadOnIdle } from '@/lib/preload';
import { useLang } from '@/lib/LangContext';

const loadScanValidation = () => import('../missions/ScanValidation');
const ScanValidation = lazy(loadScanValidation);

const FONT_DISPLAY = "'Playfair Display', serif";
const FONT_BODY = "'Cormorant Garamond', serif";
const FONT_UI = "'Inter', sans-serif";

const MAX_MISSIONS = 10;

// Part voyageur de base affichée à titre indicatif : le serveur recalcule
// la commission à l'acceptation (commande payée ou barème de la zone).
function getCommission(zone) {
  return Number(zone?.express?.part_voyageur ?? 10.00);
}

function rows(page) {
  return page?.items || page || [];
}

function mapStatut(statut) {
  if (statut === 'acceptee') return 'a_valider';
  if (['en_transit', 'deposee_relais'].includes(statut)) return 'en_transit';
  if (['livree', 'retiree'].includes(statut)) return 'livree';
  if (statut === 'engagee') return 'engagee';
  return undefined;
}

function formatMissionRecord(record, t, locale = 'fr-FR') {
  const statut = record.statut || 'disponible';
  return {
    id: record.id,
    source: 'db',
    ville: record.ville_destination || t('mission_destination_defaut'),
    ville_destination: record.ville_destination || t('mission_destination_defaut'),
    depart_ville: record.depart_ville || '',
    trajet_label: record.trajet_label || '',
    point_relais_nom: record.point_relais_nom || '',
    point_relais_id: record.point_relais_id || '',
    statut,
    rawStatut: statut,
    status: mapStatut(statut),
    date: record.date_limite ? t('mission_accepte_jusqu', { date: new Date(record.date_limite).toLocaleDateString(locale) }) : t('mission_disponible'),
    livre: record.livre || t('mission_livre_defaut'),
    auteur: record.auteur || '',
    type: record.type || 'Poche',
    poids: record.poids || '200g',
    zone_id: record.zone_id || 'international',
    mode_livraison: record.mode_livraison || 'express',
    date_limite: record.date_limite || '',
    commission: record.commission,
    commande_id: record.commande_id || '',
    acceptee_at: record.acceptee_at || '',
    reservation_expire_at: record.reservation_expire_at || '',
    validation_soumise_at: record.validation_soumise_at || '',
    isbn_verifie: record.isbn_verifie || '',
    isbn_verifie_at: record.isbn_verifie_at || '',
    lecteur_notifie_at: record.lecteur_notifie_at || '',
    deposee_relais_at: record.deposee_relais_at || '',
    voyage_id: record.voyage_id || '',
  };
}

const chipBase = {
  minHeight: 36,
  padding: '6px 12px',
  fontFamily: FONT_UI,
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: 1.2,
  textTransform: 'uppercase',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
};
const chipActive = { background: '#6E1E2E', border: '1px solid #6E1E2E', color: '#F3E8D2' };
const chipIdle = { background: 'var(--bordero-surface-strong)', border: '1px solid var(--bordero-line)', color: '#6E1E2E' };

export default function PanelMissions() {
  const { t, locale } = useLang();
  const isTablet = useIsTablet();
  useEffect(() => { preloadOnIdle([loadScanValidation]); }, []);
  const [engagees, setEngagees] = useState([]);
  const [available, setAvailable] = useState([]);
  const [scanMission, setScanMission] = useState(null);
  const [newBadge, setNewBadge] = useState(null);
  const [user, setUser] = useState(null);
  const [voyages, setVoyages] = useState([]);
  const [voyageActif, setVoyageActif] = useState(null);
  const [voyageurValidationStatus, setVoyageurValidationStatus] = useState('aucune');
  const [showFormVol, setShowFormVol] = useState(false);
  const [destination, setDestination] = useState('');
  const [carnetView, setCarnetView] = useState('toutes');
  const [activeVoyageurTab, setActiveVoyageurTab] = useState('missions');
  const [searchParams, setSearchParams] = useSearchParams();
  const modalParam = searchParams.get('modal');
  const [wallet, setWallet] = useState({ soldeDisponible: 0, gainsPrevisionnels: 0, virementSuspendu: false });
  const [relaisList, setRelaisList] = useState([]);
  const [detailMission, setDetailMission] = useState(null);
  const [validationOpen, setValidationOpen] = useState(false);
  const [recapMissions, setRecapMissions] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [departBusy, setDepartBusy] = useState(false);

  const loadAvailableMissions = async () => {
    const missions = await base44.entities.MissionVoyageur.filter({ statut: { $in: ['disponible', 'expiree'] }, mode_livraison: 'express' }, { sort: '-created_date', limit: 80 }).catch(() => []);
    const list = rows(missions);
    setAvailable(list.map((r) => formatMissionRecord(r, t, locale)));
  };

  const loadUserData = async (u) => {
    const [voyageRows, missionRows, walletRows, relaisRows] = await Promise.all([
      base44.entities.Voyage.filter({ voyageur_email: u.email }, { sort: '-updated_date', limit: 50 }).catch(() => []),
      base44.entities.MissionVoyageur.filter({ voyageur_email: u.email }, { sort: '-updated_date', limit: 80 }).catch(() => []),
      base44.entities.VoyageurWallet.filter({ user_email: u.email }, { sort: '-updated_date', limit: 1 }).catch(() => []),
      base44.entities.PointRelais.list('-updated_date', 200).catch(() => []),
    ]);
    const voyageList = rows(voyageRows);
    const missionList = rows(missionRows);
    const walletRow = rows(walletRows)[0];
    setVoyages(voyageList);
    setRelaisList(rows(relaisRows));
    setWallet(walletRow
      ? { soldeDisponible: Number(walletRow.solde_disponible || 0), gainsPrevisionnels: Number(walletRow.gains_previsionnels || 0), virementSuspendu: Boolean(walletRow.virement_suspendu) }
      : { soldeDisponible: 0, gainsPrevisionnels: 0, virementSuspendu: false });
    setEngagees(missionList
      .filter((m) => ['acceptee', 'engagee', 'en_transit', 'deposee_relais', 'livree', 'retiree'].includes(m.statut))
      .map((m, index) => ({ ...formatMissionRecord(m, t, locale), engaged: true, rang: m.numero_ordre || index + 1 })));
    const dernierVoyage = voyageList[0];
    setVoyageurValidationStatus(u.voyageur_validation_status || dernierVoyage?.validation_admin || 'aucune');
    const voyageValide = voyageList.find((v) => v.actif && v.validation_admin === 'valide');
    setVoyageActif(voyageValide || null);
  };

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      setUser(u);
      if (!u) return;
      await Promise.all([loadUserData(u), loadAvailableMissions()]);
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
  const maxLivres = Math.min(MAX_MISSIONS, quotaLivres);

  const missionsActives = engagees.filter((m) => m.status !== 'livree' && m.statut !== 'retiree');
  const missionsArchivees = engagees.filter((m) => m.status === 'livree' || m.statut === 'retiree');
  const aValider = missionsActives.filter((m) => m.statut === 'acceptee' && !m.validation_soumise_at);
  const enVerification = missionsActives.filter((m) => m.statut === 'acceptee' && m.validation_soumise_at);
  const validationBloquee = user?.voyageur_bloque || voyageurValidationStatus === 'bloque';
  const validationEnAttente = ['en_attente', 'suspendu'].includes(voyageurValidationStatus);

  // Calcul poids total engagé (en grammes)
  const poidsEngageG = missionsActives.reduce((sum, m) => {
    const poidsStr = m.poids || '200g';
    return sum + (parseInt(poidsStr.replace('g', ''), 10) || 200);
  }, 0);

  const livresActifs = missionsActives.length;
  const limitAtteinte = livresActifs >= maxLivres || poidsEngageG / 1000 >= quotaKg;
  const acceptBloque = validationBloquee || limitAtteinte || enVerification.length > 0 || livresActifs >= MAX_MISSIONS;

  const commissionFor = (mission) => {
    if (mission.commission !== undefined && mission.commission !== null && mission.commission !== '') return Number(mission.commission);
    const missionZone = Object.values(ZONES).find((z) => z.id === mission.zone_id) || zoneVoyage;
    return getCommission(missionZone);
  };
  const totalCommission = missionsActives.reduce((total, mission) => total + Number(commissionFor(mission) || 0), 0);

  // Stats badges (calculées sur les missions réelles)
  const missionsLivrees = engagees.filter((m) => ['livree', 'retiree'].includes(m.statut));
  const dureeHeures = (m) => {
    if (!m.deposee_relais_at || !m.acceptee_at) return null;
    const start = new Date(m.acceptee_at).getTime();
    const end = new Date(m.deposee_relais_at).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
    return (end - start) / 3600000;
  };
  const statsActuelles = {
    livresLivres: missionsLivrees.length,
    livraisonsRapides: engagees.filter((m) => { const h = dureeHeures(m); return h !== null && h <= 72; }).length,
    livraisonsUltraRapides: engagees.filter((m) => { const h = dureeHeures(m); return h !== null && h <= 24; }).length,
    maxLivresParVoyage: Math.max(livresActifs, ...engagees.map((m) => m.rang || 0), 0),
    missionsAcceptees: engagees.length,
    paysVisites: new Set(engagees.map((m) => m.ville).filter(Boolean)).size,
  };

  // Carnet de missions : annonces disponibles filtrées par la recherche.
  const matchesDestination = (mission) => missionMatchesDestination(mission, destination);
  const missionsToutes = available.filter((m) => m.mode_livraison === 'express' && matchesDestination(m));
  const missionsDestination = destination.trim() ? missionsToutes : [];
  const searchedMissionsActives = missionsActives.filter(matchesDestination);
  const searchedMissionsArchivees = missionsArchivees.filter(matchesDestination);
  const mesMissions = [...searchedMissionsActives, ...searchedMissionsArchivees];
  const recapDisponibles = missionsActives.filter((m) => ['engagee', 'en_transit', 'deposee_relais'].includes(m.statut));

  const villesDisponibles = [...new Set(available.map((m) => m.ville).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));

  const carnetItems = (carnetView === 'mes-missions'
    ? mesMissions.map((mission) => ({ key: `eng-${mission.id}`, mission, kind: 'engagee' }))
    : (carnetView === 'destination' ? missionsDestination : missionsToutes)
      .map((mission) => ({ key: mission.id, mission, kind: 'annonce' })));

  const carnetEmptyText = carnetView === 'mes-missions'
    ? t('voy_aucune_mission')
    : destination.trim()
      ? t('voy_trip_empty')
      : carnetView === 'destination'
        ? t('voy_trip_hint')
        : t('voy_aucune_annonce');

  const carnetTotalLabel = carnetView === 'mes-missions'
    ? t('carnet_total_missions', { n: carnetItems.length })
    : t('carnet_total_annonces', { n: carnetItems.length });

  // Récapitulatif de dépôt automatique après validation (e-mail lecteur envoyé)
  useEffect(() => {
    if (!user || recapMissions || validationOpen || detailMission) return;
    const key = `bordero_recap_depot_vu_${user.email}`;
    try {
      if (localStorage.getItem(key)) return;
    } catch { /* stockage indisponible */ }
    const notified = engagees.filter((m) => m.lecteur_notifie_at && ['engagee', 'en_transit', 'deposee_relais'].includes(m.statut));
    if (notified.length) {
      setRecapMissions(notified);
      try { localStorage.setItem(key, '1'); } catch { /* stockage indisponible */ }
    }
  }, [engagees, user, recapMissions, validationOpen, detailMission]);

  const acceptMission = async (id) => {
    const mission = available.find((m) => m.id === id);
    if (!mission) return false;
    if (validationBloquee) {
      toast.error(t('voy_profil_bloque_msg'));
      return false;
    }
    if (limitAtteinte || livresActifs >= MAX_MISSIONS) {
      toast.error(t('voy_valise_pleine_toast', { max: maxLivres }));
      return false;
    }
    if (enVerification.length > 0) {
      toast.error(t('voy_val_en_cours_note'));
      return false;
    }
    const rang = Math.min(MAX_MISSIONS, livresActifs + 1);

    const statsBefore = statsActuelles;
    const statsAfter = { ...statsActuelles, missionsAcceptees: statsActuelles.missionsAcceptees + 1, maxLivresParVoyage: Math.max(statsActuelles.maxLivresParVoyage, rang) };
    const before = getBadgesDebloques(statsBefore);
    const after = getBadgesDebloques(statsAfter);
    const nouveaux = after.filter((badgeId) => !before.includes(badgeId));

    setBusyId(mission.id);
    try {
      // La commission n'est pas envoyée : le serveur la calcule lui-même.
      const response = await base44.functions.invoke('accepterMissionAnnonce', { mission_id: mission.id });
      if (response?.data?.error) throw new Error(response.data.error);
      const saved = response?.data?.mission;
      const accepted = saved
        ? { ...formatMissionRecord(saved, t, locale), engaged: true, rang: saved.numero_ordre || rang }
        : {
            ...mission,
            engaged: true,
            statut: 'acceptee',
            rawStatut: 'acceptee',
            status: 'a_valider',
            rang,
            commission: commissionFor(mission),
            acceptee_at: new Date().toISOString(),
            reservation_expire_at: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
            validation_soumise_at: '',
          };
      setEngagees((prev) => [...prev, accepted]);
      setAvailable((prev) => prev.filter((m) => m.id !== mission.id));
      toast.success(t('voy_accept_success'));
      if (nouveaux.length > 0) {
        const badge = BADGES_CONFIG.find((b) => b.id === nouveaux[0]);
        if (badge) setTimeout(() => setNewBadge(badge), 500);
      }
      return true;
    } catch (err) {
      toast.error(err?.response?.data?.error || err?.data?.error || err?.message || t('voy_accept_error'));
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const declareDepart = async (missionIds) => {
    const ids = (missionIds || []).filter(Boolean);
    if (!ids.length) return false;
    setDepartBusy(true);
    try {
      const response = await base44.functions.invoke('validerMissionsVoyageur', { action: 'depart', mission_ids: ids });
      if (response?.data?.error) throw new Error(response.data.error);
      setRecapMissions((prev) => (prev
        ? prev.map((m) => (ids.includes(m.id) ? { ...m, statut: 'en_transit', rawStatut: 'en_transit', status: 'en_transit', depart_at: new Date().toISOString() } : m))
        : prev));
      toast.success(t('voy_depart_success'));
      if (user) await loadUserData(user).catch(() => {});
      return true;
    } catch (err) {
      toast.error(err?.response?.data?.error || err?.data?.error || err?.message || t('voy_depart_error'));
      return false;
    } finally {
      setDepartBusy(false);
    }
  };

  const removeMission = async (mission) => {
    if (mission.statut !== 'acceptee' || mission.validation_soumise_at) return;
    const previousEngagees = engagees;
    const previousAvailable = available;
    setEngagees((prev) => prev.filter((m) => m.id !== mission.id).map((m, index) => ({ ...m, rang: index + 1 })));
    setAvailable((prev) => (prev.some((m) => m.id === mission.id)
      ? prev
      : [{ ...mission, engaged: false, status: undefined, rang: undefined, commission: undefined, statut: 'disponible', rawStatut: 'disponible', reservation_expire_at: '', validation_soumise_at: '' }, ...prev]));

    if (mission.source === 'db') {
      try {
        await base44.entities.MissionVoyageur.update(mission.id, {
          voyageur_email: '',
          statut: 'disponible',
          numero_ordre: null,
          commission: null,
          acceptee_at: '',
          reservation_expire_at: '',
          validation_soumise_at: '',
          isbn_verifie: '',
          isbn_verifie_at: '',
          voyage_id: '',
        });
        toast.success(t('voy_remove_success'));
      } catch {
        setEngagees(previousEngagees);
        setAvailable(previousAvailable);
        toast.error(t('voy_remove_error'));
      }
    }
    setDetailMission(null);
  };

  const updateMissionStatus = (missionId, status) => {
    setEngagees((prev) => prev.map((m) => (m.id === missionId ? { ...m, status } : m)));
  };

  const openMissionAction = (mission, action) => {
    if (action === 'livree') {
      updateMissionStatus(mission.id, 'livree');
      return;
    }
    setScanMission(mission);
    setModalParam('scan-validation');
  };

  const openRecapForMission = (mission) => {
    const group = missionsActives.filter((m) => m.id === mission.id
      || (m.point_relais_id && m.point_relais_id === mission.point_relais_id)
      || (!m.point_relais_id && m.point_relais_nom === mission.point_relais_nom));
    setRecapMissions(group.length ? group : [mission]);
  };

  const relayForMission = (mission) => relaisList.find((r) => r.id === mission.point_relais_id)
    || relaisList.find((r) => r.nom && r.nom === mission.point_relais_nom)
    || null;

  const handleRefresh = async () => {
    if (user) await Promise.all([loadAvailableMissions(), loadUserData(user)]);
    else await loadAvailableMissions();
    setDestination('');
    await new Promise((r) => setTimeout(r, 800));
  };

  const renderCarnetItem = (item, index, compact) => {
    const { mission, kind } = item;
    if (kind === 'engagee') {
      return (
        <CarnetAnnonceAcceptee
          mission={mission}
          index={index}
          compact={compact}
          onScan={openMissionAction}
          onRemove={removeMission}
          onDetail={(m) => setDetailMission(m)}
          onValidate={() => setValidationOpen(true)}
          onRecap={openRecapForMission}
          onDepart={(mission) => declareDepart([mission.id])}
        />
      );
    }
    return (
      <CarnetAnnonce
        mission={mission}
        index={index}
        compact={compact}
        commission={commissionFor(mission)}
        onAccept={(m) => acceptMission(m.id)}
        onDetail={(m) => setDetailMission(m)}
        disabled={acceptBloque || busyId === mission.id}
      />
    );
  };

  const brandText = (
    <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 20, color: 'var(--bordeaux)', letterSpacing: 0.5, whiteSpace: 'nowrap' }}>
      ✦ BORDERO
    </span>
  );

  const brandChip = (
    <span style={{
      padding: '4px 10px', background: 'rgba(110, 30, 46, 0.08)', border: '1px solid var(--bordeaux)',
      borderRadius: 999, fontFamily: FONT_UI, fontSize: 10, fontWeight: 700,
      letterSpacing: 1.5, color: 'var(--bordeaux)', whiteSpace: 'nowrap',
    }}>
      {t('carnet_chip_carnet')}
    </span>
  );

  const searchField = (
    <div style={{ position: 'relative', width: isTablet ? 240 : '100%', flexShrink: 0 }}>
      <Search
        size={18}
        aria-hidden="true"
        style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--bordeaux)' }}
      />
      <input
        type="search"
        aria-label={t('carnet_search_placeholder')}
        value={destination}
        onChange={(e) => setDestination(e.target.value)}
        placeholder={t('carnet_search_placeholder')}
        list="carnet-destinations"
        autoComplete="off"
        style={{
          width: '100%', minHeight: 46, padding: '10px 38px', boxSizing: 'border-box',
          fontFamily: FONT_UI, fontSize: 14,
        }}
      />
      {destination && (
        <button
          type="button"
          onClick={() => setDestination('')}
          aria-label={t('voy_trip_clear')}
          title={t('voy_trip_clear')}
          style={{
            position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)',
            width: 34, height: 34, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            background: 'transparent', border: 'none', color: 'var(--encre-douce)', cursor: 'pointer',
          }}
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
      <datalist id="carnet-destinations">
        {villesDisponibles.map((city) => <option key={city} value={city} />)}
      </datalist>
    </div>
  );

  const chips = (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      <button
        type="button"
        onClick={() => setCarnetView('toutes')}
        aria-pressed={carnetView === 'toutes'}
        style={{ ...chipBase, ...(carnetView === 'toutes' ? chipActive : chipIdle) }}
      >
        {t('carnet_chip_all', { n: missionsToutes.length })}
      </button>
      <button
        type="button"
        onClick={() => setCarnetView('destination')}
        aria-pressed={carnetView === 'destination'}
        style={{ ...chipBase, ...(carnetView === 'destination' ? chipActive : chipIdle) }}
      >
        {t('carnet_chip_destination')}
      </button>
      <button
        type="button"
        onClick={() => setCarnetView('mes-missions')}
        aria-pressed={carnetView === 'mes-missions'}
        style={{ ...chipBase, ...(carnetView === 'mes-missions' ? chipActive : chipIdle) }}
      >
        {t('carnet_chip_mes_missions')}
      </button>
    </div>
  );

  const noteValise = (
    <div style={{
      position: 'relative', transform: 'rotate(1.2deg)', marginTop: 4,
      display: 'flex', flexDirection: 'column', gap: 4, padding: '22px 16px 14px',
      background: '#FBF0D8', border: '1px solid var(--bordero-line)',
      borderRadius: 'var(--bordero-radius-md)', boxShadow: '0 5px 12px rgba(59, 42, 35, 0.15)',
    }}>
      <span
        aria-hidden="true"
        style={{
          position: 'absolute', top: -10, left: '50%', transform: 'translateX(-50%) rotate(-4deg)',
          width: 76, height: 20, background: 'rgba(215, 187, 120, 0.70)',
          border: '1px solid rgba(199, 161, 90, 0.60)', pointerEvents: 'none',
        }}
      />
      <div style={{
        fontFamily: FONT_UI, fontSize: 10, fontWeight: 700, letterSpacing: 1.5,
        textTransform: 'uppercase', color: 'var(--cta-orange-dark)',
      }}>
        {t('carnet_valise_kicker')}
      </div>
      <div style={{ fontFamily: FONT_UI, fontSize: 13, color: 'var(--bois-fonce)' }}>
        {t('carnet_valise_summary', {
          livres: livresActifs,
          quota: maxLivres,
          commission: totalCommission.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
        })}
      </div>
      {voyageActif && (
        <div style={{ fontFamily: FONT_BODY, fontSize: 14, color: 'var(--encre-douce)' }}>
          {t('carnet_valise_next', {
            ville: voyageActif.arrivee_ville,
            date: voyageActif.date_vol ? new Date(voyageActif.date_vol).toLocaleDateString(locale) : '',
          })}
        </div>
      )}
    </div>
  );

  const validationList = aValider.filter((m) => m.source === 'db');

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
                setScanMission(null);
                clearModalParam('scan-validation');
                if (user) loadUserData(user).catch(() => {});
              }}
            />
          </Suspense>
        )}

        {detailMission && (
          <MissionDetailModal
            mission={detailMission}
            relay={relayForMission(detailMission)}
            busy={busyId === detailMission.id}
            onClose={() => setDetailMission(null)}
            onAccept={async (mission) => { const ok = await acceptMission(mission.id); if (ok) setDetailMission(null); }}
            onValidate={() => { setDetailMission(null); setValidationOpen(true); }}
            onRemove={(mission) => removeMission(mission)}
            onRecap={(mission) => { setDetailMission(null); openRecapForMission(mission); }}
            onDepart={async (mission) => { const ok = await declareDepart([mission.id]); if (ok) setDetailMission(null); }}
            departBusy={departBusy}
          />
        )}

        {validationOpen && validationList.length > 0 && (
          <ValidationMissions
            missions={validationList}
            user={user}
            initialVoyage={voyages[0] || null}
            onClose={() => setValidationOpen(false)}
            onSubmitted={() => {
              setValidationOpen(false);
              if (user) loadUserData(user).catch(() => {});
              toast.success(t('voy_val_envoye_toast'));
            }}
          />
        )}

        {recapMissions && (
          <RecapitulatifDepot
            missions={recapMissions}
            relaisList={relaisList}
            onDepart={(missions) => declareDepart(missions.map((m) => m.id))}
            departBusy={departBusy}
            onClose={() => setRecapMissions(null)}
          />
        )}

        <VoyageurSectionTabs active={activeVoyageurTab} onChange={setActiveVoyageurTab} />

        {activeVoyageurTab === 'missions' && (
          <section aria-label={t('carnet_title')}>
            <header style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
              {isTablet ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      {brandText}
                      {brandChip}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      {searchField}
                      <span style={{
                        padding: '6px 12px', background: 'var(--bordero-surface-strong)',
                        border: '1px solid var(--bordero-line)', borderRadius: 999,
                        fontFamily: FONT_UI, fontSize: 10, fontWeight: 700, letterSpacing: 1,
                        textTransform: 'uppercase', color: 'var(--encre-douce)', whiteSpace: 'nowrap',
                      }}>
                        {t('carnet_user_chip', { name: user?.full_name?.split(' ')[0] || t('voy_default_name') })}
                      </span>
                    </div>
                  </div>
                  <h1 style={{
                    margin: 0, fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 36,
                    lineHeight: 1.05, color: 'var(--bordeaux-dark)',
                  }}>
                    {t('carnet_title')}
                  </h1>
                  <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
                    <p style={{
                      margin: 0, maxWidth: 520, fontFamily: FONT_BODY, fontSize: 16,
                      lineHeight: 1.45, color: 'var(--encre-douce)',
                    }}>
                      {t('carnet_lede')}
                    </p>
                    {chips}
                  </div>
                </>
              ) : (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                    {brandText}
                    {brandChip}
                  </div>
                  <h1 style={{
                    margin: 0, fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 34,
                    lineHeight: 1.05, color: 'var(--bordeaux-dark)',
                  }}>
                    {t('carnet_title')}
                  </h1>
                  <p style={{
                    margin: 0, fontFamily: FONT_BODY, fontSize: 16,
                    lineHeight: 1.45, color: 'var(--encre-douce)',
                  }}>
                    {t('carnet_lede')}
                  </p>
                  {chips}
                  {searchField}
                </>
              )}
            </header>

            {validationBloquee ? (
              <div className="bordero-note" data-tone="alerte" style={{ marginBottom: 16 }}>
                {t('voy_profil_bloque_msg')}
              </div>
            ) : (
              <div className="bordero-note" data-tone="attente" style={{ marginBottom: 16 }}>
                {t('voy_reservation_info', { max: maxLivres })}
              </div>
            )}

            {enVerification.length > 0 && (
              <div className="bordero-note" data-tone="attente" style={{ marginBottom: 16 }}>
                ⏳ {t('voy_val_en_cours_note')}
              </div>
            )}

            {!enVerification.length && aValider.length > 0 && (
              <div className="bordero-note" data-tone="attente" style={{ marginBottom: 16, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <span>{t('voy_val_barre_note', { n: aValider.length })}</span>
                <button type="button" onClick={() => setValidationOpen(true)} className="bordero-action-primary" style={{ minHeight: 42, padding: '10px 14px', fontSize: 11 }}>
                  {t('voy_val_barre_btn', { n: aValider.length })}
                </button>
              </div>
            )}

            {limitAtteinte && (
              <div className="bordero-note" data-tone="attente" style={{ marginBottom: 16 }}>
                {t('voy_quota_atteint_msg', { livres: maxLivres, kg: quotaKg, zone: zoneVoyage.label })}
              </div>
            )}

            {validationEnAttente && !validationBloquee && (
              <div className="bordero-note" data-tone="attente" style={{ marginBottom: 16 }}>
                {t('voy_vol_attente_msg')}
              </div>
            )}

            {voyageActif && (
              <div className="bordero-note" data-tone="valide" style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                ✈️ <span>{t('voy_filtre_sur', { ville: voyageActif.arrivee_ville, date: voyageActif.date_vol })}</span>
              </div>
            )}

            {recapDisponibles.length > 0 && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 10 }}>
                <button type="button" onClick={() => setRecapMissions(recapDisponibles)} className="bordero-action-secondary" style={{ minHeight: 40, padding: '9px 14px', fontSize: 10 }}>
                  📋 {t('voy_recap_ouvrir')}
                </button>
              </div>
            )}

            {!isTablet && (
              <div style={{
                fontFamily: FONT_UI, fontSize: 10, fontWeight: 700, letterSpacing: 2,
                textTransform: 'uppercase', color: 'var(--encre-douce)', padding: '8px 4px 4px',
              }}>
                {t('carnet_label_epinglees')}
              </div>
            )}

            <CarnetSlideshow
              items={carnetItems}
              renderItem={renderCarnetItem}
              emptyText={carnetEmptyText}
              totalLabel={carnetTotalLabel}
              mobileNote={noteValise}
              resetKey={`${carnetView}|${destination}`}
            />
          </section>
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
                  if (user) loadUserData(user).catch(() => {});
                }}
              />
            )}
          </>
        )}
      </div>
    </PullToRefresh>
  );
}

