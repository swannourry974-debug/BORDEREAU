import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import WaitScreen from '@/components/shared/WaitScreen';
import { clearAuthRedirectGuard, recordAuthRedirect } from '@/lib/authRedirectGuard';

const DefaultFallback = () => <WaitScreen label="Vérification du carnet…" />;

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

export default function ProtectedRoute({ fallback = <DefaultFallback />, unauthenticatedElement }) {
  const { isAuthenticated, isLoading, authError } = useAuth();
  const location = useLocation();

  if (isLoading) return fallback;

  if (authError?.type === 'user_not_registered') return <UserNotRegisteredError />;

  if (!isAuthenticated) {
    if (unauthenticatedElement) return unauthenticatedElement;
    const target = `${location.pathname}${location.search}${location.hash}`;
    const guard = recordAuthRedirect(target);
    if (guard.blocked) return <AuthLoopFallback target={location} />;
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}