import React, { lazy, Suspense } from 'react';
import { ArrowLeft } from 'lucide-react';
import AdminHomeDashboard from './AdminHomeDashboard';
import { useLang } from '@/lib/LangContext';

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

export default function AdminContentRouter({ activeTab, tabs = [], groups = [], onTabChange, homeProps }) {
  const { t } = useLang();
  const Panel = TAB_PANELS[activeTab];
  const tab = tabs.find(item => item.id === activeTab);
  const group = groups.find(item => item.id === tab?.group);

  return (
    <div className="space-y-4">
      {tab && (
        <header className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-bordeaux/15 bg-papier/85 px-4 py-3 shadow-[3px_3px_0_rgba(26,16,8,0.06)]">
          <div className="min-w-0">
            {group && (
              <div className="font-ui text-[10px] font-bold uppercase tracking-[2.5px] text-bordeaux/55">{t(group.labelKey)}</div>
            )}
            <h1 className="font-heading text-2xl leading-tight text-bordeaux">{t(tab.labelKey)}</h1>
            <p className="font-body text-sm italic text-encre/65">{t(tab.descKey)}</p>
          </div>
          {activeTab !== 'dashboard' && onTabChange && (
            <button
              type="button"
              onClick={() => onTabChange('dashboard')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-bordeaux/25 bg-creme px-3 py-2 font-ui text-[11px] uppercase tracking-[1.5px] text-bordeaux transition hover:border-cta hover:text-cta"
            >
              <ArrowLeft size={14} aria-hidden="true" /> {t('adm_back_home')}
            </button>
          )}
        </header>
      )}
      <Suspense fallback={null}>
        {Panel ? <Panel /> : <AdminHomeDashboard {...homeProps} />}
      </Suspense>
    </div>
  );
}
