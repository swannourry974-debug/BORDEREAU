import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import AdminSidebar from '@/components/admin/dashboard/AdminSidebar';
import AdminContentRouter from '@/components/admin/dashboard/AdminContentRouter';
import { adminGroupsWithTabs, visibleAdminTabs } from '@/components/admin/dashboard/adminTabs';
import { buildAdminStats, searchAdminData } from '@/components/admin/dashboard/adminDashboardData';
import { TEST_MODE_OPEN_ALL_PROFILES } from '@/lib/testMode';
import { useLang } from '@/lib/LangContext';

export default function AdminDashboard() {
  const { t } = useLang();
  const [activeTab, setActiveTab] = useState('dashboard');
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
  // Un agent bordeur ne voit pas les fonctions réservées à l'administrateur principal.
  const visibleTabs = useMemo(() => visibleAdminTabs(user?.role), [user?.role]);
  const groups = useMemo(() => adminGroupsWithTabs(visibleTabs), [visibleTabs]);
  const stats = useMemo(() => buildAdminStats({ ...data, selectedCountry, selectedRelay, t }), [data, selectedCountry, selectedRelay, t]);
  const searchResults = useMemo(() => searchAdminData(query, data, t), [query, data, t]);
  const openOfficialLogin = () => base44.auth.logout('/admin');
  const changeCountry = (country) => {
    setSelectedCountry(country);
    setSelectedRelay('all');
  };

  if (authorized === null || loading) {
    return <div className="min-h-screen flex items-center justify-center bg-background"><div className="w-9 h-9 border-4 border-bordeaux/20 border-t-bordeaux rounded-full animate-spin" /></div>;
  }

  if (!authorized) {
    return <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background text-bordeaux"><div className="text-5xl">🔒</div><div className="font-ui text-xl tracking-[4px] uppercase">{t('adm_access_denied')}</div><a href="/" className="underline text-bordeaux/70">{t('adm_back_to_app')}</a></div>;
  }

  return (
    <div className="min-h-screen bg-background text-foreground md:flex">
      <AdminSidebar
        tabs={visibleTabs}
        groups={groups}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isAgentBordeur={isAgentBordeur}
        onOfficialLogin={openOfficialLogin}
      />
      <main className="min-w-0 flex-1 overflow-hidden p-4 md:p-6 lg:p-8">
        <AdminContentRouter
          activeTab={activeTab}
          tabs={visibleTabs}
          groups={groups}
          onTabChange={setActiveTab}
          homeProps={{
            stats,
            filters: { country: selectedCountry, relay: selectedRelay },
            onCountryChange: changeCountry,
            onRelayChange: setSelectedRelay,
            search: { query, setQuery, results: searchResults, users: data.users },
            groups,
            onNavigate: setActiveTab,
          }}
        />
      </main>
    </div>
  );
}
