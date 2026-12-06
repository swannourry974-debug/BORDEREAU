import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { SectionTitle, PerfoStrip } from '@/components/bordereau/shared';
import VoyageurStatsCard from './VoyageurStatsCard';
import MissionAnnouncementList from './MissionAnnouncementList';
import LangSwitcher from '@/components/shared/LangSwitcher';
import { PAPER, EYEBROW, PILL } from '@/components/scan/ScanKit';

export default function PanelAccueilVoyageur() {
  const [user, setUser] = useState(null);
  const [missions, setMissions] = useState([]);
  const [annonces, setAnnonces] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      setUser(u);
      if (!u) { setLoading(false); return; }
      const [allMissions, annoncesOuvertes] = await Promise.all([
        base44.entities.MissionVoyageur.filter({ voyageur_email: u.email }, { sort: '-updated_date', limit: 80 }),
        base44.entities.MissionVoyageur.filter({ statut: { $in: ['disponible', 'expiree'] }, mode_livraison: 'express' }, { sort: '-created_date', limit: 12 }),
      ]);
      setMissions(allMissions?.items || allMissions || []);
      setAnnonces(annoncesOuvertes?.items || annoncesOuvertes || []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const livresEnCours = missions.filter(m => ['acceptee', 'engagee'].includes(m.statut));
  const livresLivres = missions.filter(m => ['livree', 'retiree'].includes(m.statut));

  if (loading) {
    return <div className="text-center py-10 font-fell italic text-encre/45">Chargement…</div>;
  }

  return (
    <div>
      <header style={{ ...PAPER, padding: '18px 20px', marginBottom: 16, position: 'relative', overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <div style={EYEBROW}>Espace voyageur</div>
            <h1 className="bordero-title" style={{ fontSize: 'clamp(21px, 4vw, 27px)', lineHeight: 1.15, margin: '6px 0 0' }}>
              Bonjour {user?.full_name?.split(' ')[0] || 'Voyageur'}
            </h1>
            <p className="bordero-copy" style={{ fontSize: 14, fontStyle: 'italic', margin: '4px 0 0' }}>
              Annonces anonymes, niveau et livres en route.
            </p>
          </div>
          <span aria-hidden="true" style={{ fontSize: 34, lineHeight: 1, opacity: 0.2, color: 'var(--bordeaux)' }}>✈️</span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          <span style={PILL}>En cours <strong style={{ fontFamily: "'Playfair Display', serif", fontSize: 12 }}>{livresEnCours.length}</strong></span>
          <span style={{ ...PILL, borderColor: 'var(--statut-valide)', color: 'var(--statut-valide)' }}>Livrés <strong style={{ fontFamily: "'Playfair Display', serif", fontSize: 12 }}>{livresLivres.length}</strong></span>
          <span style={PILL}>Annonces <strong style={{ fontFamily: "'Playfair Display', serif", fontSize: 12 }}>{annonces.length}</strong></span>
        </div>
        <a
          href="/scanner"
          className="bordero-action-primary"
          style={{ display: 'inline-flex', width: '100%', padding: '12px 18px', marginTop: 12, fontSize: 11, textDecoration: 'none' }}
        >
          📷 Scanner un livre
        </a>
      </header>

      <MissionAnnouncementList title="Annonces ouvertes récentes" missions={annonces} emptyText="Aucune annonce pour l’instant." />
      <MissionAnnouncementList title="Livres en route" missions={livresEnCours} grouped emptyText="Aucune annonce pour l’instant." />

      <SectionTitle>Choix de la langue</SectionTitle>
      <div style={{ background: 'var(--papier)', border: '1.5px solid rgba(26,16,8,0.2)', padding: 16, marginBottom: 18, boxShadow: '3px 3px 0 rgba(26,16,8,0.10)' }}>
        <LangSwitcher />
      </div>

      <SectionTitle>Récapitulatif livres & niveau</SectionTitle>
      <VoyageurStatsCard missions={missions} />
      <div style={{ background: 'var(--papier)', border: '1.5px solid rgba(26,16,8,0.2)', padding: 16, marginBottom: 18, boxShadow: '3px 3px 0 rgba(26,16,8,0.10)' }}>
        <div className="font-special" style={{ fontSize: 10, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--bordeaux)', marginBottom: 10 }}>
          Livres transportés
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div style={{ background: 'rgba(128,0,32,0.06)', padding: 12, textAlign: 'center' }}>
            <div className="font-playfair" style={{ fontSize: 26, color: 'var(--bordeaux)', fontWeight: 700 }}>{livresEnCours.length}</div>
            <div className="font-special" style={{ fontSize: 8, letterSpacing: 1.5, textTransform: 'uppercase', color: 'rgba(26,16,8,0.45)' }}>En cours</div>
          </div>
          <div style={{ background: 'rgba(45,106,45,0.08)', padding: 12, textAlign: 'center' }}>
            <div className="font-playfair" style={{ fontSize: 26, color: 'var(--statut-valide)', fontWeight: 700 }}>{livresLivres.length}</div>
            <div className="font-special" style={{ fontSize: 8, letterSpacing: 1.5, textTransform: 'uppercase', color: 'rgba(26,16,8,0.45)' }}>Livrés</div>
          </div>
        </div>
      </div>

      <PerfoStrip />
    </div>
  );
}
