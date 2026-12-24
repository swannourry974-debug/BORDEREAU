import React, { lazy, Suspense, useState, useEffect } from 'react';
import { Search, X } from 'lucide-react';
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
    auteur: record.auteur || '',
    type: record.type || 'Poche',
    poids: record.poids || '200g',
    zone_id: record.zone_id || 'international',
    mode_livraison: record.mode_livraison || 'express',
    date_limite: record.date_limite,
    commission: record.commission,
    commande_id: record.commande_id || '',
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
  const [available, setAvailable] = useState(AVAILABLE_MISSIONS);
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

  // Carnet de missions : annonces disponibles filtrees par la recherche et le voyage actif.
  const matchesDestination = (mission) => missionMatchesDestination(mission, destination);
  const missionsMode = available.filter(m => m.mode_livraison === 'express' && matchesDestination(m));
  const matchVoyage = (mission) => voyageActif
    ? mission.ville.toLowerCase().includes(voyageActif.arrivee_ville.toLowerCase())
    : true;
  const missionsToutes = missionsMode.filter(matchVoyage);
  const hasDestination = Boolean(destination.trim() || voyageActif);
  const missionsDestination = hasDestination
    ? missionsMode.filter(m => (destination.trim() ? true : matchVoyage(m)))
    : [];
  const searchedMissionsActives = missionsActives.filter(matchesDestination);
  const searchedMissionsArchivees = missionsArchivees.filter(matchesDestination);
  const mesMissions = [...searchedMissionsActives, ...searchedMissionsArchivees];

  const villesDisponibles = [...new Set(available.map(m => m.ville).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));

  const commissionFor = (mission) => {
    if (mission.commission) return mission.commission;
    const missionZone = Object.values(ZONES).find(z => z.id === mission.zone_id) || zoneVoyage;
    return getCommission(missionZone, livresActifs + 1);
  };

  const carnetItems = (carnetView === 'mes-missions'
    ? mesMissions.map(mission => ({ key: `eng-${mission.id}`, mission, kind: 'engagee' }))
    : (carnetView === 'destination' ? missionsDestination : missionsToutes)
      .map(mission => ({ key: mission.id, mission, kind: 'annonce' })));

  const carnetEmptyText = carnetView === 'mes-missions'
    ? t('voy_aucune_mission')
    : destination.trim()
      ? t('voy_trip_empty')
      : carnetView === 'destination' && !voyageActif
        ? t('voy_trip_hint')
        : t('voy_aucune_annonce');

  const carnetTotalLabel = carnetView === 'mes-missions'
    ? t('carnet_total_missions', { n: carnetItems.length })
    : t('carnet_total_annonces', { n: carnetItems.length });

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
    setDestination('');
    await new Promise(r => setTimeout(r, 800));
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
        />
      );
    }
    return (
      <CarnetAnnonce
        mission={mission}
        index={index}
        compact={compact}
        commission={commissionFor(mission)}
        onAccept={(m) => acceptMission(m.id, commissionFor(m))}
        disabled={limitAtteinte || validationBloquee || !voyageActif}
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
          quota: quotaLivres,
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
              resetKey={`${carnetView}|${destination}|${voyageActif?.id || ''}|${voyageActif?.arrivee_ville || ''}`}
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
                }}
              />
            )}
          </>
        )}
      </div>
    </PullToRefresh>
  );
}
