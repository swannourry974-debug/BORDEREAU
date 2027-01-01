import React, { lazy, Suspense, useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useNavigate, useLocation } from 'react-router-dom';
import AppHeader from '../components/bordereau/AppHeader';
import RoleSwitcher from '../components/bordereau/RoleSwitcher';
import RoleOnboardingPrompt from '../components/bordereau/RoleOnboardingPrompt';
import BottomNav from '../components/bordereau/BottomNav';
import RelaisAccessNotice from '../components/relais/RelaisAccessNotice';
import WaitScreen from '@/components/shared/WaitScreen';
import AppFooter from '../components/bordereau/AppFooter';
import { TEST_MODE_OPEN_ALL_PROFILES } from '@/lib/testMode';
import { useLang } from '@/lib/LangContext';
import { getNavigation, getMobileNavigation, getPages, resolvePage, isPageInRole } from '@/config/arborescence';

// Un chunk par panneau : seul le panneau demandé est téléchargé.
const PanelCatalogue = lazy(() => import('../components/bordereau/PanelCatalogue'));
const PanelEtagere = lazy(() => import('../components/bordereau/PanelEtagere.jsx'));
const PanelMissions = lazy(() => import('../components/bordereau/PanelMissions'));
const PanelStock = lazy(() => import('../components/bordereau/PanelStockReal'));
const PanelAccueilVoyageur = lazy(() => import('../components/voyageur/PanelAccueilVoyageur'));
const PanelScannerVoyageur = lazy(() => import('../components/voyageur/PanelScannerVoyageur'));
const PanelScanner = lazy(() => import('../components/relais/PanelScannerReal'));
const PanelScannerLecteur = lazy(() => import('../components/lecteur/PanelScannerLecteur'));
const PanelProfils = lazy(() => import('../components/relais/PanelProfils'));
const PanelAccueilRelais = lazy(() => import('../components/relais/PanelAccueilRelais'));
const PanelProfil = lazy(() => import('./PanelProfil'));
const PanelWalletLecteur = lazy(() => import('../components/wallet/PanelWalletLecteur'));
const PanelWalletAdmin = lazy(() => import('../components/wallet/PanelWalletAdmin'));
const PanelAide = lazy(() => import('../components/aide/PanelAide'));
const PanelProgressionCollecte = lazy(() => import('@/components/collecte/PanelProgressionCollecte'));

function SidebarItem({ icon, label, active, onClick, depth = 0, badge = undefined }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        width: '100%',
        padding: `11px 20px 11px ${20 + depth * 16}px`,
        background: active ? 'rgba(128,0,32,0.07)' : 'transparent',
        borderLeft: active ? '3px solid var(--bordeaux)' : '3px solid transparent',
        border: 'none',
        borderLeftStyle: 'solid',
        cursor: 'pointer',
        textAlign: 'left',
        transition: 'all 0.15s',
        position: 'relative',
        outline: 'none',
        WebkitTapHighlightColor: 'transparent',
      }}
    >
      <span style={{ fontSize: 18 }}>{icon}</span>
      <span className="font-special" style={{
        fontSize: 11,
        letterSpacing: 2,
        textTransform: 'uppercase',
        color: active ? 'var(--bordeaux)' : 'rgba(26,16,8,0.55)',
        fontWeight: active ? 'bold' : 'normal',
      }}>{label}</span>
      {badge && (
        <span style={{
          marginLeft: 'auto',
          background: 'var(--bordeaux)',
          color: 'var(--creme)',
          fontSize: 9,
          width: 16,
          height: 16,
          borderRadius: '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'monospace',
        }}>{badge}</span>
      )}
    </button>
  );
}

export default function Bordero({ initialPanel }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useLang();
  const [role, setRole] = useState('lecteur');
  const [currentUser, setCurrentUser] = useState(null);
  const [roleSwitcherOpen, setRoleSwitcherOpen] = useState(false);
  const [rolePromptOpen, setRolePromptOpen] = useState(false);
  const [commandeOpen, setCommandeOpen] = useState(false);
  const [commandeBook, setCommandeBook] = useState(null);
  const [paymentStatus, setPaymentStatus] = useState(null); // 'success' | 'cancel' | null

  // Détecter le retour Stripe via query param
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const payment = params.get('payment');
    if (payment === 'success' || payment === 'cancel') {
      setPaymentStatus(payment);
      // Nettoyer l'URL sans recharger la page
      const clean = new URL(window.location.href);
      clean.searchParams.delete('payment');
      clean.searchParams.delete('session_id');
      window.history.replaceState({}, '', clean.toString());
    }
  }, []);

  useEffect(() => {
    base44.auth.me().then(async user => {
      if (!user) return;
      let activeUser = user;
      const isAdminAccount = ['admin', 'admin_secondaire'].includes(user.role);
      const manualProfile = localStorage.getItem(`bordero_active_profile_${user.email}`);
      const relais = (await base44.entities.PointRelais.filter({ gerant_email: user.email }, '-updated_date', 1))[0];
      if (!isAdminAccount && relais?.validation_admin === 'valide' && !['lecteur', 'voyageur'].includes(manualProfile)) {
        const updates = {
          role: 'relais',
          relais_valide: true,
          relais_validation_status: 'valide',
          point_relais_id: relais.id,
        };
        activeUser = user.role === 'relais' && user.relais_valide === true ? user : { ...user, ...updates };
        if (activeUser !== user) {
          base44.auth.updateMe(updates).then(updated => setCurrentUser(updated || activeUser)).catch(() => setCurrentUser(activeUser));
        }
        setRole('relais');
        if (!isPageInRole('relais', location.pathname)) navigate('/accueil-relais', { replace: true });
      } else {
        const requestedRole = new URLSearchParams(location.search).get('role');
        if (!isAdminAccount && requestedRole === 'voyageur') {
          const updates = { role: 'voyageur', role_prompt_seen: true };
          activeUser = { ...activeUser, ...updates };
          setRole('voyageur');
          localStorage.setItem(`bordero_role_prompt_seen_${activeUser.email}`, 'true');
          base44.auth.updateMe(updates).then(updated => setCurrentUser(updated || activeUser)).catch(() => setCurrentUser(activeUser));
          navigate('/accueil-voyageur', { replace: true });
        } else if (!isAdminAccount && ['lecteur', 'voyageur', 'relais'].includes(manualProfile)) {
          setRole(manualProfile);
          activeUser = { ...activeUser, role: manualProfile };
        } else if (['lecteur', 'voyageur', 'relais', 'admin', 'admin_secondaire'].includes(user.role)) {
          setRole(user.role);
        }
      }
      const promptSeenKey = activeUser?.email ? `bordero_role_prompt_seen_${activeUser.email}` : '';
      setCurrentUser(activeUser);
      if (!isAdminAccount && !activeUser.role_prompt_seen && !['relais', 'voyageur'].includes(activeUser.role) && localStorage.getItem(promptSeenKey) !== 'true') {
        setRolePromptOpen(true);
      }
    }).catch(() => {});
  }, []);

  // La collecte est réservée aux lecteurs : un autre rôle est renvoyé vers son accueil.
  useEffect(() => {
    const page = resolvePage(location.pathname);
    if (page?.id === 'progressionCollecte' && role !== 'lecteur') {
      const defaults = { voyageur: '/accueil-voyageur', relais: '/accueil-relais' };
      navigate(defaults[role] || '/catalogue', { replace: true });
    }
  }, [location.pathname, role, navigate]);

  const knownPanels = getPages().map(page => page.view);
  const requestedPanel = resolvePage(location.pathname)?.view || initialPanel;
  const activePanel = knownPanels.includes(requestedPanel) ? requestedPanel : 'catalogue';
  const navItems = getNavigation(role);
  const mobileNavItems = getMobileNavigation(role);
  const isRelaisValidated = TEST_MODE_OPEN_ALL_PROFILES || ['admin', 'admin_secondaire'].includes(currentUser?.role) || (currentUser?.role === 'relais' && currentUser?.relais_valide === true);
  const isRelaisPanel = (role === 'relais' || TEST_MODE_OPEN_ALL_PROFILES) && ['accueil-relais', 'stock', 'scanner', 'profils'].includes(activePanel);

  const markRolePromptSeen = () => {
    if (currentUser) {
      localStorage.setItem(`bordero_role_prompt_seen_${currentUser.email}`, 'true');
      base44.auth.updateMe({ role_prompt_seen: true }).then(updatedUser => {
        setCurrentUser(updatedUser || { ...currentUser, role_prompt_seen: true });
      }).catch(() => {});
    }
    setRolePromptOpen(false);
  };

  const switchRole = (newRole, profileData = {}) => {
    setRoleSwitcherOpen(false);
    setRolePromptOpen(false);
    setCommandeOpen(false);
    if (newRole === 'admin') {
      navigate('/admin');
      return;
    }
    setRole(newRole);
    if (currentUser) {
      localStorage.setItem(`bordero_role_prompt_seen_${currentUser.email}`, 'true');
      localStorage.setItem(`bordero_active_profile_${currentUser.email}`, newRole);
      const updates = newRole === 'relais'
        ? {
            role: newRole,
            role_prompt_seen: true,
            relais_valide: currentUser.relais_valide === true,
            relais_validation_status: currentUser.relais_valide === true ? 'valide' : (currentUser.relais_validation_status || 'aucune'),
            ...profileData,
          }
        : { role: newRole, role_prompt_seen: true, ...profileData };
      base44.auth.updateMe(updates).then(updatedUser => {
        setCurrentUser(updatedUser || { ...currentUser, ...updates });
      }).catch(() => {});
    }
    const defaults = { lecteur: '/catalogue', voyageur: '/accueil-voyageur', relais: '/accueil-relais' };
    navigate(defaults[newRole]);
  };

  const switchPanel = (panelId) => {
    setCommandeOpen(false);
    const page = getPages().find(p => p.view === panelId || p.id === panelId);
    if (page) navigate(page.path);
  };

  const openCommande = (book) => {
    setCommandeBook(book);
    setCommandeOpen(true);
  };

  const closeCommande = () => {
    setCommandeOpen(false);
    setCommandeBook(null);
  };

  return (
    <div style={{ background: 'var(--creme)', minHeight: '100vh', overflowX: 'hidden' }}>
      {/* Bandeau de confirmation paiement */}
      {paymentStatus === 'success' && (
        <div
          onClick={() => setPaymentStatus(null)}
          style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(26,16,8,0.55)', zIndex: 9999,
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
          }}
        >
          <div style={{
            background: 'var(--creme)', border: '2px solid var(--bordeaux)',
            padding: '32px 28px', maxWidth: 400, width: '100%',
            boxShadow: '6px 6px 0 rgba(128,0,32,0.3)',
            textAlign: 'center', position: 'relative',
            animation: 'fadeSlideIn 0.3s ease',
          }} onClick={e => e.stopPropagation()}>
            {/* Tampon */}
            <div style={{
              position: 'absolute', top: 16, right: 16,
              border: '2px solid #2d6a2d', color: '#2d6a2d',
              fontFamily: 'Special Elite, monospace', fontSize: 9,
              letterSpacing: 2, textTransform: 'uppercase', padding: '3px 8px',
              transform: 'rotate(-8deg)', opacity: 0.8,
            }}>{t('payment_confirmed_stamp')}</div>
            <div style={{ fontSize: 48, marginBottom: 12 }}>📚</div>
            <div className="font-playfair" style={{ fontSize: 22, fontWeight: 700, color: 'var(--bordeaux)', marginBottom: 8 }}>
              {t('payment_confirmed_title')}
            </div>
            <div className="font-fell" style={{ fontStyle: 'italic', fontSize: 14, color: 'rgba(26,16,8,0.65)', lineHeight: 1.7, marginBottom: 20 }}>
              {t('payment_confirmed_desc')}
            </div>
            {/* Étapes */}
            <div style={{ textAlign: 'left', borderTop: '1px dashed rgba(26,16,8,0.2)', paddingTop: 16, marginBottom: 20 }}>
              {[
                { icon: '✅', label: t('payment_step_paid'), done: true },
                { icon: '⏳', label: t('payment_step_search'), done: false },
                { icon: '✈️', label: t('payment_step_transport'), done: false },
                { icon: '📦', label: t('payment_step_pickup'), done: false },
              ].map((step, i) => (
                <div key={i} style={{
                  display: 'flex', gap: 10, alignItems: 'center', padding: '6px 0',
                  borderBottom: i < 3 ? '1px dashed rgba(26,16,8,0.1)' : 'none',
                }}>
                  <span style={{ fontSize: 16, width: 24, flexShrink: 0 }}>{step.icon}</span>
                  <span className="font-special" style={{
                    fontSize: 10, letterSpacing: 1, textTransform: 'uppercase',
                    color: step.done ? '#2d6a2d' : 'rgba(26,16,8,0.45)',
                  }}>{step.label}</span>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={() => { setPaymentStatus(null); navigate('/etagere'); }}
                style={{
                  flex: 1, background: 'var(--bordeaux)', color: 'var(--creme)',
                  border: 'none', padding: '10px 16px',
                  fontFamily: 'Special Elite, monospace', fontSize: 11,
                  letterSpacing: 2, textTransform: 'uppercase', cursor: 'pointer',
                  outline: '2px dashed var(--bordeaux)', outlineOffset: 3,
                }}
              >
                {t('payment_view_shelf')}
              </button>
              <button
                onClick={() => setPaymentStatus(null)}
                style={{
                  background: 'transparent', color: 'var(--bordeaux)',
                  border: '1.5px dashed var(--bordeaux)', padding: '10px 14px',
                  fontFamily: 'Special Elite, monospace', fontSize: 11,
                  letterSpacing: 1, textTransform: 'uppercase', cursor: 'pointer',
                }}
              >
                {t('close')}
              </button>
            </div>
          </div>
        </div>
      )}
      {paymentStatus === 'cancel' && (
        <div style={{
          background: 'rgba(139,105,20,0.1)', borderBottom: '2px solid #8B6914',
          padding: '10px 16px', textAlign: 'center',
          fontFamily: 'IM Fell English, serif', fontStyle: 'italic',
          fontSize: 13, color: '#8B6914', display: 'flex',
          alignItems: 'center', justifyContent: 'center', gap: 10,
        }}>
          <span>{t('payment_cancelled')}</span>
          <button onClick={() => setPaymentStatus(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#8B6914', fontSize: 18 }}>×</button>
        </div>
      )}
      <AppHeader
        role={role}
        roleSwitcherOpen={roleSwitcherOpen}
        onToggleRoleSwitcher={() => setRoleSwitcherOpen(o => !o)}
      />

      <RoleSwitcher
        open={roleSwitcherOpen}
        currentRole={currentUser?.role || role}
        onSwitch={switchRole}
      />

      <RoleOnboardingPrompt
        open={rolePromptOpen}
        currentRole={role}
        currentUser={currentUser}
        onSelect={switchRole}
        onClose={markRolePromptSeen}
      />

      {/* Layout responsive : sidebar sur tablette/desktop, bottom nav sur mobile */}
      <div className="md:flex md:max-w-5xl md:mx-auto lg:max-w-6xl" style={{ position: 'relative', zIndex: 1 }}>

        {/* Sidebar navigation — tablette & desktop uniquement */}
        <aside className="hidden md:flex md:flex-col md:shrink-0" style={{
          width: 220,
          borderRight: '1.5px solid rgba(26,16,8,0.12)',
          minHeight: 'calc(100vh - 70px)',
          padding: '28px 0',
          position: 'sticky',
          top: 70,
          alignSelf: 'flex-start',
          background: 'var(--creme)',
        }}>
          {/* Date */}
          <div className="font-fell" style={{ textAlign: 'center', padding: '0 16px 20px', fontStyle: 'italic', fontSize: 11, color: 'rgba(26,16,8,0.4)', letterSpacing: 2, borderBottom: '1px dashed rgba(26,16,8,0.15)' }}>
            {t('pub_sidebar_date')}<br />{t('pub_sidebar_route')}
          </div>

          {/* Nav items — filtrés selon le rôle actif */}
          <nav style={{ padding: '16px 0' }} aria-label={t('nav_aria')}>
            {navItems.map((item) => (
              <SidebarItem
                key={item.id}
                icon={item.icon}
                label={item.labelKey ? t(item.labelKey) : item.label}
                depth={item.depth}
                active={activePanel === item.view || (item.view === 'catalogue' && activePanel === 'recherche-resultats')}
                onClick={() => switchPanel(item.view)}
              />
            ))}
          </nav>

          {/* Footer sidebar */}
          <div style={{ marginTop: 'auto', padding: '16px', borderTop: '1px dashed rgba(26,16,8,0.15)' }}>
            <div className="font-special" style={{ fontSize: 9, letterSpacing: 2, color: 'rgba(26,16,8,0.3)', textAlign: 'center', textTransform: 'uppercase' }}>
              {t('pub_sidebar_version')}
            </div>
          </div>
        </aside>

        {/* Contenu principal */}
        <main
          className="w-full min-w-0 px-3 pt-4 pb-[calc(92px_+_env(safe-area-inset-bottom,0px))] sm:px-5 md:flex-1 md:min-w-0 md:px-6 md:pt-5 md:pb-10"
        >
          {/* Date mobile uniquement */}
          <div className="md:hidden font-fell" style={{ textAlign: 'center', padding: '8px 0 4px', fontStyle: 'italic', fontSize: 11, color: 'rgba(26,16,8,0.4)', letterSpacing: 2 }}>
            {t('pub_sidebar_date')} · {t('pub_sidebar_route')}
          </div>

          {/* Wrapper qui centre le contenu sur grands écrans */}
          <Suspense fallback={<WaitScreen label={t('loading_carnet')} />}>
            <div className={`w-full mx-auto overflow-visible ${activePanel === 'missions' ? 'max-w-[640px] md:max-w-none' : 'max-w-[640px]'}`}>
              {['catalogue', 'recherche-resultats'].includes(activePanel) && (
                <PanelCatalogue />
              )}
              {['etagere', 'wishlist', 'favoris'].includes(activePanel) && <PanelEtagere initialTab={activePanel === 'wishlist' ? 'wishlist' : activePanel === 'favoris' ? 'favoris' : 'bibliotheque'} />}
              {activePanel === 'accueil-voyageur' && <PanelAccueilVoyageur />}
              {activePanel === 'missions' && <PanelMissions />}
              {activePanel === 'scanner' && (
                role === 'lecteur' ? (
                  <PanelScannerLecteur />
                ) : role === 'voyageur' ? (
                  <PanelScannerVoyageur />
                ) : isRelaisValidated ? (
                  <PanelScanner />
                ) : (
                  <RelaisAccessNotice status={currentUser?.relais_validation_status} onBack={() => switchPanel('profil')} />
                )
              )}
              {isRelaisPanel && !isRelaisValidated && ['accueil-relais', 'stock', 'profils'].includes(activePanel) && (
                <RelaisAccessNotice status={currentUser?.relais_validation_status} onBack={() => switchPanel('profil')} />
              )}
              {activePanel === 'accueil-relais' && isRelaisValidated && <PanelAccueilRelais />}
              {activePanel === 'stock' && isRelaisValidated && <PanelStock />}
              {activePanel === 'profils' && isRelaisValidated && <PanelProfils />}
              {activePanel === 'profil' && <PanelProfil role={role} />}
              {activePanel === 'progression-collecte' && role === 'lecteur' && <PanelProgressionCollecte role={role} currentUser={currentUser} />}
              {activePanel === 'wallet' && (role === 'lecteur' ? <PanelWalletLecteur /> : role === 'voyageur' ? <PanelAccueilVoyageur /> : <PanelWalletAdmin />)}
              {activePanel === 'aide' && <PanelAide role={role} />}
            </div>
          </Suspense>
        </main>
      </div>

      {/* Footer — desktop/tablette uniquement */}
      <div className="hidden md:block">
        <AppFooter />
      </div>

      {/* Bottom nav — mobile uniquement */}
      <div className="md:hidden">
        <BottomNav
          activePanel={activePanel === 'recherche-resultats' ? 'catalogue' : activePanel}
          items={mobileNavItems}
          onSwitch={switchPanel}
        />
      </div>
    </div>
  );
}