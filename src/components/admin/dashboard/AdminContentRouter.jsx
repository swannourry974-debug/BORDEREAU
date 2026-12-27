import React, { lazy, Suspense } from 'react';
import AdminHomeDashboard from './AdminHomeDashboard';

// Un chunk par onglet : l'accueil reste dans le chunk initial.
const AdminActivityApp = lazy(() => import('@/components/admin/AdminActivityApp'));
const AdminAnalyticsBehavior = lazy(() => import('@/components/admin/AdminAnalyticsBehavior'));
const AdminAchatsVilles = lazy(() => import('@/components/admin/AdminAchatsVilles'));
const AdminLivraisonsEtats = lazy(() => import('@/components/admin/AdminLivraisonsEtats'));
const AdminLitiges = lazy(() => import('@/components/admin/AdminLitiges'));
const AdminReseauRelais = lazy(() => import('@/components/admin/AdminReseauRelais'));
const AdminCommandesCollectif = lazy(() => import('@/components/admin/AdminCommandesCollectif'));
const ValidationPointsRelais = lazy(() => import('@/components/admin/ValidationPointsRelais'));
const AdminValidationVoyageurs = lazy(() => import('@/components/admin/AdminValidationVoyageurs'));
const AdminDossierCanvas = lazy(() => import('@/components/admin/dossier/AdminDossierCanvas'));
const AdminCatalogueSync = lazy(() => import('@/components/admin/AdminCatalogueSync'));
const AdminFacturesAEnvoyer = lazy(() => import('@/components/admin/AdminFacturesAEnvoyer'));
const AdminScannerColis = lazy(() => import('@/components/admin/AdminScannerColis'));
const AdminQrLivraisons = lazy(() => import('@/components/admin/AdminQrLivraisons'));

const TAB_PANELS = {
  'activite': AdminActivityApp,
  'analytics': AdminAnalyticsBehavior,
  'villes': AdminAchatsVilles,
  'livraisons': AdminLivraisonsEtats,
  'litiges': AdminLitiges,
  'relais': AdminReseauRelais,
  'collectif': AdminCommandesCollectif,
  'validation-relais': ValidationPointsRelais,
  'validation-voyageurs': AdminValidationVoyageurs,
  'dossier-canvas': AdminDossierCanvas,
  'catalogue': AdminCatalogueSync,
  'factures': AdminFacturesAEnvoyer,
  'scanner': AdminScannerColis,
  'qr-livraisons': AdminQrLivraisons,
};

export default function AdminContentRouter(props) {
  const Panel = TAB_PANELS[props.activeTab];
  return (
    <Suspense fallback={null}>
      {Panel ? <Panel /> : <AdminHomeDashboard {...props.homeProps} />}
    </Suspense>
  );
}
