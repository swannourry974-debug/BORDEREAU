import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, useLocation, useNavigate, Navigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import LoadingScreen from '@/components/shared/LoadingScreen';
import WaitScreen from '@/components/shared/WaitScreen';
import { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CartProvider } from '@/lib/CartContext';
import { LangProvider } from '@/lib/LangContext';
import { clearAuthRedirectGuard, recordAuthRedirect } from '@/lib/authRedirectGuard';
// Add page imports here
import Bordero from './pages/Bordero.jsx';
import LandingLecteur from './pages/LandingLecteur';
import LandingVoyageur from './pages/LandingVoyageur';
import LandingRelais from './pages/LandingRelais';
import LandingPresentation from './pages/LandingPresentation';
import PanelProfil from './pages/PanelProfil';
import AdminDashboard from './pages/AdminDashboard';
import Login from './pages/Login';
import OAuthConsent from './pages/OAuthConsent';

const RouteSpinner = () => <WaitScreen label="On ouvre le carnet…" />;

const AuthLoopFallback = ({ target }) => {
  const navigate = useNavigate();
  const reconnect = () => {
    clearAuthRedirectGuard();
    navigate('/login', { replace: true, state: { from: target } });
  };

  return (
    <main className="bordero-shell min-h-screen px-5 py-10 text-encre sm:px-8">
      <div className="mx-auto max-w-xl bordero-card-premium p-7 sm:p-10 text-center">
        <p className="bordero-heading-section">Connexion interrompue</p>
        <h1 className="mt-4 font-heading text-4xl text-bordeaux sm:text-5xl">On a stoppé une boucle de connexion.</h1>
        <p className="mt-4 font-body text-xl leading-8 text-encre/70">
          Votre session n'a pas pu être confirmée après plusieurs redirections. Reconnectez-vous une seule fois pour reprendre le parcours demandé.
        </p>
        <button type="button" onClick={reconnect} className="bordero-action-primary mt-8 px-6 py-3 text-xs">
          Se reconnecter
        </button>
      </div>
    </main>
  );
};

const RequireAuth = ({ children }) => {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  // Une seule décision de redirection par montage : évite les doubles comptages
  // et les boucles quand le composant est rendu plusieurs fois.
  const decision = useRef(null);

  if (isLoading) return <RouteSpinner />;
  if (!user) {
    const target = `${location.pathname}${location.search}${location.hash}`;
    if (!decision.current) decision.current = recordAuthRedirect(target);
    if (decision.current.blocked) return <AuthLoopFallback target={location} />;
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return children;
};

const AuthenticatedApp = () => {
  const { user, isLoading, authError } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const publicRoutes = ['/', '/login', '/Login', '/oauth/consent', '/recherche', '/catalogue', '/panier', '/landing-lecteur', '/LandingLecteur', '/lecteur', '/Lecteur', '/landing-voyageur', '/LandingVoyageur', '/voyageur', '/Voyageur', '/landing-relais', '/LandingRelais', '/LandingRelais/', '/relais', '/Relais'];
  const isPublicRoute = publicRoutes.includes(location.pathname) || location.pathname.startsWith('/livre/');
  const activeProfileChoice = user?.email ? localStorage.getItem(`bordero_active_profile_${user.email}`) : null;
  const shouldRespectManualProfile = ['lecteur', 'voyageur'].includes(activeProfileChoice);
  const shouldOpenRelayStock = !shouldRespectManualProfile && user?.role === 'relais' && user?.relais_valide === true && location.pathname === '/';

  useEffect(() => {
    if (!isLoading && shouldOpenRelayStock) {
      navigate('/stock', { replace: true });
    }
  }, [isLoading, shouldOpenRelayStock, navigate]);

  // Les routes publiques ne dépendent jamais de la fiche profil ni de la session.
  if (isLoading && !isPublicRoute) {
    return <RouteSpinner />;
  }

  if (!isLoading && shouldOpenRelayStock) return null;

  // Handle registered-access errors only after auth loading has finished.
  if (authError?.type === 'user_not_registered' && !isPublicRoute) {
    return <UserNotRegisteredError />;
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
          <Route path="/" element={user ? <Bordero /> : <LandingPresentation />} />
          {/* Routes publiques : recherche, catalogue et panier consultables sans compte. */}
          <Route path="/catalogue" element={<Bordero initialPanel="catalogue" />} />
          <Route path="/recherche" element={<Bordero initialPanel="catalogue" />} />
          <Route path="/livre/:id" element={<Bordero initialPanel="catalogue" />} />
          {/* Espaces privés : un visiteur non connecté voit l'écran de connexion. */}
          <Route path="/etagere" element={<RequireAuth><Bordero initialPanel="etagere" /></RequireAuth>} />
          <Route path="/bibliotheque" element={<RequireAuth><Bordero initialPanel="etagere" /></RequireAuth>} />
          <Route path="/wishlist" element={<RequireAuth><Bordero initialPanel="wishlist" /></RequireAuth>} />
          <Route path="/favoris" element={<RequireAuth><Bordero initialPanel="favoris" /></RequireAuth>} />
          <Route path="/progression-collecte" element={<RequireAuth><Bordero initialPanel="progression-collecte" /></RequireAuth>} />
          <Route path="/panier" element={<Bordero initialPanel="catalogue" />} />
          <Route path="/missions" element={<RequireAuth><Bordero initialPanel="missions" /></RequireAuth>} />
          <Route path="/accueil-voyageur" element={<RequireAuth><Bordero initialPanel="accueil-voyageur" /></RequireAuth>} />
          <Route path="/stock" element={<RequireAuth><Bordero initialPanel="stock" /></RequireAuth>} />
          <Route path="/Stock" element={<RequireAuth><Bordero initialPanel="stock" /></RequireAuth>} />
          <Route path="/scanner" element={<RequireAuth><Bordero initialPanel="scanner" /></RequireAuth>} />
          <Route path="/profils" element={<RequireAuth><Bordero initialPanel="profils" /></RequireAuth>} />
          <Route path="/profil" element={<RequireAuth><Bordero initialPanel="profil" /></RequireAuth>} />
          <Route path="/mes-commandes" element={<RequireAuth><Bordero initialPanel="etagere" /></RequireAuth>} />
          <Route path="/mes-favoris" element={<RequireAuth><Bordero initialPanel="favoris" /></RequireAuth>} />
          <Route path="/mes-adresses" element={<RequireAuth><Bordero initialPanel="profil" /></RequireAuth>} />
          <Route path="/point-relais" element={<RequireAuth><Bordero initialPanel="catalogue" /></RequireAuth>} />
          <Route path="/choix-point-relais" element={<RequireAuth><Bordero initialPanel="catalogue" /></RequireAuth>} />
          <Route path="/paiement" element={<RequireAuth><Bordero initialPanel="catalogue" /></RequireAuth>} />
          <Route path="/wallet" element={<RequireAuth><Bordero initialPanel="wallet" /></RequireAuth>} />
          <Route path="/aide" element={<RequireAuth><Bordero initialPanel="aide" /></RequireAuth>} />
          {/* Add your page Route elements here */}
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
          <Route path="/panel-profil" element={<RequireAuth><PanelProfil /></RequireAuth>} />
          <Route path="/PanelProfil" element={<RequireAuth><PanelProfil /></RequireAuth>} />
          <Route path="/PanelProfil/" element={<RequireAuth><PanelProfil /></RequireAuth>} />
          <Route path="/panelprofil" element={<RequireAuth><PanelProfil /></RequireAuth>} />
          <Route path="/admin" element={<RequireAuth><AdminDashboard /></RequireAuth>} />
          <Route path="/Admin" element={<RequireAuth><AdminDashboard /></RequireAuth>} />
          <Route path="/login" element={<Login />} />
          {/* Consentement MCP : hors de toute garde d'authentification. */}
          <Route path="/oauth/consent" element={<OAuthConsent />} />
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
          <LangProvider>
          {!loadingDone && <LoadingScreen mode="loading" onComplete={() => setLoadingDone(true)} />}
          {loadingDone && isIdle && <LoadingScreen mode="idle" onWake={handleWake} />}
          <Router>
            <AuthenticatedApp />
          </Router>
          <Toaster />
          </LangProvider>
        </CartProvider>
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App