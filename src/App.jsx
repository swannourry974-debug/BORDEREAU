import { Toaster } from "@/components/ui/toaster"
import { Toaster as SonnerToaster } from "sonner"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { base44 } from '@/api/base44Client';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import LoadingScreen from '@/components/shared/LoadingScreen';
import WaitScreen from '@/components/shared/WaitScreen';
import { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CartProvider } from '@/lib/CartContext';
import { CatalogueSelectionProvider } from '@/lib/CatalogueSelectionContext';
import { LangProvider, useLang } from '@/lib/LangContext';
// Add page imports here
import Bordero from './pages/Bordero.jsx';
import LandingLecteur from './pages/LandingLecteur';
import LandingVoyageur from './pages/LandingVoyageur';
import LandingRelais from './pages/LandingRelais';
import LandingPresentation from './pages/LandingPresentation';
import LandingBeta from './pages/LandingBeta';
import AdminDashboard from './pages/AdminDashboard';
import Login from './pages/Login';
import { getPages } from '@/config/arborescence';

// Chaque rubrique de l'arborescence devient une route et une vue distinctes.
const privatePages = getPages();

const RouteSpinner = () => {
  const { t } = useLang();
  return <WaitScreen label={t('loading_carnet')} />;
};

// Écran affiché aux visiteurs non connectés sur un espace privé.
// Avant, l'application entière s'affichait sans compte (données bloquées côté serveur, mais parcours faux).
const LoginGate = () => {
  const { t } = useLang();
  const location = useLocation();
  const currentPath = `${location.pathname}${location.search}`;

  const goToLogin = () => base44.auth.redirectToLogin(currentPath);
  const goToHome = () => {
    window.location.href = "/";
  };

  return (
    <main className="bordero-shell min-h-screen px-5 py-10 text-encre sm:px-8">
      <div className="mx-auto max-w-xl bordero-card-premium p-7 sm:p-10 text-center">
        <p className="bordero-heading-section">{t('auth_reserved')}</p>
        <h1 className="mt-4 font-heading text-4xl text-bordeaux sm:text-5xl">{t('auth_login_title')}</h1>
        <p className="mt-4 font-body text-xl leading-8 text-encre/70">
          {t('auth_login_desc')}
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button type="button" onClick={goToLogin} className="bordero-action-primary px-6 py-3 text-xs">
            {t('auth_login_btn')}
          </button>
          <button type="button" onClick={goToHome} className="bordero-action-secondary px-6 py-3 text-xs">
            {t('auth_home_btn')}
          </button>
        </div>
      </div>
    </main>
  );
};

const RequireAuth = ({ children }) => {
  const { user, isLoadingAuth, isLoadingPublicSettings } = useAuth();

  if (isLoadingPublicSettings || isLoadingAuth) return <RouteSpinner />;
  if (!user) return <LoginGate />;
  return children;
};

const AuthenticatedApp = () => {
  const { user, isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  // La page bêta s'affiche en premier. Le X la ferme et ouvre le site classique.
  const [betaDismissed, setBetaDismissed] = useState(() => {
    try {
      return localStorage.getItem('bordero_beta_dismissed') === '1';
    } catch {
      return false;
    }
  });
  const dismissBeta = () => {
    try {
      localStorage.setItem('bordero_beta_dismissed', '1');
    } catch {
      /* stockage indisponible : on ferme seulement pour la session */
    }
    setBetaDismissed(true);
  };
  const publicRoutes = ['/', '/login', '/Login', '/landing-lecteur', '/LandingLecteur', '/lecteur', '/Lecteur', '/landing-voyageur', '/LandingVoyageur', '/voyageur', '/Voyageur', '/landing-relais', '/LandingRelais', '/LandingRelais/', '/relais', '/Relais', '/beta', '/Beta', '/beta-testeurs'];
  const isPublicRoute = publicRoutes.includes(location.pathname);
  const activeProfileChoice = user?.email ? localStorage.getItem(`bordero_active_profile_${user.email}`) : null;
  const shouldRespectManualProfile = ['lecteur', 'voyageur'].includes(activeProfileChoice);
  const shouldOpenRelayHome = !shouldRespectManualProfile && user?.role === 'relais' && user?.relais_valide === true && (location.pathname === '/' || location.pathname === '/catalogue' || isPublicRoute);
  // Un compte admin ou agent bordeur ouvre directement la console admin.
  const isAdminAccount = user?.role === 'admin' || user?.role === 'admin_secondaire';
  const shouldOpenAdmin = isAdminAccount && location.pathname === '/';

  useEffect(() => {
    if (!isLoadingPublicSettings && !isLoadingAuth && shouldOpenRelayHome) {
      navigate('/accueil-relais', { replace: true });
    }
  }, [isLoadingPublicSettings, isLoadingAuth, shouldOpenRelayHome, navigate]);

  useEffect(() => {
    if (!isLoadingPublicSettings && !isLoadingAuth && shouldOpenAdmin) {
      navigate('/admin', { replace: true });
    }
  }, [isLoadingPublicSettings, isLoadingAuth, shouldOpenAdmin, navigate]);

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return <RouteSpinner />;
  }

  if (shouldOpenRelayHome || shouldOpenAdmin) return null;

  // Handle authentication errors
  if (authError && !isPublicRoute) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      return <LandingPresentation />;
    }
  }

  // Render the main app
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
      >
        <Routes location={location}>
          <Route path="/" element={user ? <Bordero /> : betaDismissed ? <LandingPresentation /> : <LandingBeta onClose={dismissBeta} />} />
          {/* Espaces privés : un visiteur non connecté voit l'écran de connexion. */}
          {privatePages.flatMap((page) =>
            [page.path, ...(page.aliases || [])].map((path) => (
              <Route
                key={path}
                path={path}
                element={
                  <RequireAuth>
                    {page.view === 'admin' ? <AdminDashboard /> : <Bordero initialPanel={page.view} />}
                  </RequireAuth>
                }
              />
            ))
          )}
          <Route path="/landing-lecteur" element={<LandingLecteur />} />
          <Route path="/LandingLecteur" element={<LandingLecteur />} />
          <Route path="/lecteur" element={<LandingLecteur />} />
          <Route path="/Lecteur" element={<LandingLecteur />} />
          <Route path="/landing-voyageur" element={<LandingVoyageur />} />
          <Route path="/LandingVoyageur" element={<LandingVoyageur />} />
          <Route path="/voyageur" element={<LandingVoyageur />} />
          <Route path="/Voyageur" element={<LandingVoyageur />} />
          <Route path="/landing-relais" element={<LandingRelais />} />
          <Route path="/LandingRelais" element={<LandingRelais />} />
          <Route path="/LandingRelais/" element={<LandingRelais />} />
          <Route path="/relais" element={<LandingRelais />} />
          <Route path="/Relais" element={<LandingRelais />} />
          <Route path="/beta" element={<LandingBeta />} />
          <Route path="/Beta" element={<LandingBeta />} />
          <Route path="/beta-testeurs" element={<LandingBeta />} />
          <Route path="/login" element={<Login />} />
          <Route path="*" element={<PageNotFound />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
};


const IDLE_TIMEOUT = 720000; // 12 minutes — suffisant pour lire et commander sans être déconnecté

function App() {
  const [loadingDone, setLoadingDone] = useState(false);
  const [isIdle, setIsIdle] = useState(false);

  useEffect(() => {
    if (!loadingDone) return;

    let timer = setTimeout(() => setIsIdle(true), IDLE_TIMEOUT);

    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setIsIdle(true), IDLE_TIMEOUT);
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach(e => window.addEventListener(e, reset));

    return () => {
      clearTimeout(timer);
      events.forEach(e => window.removeEventListener(e, reset));
    };
  }, [loadingDone]);

  const handleWake = () => setIsIdle(false);

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <CartProvider>
          <CatalogueSelectionProvider>
          <LangProvider>
          {!loadingDone && <LoadingScreen mode="loading" onComplete={() => setLoadingDone(true)} />}
          {loadingDone && isIdle && <LoadingScreen mode="idle" onWake={handleWake} />}
          <Router>
            <AuthenticatedApp />
          </Router>
          <Toaster />
          <SonnerToaster position="top-center" richColors />
          </LangProvider>
          </CatalogueSelectionProvider>
        </CartProvider>
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App