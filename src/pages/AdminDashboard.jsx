import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import AdminSidebar from '@/components/admin/dashboard/AdminSidebar';
import AdminContentRouter from '@/components/admin/dashboard/AdminContentRouter';
import AdminCategoryButtons from '@/components/admin/dashboard/AdminCategoryButtons';
import { buildAdminStats, searchAdminData } from '@/components/admin/dashboard/adminDashboardData';
import { TEST_MODE_OPEN_ALL_PROFILES } from '@/lib/testMode';

const TABS = [
  { id: 'dashboard', label: 'Accueil' },
  { id: 'validation-relais', label: 'Validation relais' },
  { id: 'validation-voyageurs', label: 'Validation voyageurs' },
  { id: 'activite', label: "Activité de l'appli" },
  { id: 'analytics', label: 'Analytics comportements' },
  { id: 'villes', label: 'Achats par villes' },
  { id: 'livraisons', label: 'Livraisons & États' },
  { id: 'litiges', label: 'Tableau litiges' },
  { id: 'collectif', label: 'Malles Collecte' },
  { id: 'catalogue', label: 'Catalogue livres' },
  { id: 'relais', label: 'Réseau Points Relais' },
  { id: 'dossier-canvas', label: 'Dossier Canvas' },
];

export default function AdminDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(() => {
    const requested = new URLSearchParams(window.location.search).get('onglet');
    return TABS.some(tab => tab.id === requested) ? requested : 'dashboard';
  });
  const [user, setUser] = useState(null);
  const [authorized, setAuthorized] = useState(null);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ commandes: [], relais: [], missions: [], users: [] });
  const [selectedCountry, setSelectedCountry] = useState('all');
  const [selectedRelay, setSelectedRelay] = useState('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    base44.auth.me().then(async u => {
      const isAllowed = TEST_MODE_OPEN_ALL_PROFILES || u?.role === 'admin' || u?.role === 'admin_secondaire';
      setUser(u);
      setAuthorized(isAllowed);
      if (!isAllowed) {
        setLoading(false);
        return;
      }
      try {
        const [commandes, relais, missions] = await Promise.all([
          base44.entities.Commande.list('-created_date', 500),
          base44.entities.PointRelais.list('-updated_date', 250),
          base44.entities.MissionVoyageur.list('-updated_date', 300),
        ]);
        const users = u?.role === 'admin' ? await base44.entities.User.list('-updated_date', 250) : [];
        setData({ commandes, relais, missions, users });
      } finally {
        setLoading(false);
      }
    }).catch(() => {
      setAuthorized(false);
      setLoading(false);
    });
  }, []);

  const isAgentBordeur = user?.role === 'admin_secondaire';
  const visibleTabs = isAgentBordeur ? TABS.filter(t => !['validation-relais', 'validation-voyageurs', 'analytics'].includes(t.id)) : TABS;
  const effectiveTab = visibleTabs.some(tab => tab.id === activeTab) ? activeTab : 'dashboard';

  const changeTab = (tab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'dashboard' ? {} : { onglet: tab }, { replace: true });
  };

  // L'arborescence pointe directement sur /admin?onglet=<rubrique>.
  useEffect(() => {
    const requested = searchParams.get('onglet');
    const next = TABS.some(tab => tab.id === requested) ? requested : 'dashboard';
    setActiveTab(current => (current === next ? current : next));
  }, [searchParams]);
  const stats = useMemo(() => buildAdminStats({ ...data, selectedCountry, selectedRelay }), [data, selectedCountry, selectedRelay]);
  const searchResults = useMemo(() => searchAdminData(query, data), [query, data]);
  const openOfficialLogin = () => base44.auth.logout('/admin');
  const changeCountry = (country) => {
    setSelectedCountry(country);
    setSelectedRelay('all');
  };

  if (authorized === null || loading) {
    return <div className="min-h-screen flex items-center justify-center bg-background"><div className="w-9 h-9 border-4 border-bordeaux/20 border-t-bordeaux rounded-full animate-spin" /></div>;
  }

  if (!authorized) {
    return <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background text-bordeaux"><div className="text-5xl">🔒</div><div className="font-ui text-xl tracking-[4px] uppercase">Accès refusé</div><a href="/" className="underline text-bordeaux/70">← Retour à l'application</a></div>;
  }

  return (
    <div className="min-h-screen bg-background text-foreground md:flex">
      <AdminSidebar tabs={visibleTabs} activeTab={effectiveTab} onTabChange={changeTab} isAgentBordeur={isAgentBordeur} onOfficialLogin={openOfficialLogin} />
      <main className="flex-1 p-4 md:p-6 lg:p-8 overflow-hidden space-y-5">
        <AdminCategoryButtons tabs={visibleTabs} activeTab={effectiveTab} onTabChange={changeTab} />
        <AdminContentRouter
          activeTab={effectiveTab}
          homeProps={{
            stats,
            filters: { country: selectedCountry, relay: selectedRelay },
            onCountryChange: changeCountry,
            onRelayChange: setSelectedRelay,
            search: { query, setQuery, results: searchResults, users: data.users },
          }}
        />
      </main>
    </div>
  );
}