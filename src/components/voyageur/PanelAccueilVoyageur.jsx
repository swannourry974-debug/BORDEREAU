import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { PerfoStrip } from '@/components/bordereau/shared';
import MissionAnnouncementList from './MissionAnnouncementList';
import VoyageurTripSearch, { missionMatchesDestination } from './VoyageurTripSearch';
import { PAPER, EYEBROW } from '@/components/scan/ScanKit';
import { useLang } from '@/lib/LangContext';

export default function PanelAccueilVoyageur() {
  const { t } = useLang();
  const [user, setUser] = useState(null);
  const [missions, setMissions] = useState([]);
  const [annonces, setAnnonces] = useState([]);
  const [destination, setDestination] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      setUser(u);
      if (!u) { setLoading(false); return; }
      const [allMissions, annoncesOuvertes] = await Promise.all([
        base44.entities.MissionVoyageur.filter({ voyageur_email: u.email }, { sort: '-updated_date', limit: 80 }),
        base44.entities.MissionVoyageur.filter({ statut: { $in: ['disponible', 'expiree'] }, mode_livraison: 'express' }, { sort: '-created_date', limit: 40 }),
      ]);
      setMissions(allMissions?.items || allMissions || []);
      setAnnonces(annoncesOuvertes?.items || annoncesOuvertes || []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const livresEnCours = missions.filter(m => ['acceptee', 'engagee'].includes(m.statut));
  const annoncesFiltrees = annonces.filter(m => missionMatchesDestination(m, destination));
  const livresEnCoursFiltres = livresEnCours.filter(m => missionMatchesDestination(m, destination));

  if (loading) {
    return <div className="text-center py-10 font-fell italic text-encre/45">{t('voy_chargement')}</div>;
  }

  return (
    <div>
      <header style={{ ...PAPER, padding: '18px 20px', marginBottom: 16, position: 'relative', overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <div style={EYEBROW}>{t('voy_eyebrow')}</div>
            <h1 className="bordero-title" style={{ fontSize: 'clamp(21px, 4vw, 27px)', lineHeight: 1.15, margin: '6px 0 0' }}>
              {t('voy_bonjour', { name: user?.full_name?.split(' ')[0] || t('voy_default_name') })}
            </h1>
            <p className="bordero-copy" style={{ fontSize: 14, fontStyle: 'italic', margin: '4px 0 0' }}>
              {t('voy_subtitle')}
            </p>
          </div>
          <span aria-hidden="true" style={{ fontSize: 34, lineHeight: 1, opacity: 0.2, color: 'var(--bordeaux)' }}>✈️</span>
        </div>
        <a
          href="/scanner"
          className="bordero-action-primary"
          style={{ display: 'inline-flex', width: '100%', padding: '12px 18px', marginTop: 12, fontSize: 11, textDecoration: 'none' }}
        >
          {t('voy_scanner_livre')}
        </a>
      </header>

      <VoyageurTripSearch
        missions={annonces}
        destination={destination}
        onChange={setDestination}
        resultCount={annoncesFiltrees.length}
      />

      <MissionAnnouncementList
        title={t('voy_annonces_titre')}
        missions={annoncesFiltrees}
        emptyText={destination.trim() ? t('voy_trip_empty') : t('voy_aucune_annonce')}
      />
      <MissionAnnouncementList
        title={t('voy_livres_route_titre')}
        missions={livresEnCoursFiltres}
        grouped
        emptyText={t('voy_aucune_annonce')}
      />

      <PerfoStrip />
    </div>
  );
}
