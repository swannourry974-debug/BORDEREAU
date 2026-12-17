import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { useLang } from '@/lib/LangContext';

const inputClass =
  'w-full border border-encre/20 bg-creme px-4 py-3 font-body text-base text-encre outline-none focus:border-bordeaux';

export default function Login() {
  const { t } = useLang();
  const [params] = useSearchParams();
  const fromUrl = params.get('from_url') || '/';
  const resetToken = params.get('reset');
  const { user, checkUserAuth } = useAuth();

  const [mode, setMode] = useState(resetToken ? 'reset' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user && !resetToken) window.location.replace(fromUrl);
  }, [user, fromUrl, resetToken]);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');

    // Le formulaire n'utilise plus la validation native du navigateur : elle
    // bloquait l'envoi sans message quand l'e-mail contenait un espace ou que
    // le mot de passe était court.
    const cleanEmail = email.trim();
    if (mode !== 'reset' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(t('pub_login_err_email'));
      return;
    }
    if (mode !== 'forgot' && !password) {
      setError(t('pub_login_err_password'));
      return;
    }
    if ((mode === 'signup' || mode === 'reset') && password.length < 8) {
      setError(t('pub_login_err_password_length'));
      return;
    }
    if (mode === 'signup' && !fullName.trim()) {
      setError(t('pub_login_err_name'));
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        await base44.auth.login(cleanEmail, password);
        await checkUserAuth();
        window.location.replace(fromUrl);
        return;
      }
      if (mode === 'signup') {
        await base44.auth.signup({ email: cleanEmail, password, full_name: fullName.trim() });
        await checkUserAuth();
        window.location.replace(fromUrl);
        return;
      }
      if (mode === 'forgot') {
        await base44.auth.forgotPassword(cleanEmail);
        setMessage(t('pub_login_msg_forgot'));
        return;
      }
      if (mode === 'reset') {
        await base44.auth.resetPassword(resetToken, password);
        await checkUserAuth();
        window.location.replace('/');
      }
    } catch (submitError) {
      setError(submitError?.message || t('pub_login_err_generic'));
    } finally {
      setLoading(false);
    }
  };

  const title =
    mode === 'signup'
      ? t('pub_login_title_signup')
      : mode === 'forgot'
        ? t('pub_login_title_forgot')
        : mode === 'reset'
          ? t('pub_login_title_reset')
          : t('pub_login_title_login');

  return (
    <main className="bordero-shell flex min-h-screen items-center justify-center px-5 py-12 text-encre">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <p className="bordero-heading-section">Bordero</p>
          <h1 className="mt-3 font-heading text-4xl text-bordeaux">{title}</h1>
          <p className="mt-3 font-body text-lg text-encre/70">
            {t('pub_login_subtitle')}
          </p>
        </div>

        <form onSubmit={submit} noValidate className="bordero-card-premium space-y-4 p-7 sm:p-8">
          {mode === 'signup' && (
            <label className="block">
              <span className="mb-1 block font-body text-sm text-encre/70">{t('pub_login_full_name')}</span>
              <input
                className={inputClass}
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                autoComplete="name"
                required
              />
            </label>
          )}

          {mode !== 'reset' && (
            <label className="block">
              <span className="mb-1 block font-body text-sm text-encre/70">{t('pub_login_email')}</span>
              <input
                type="email"
                className={inputClass}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                required
              />
            </label>
          )}

          {mode !== 'forgot' && (
            <label className="block">
              <span className="mb-1 block font-body text-sm text-encre/70">
                {mode === 'reset' ? t('pub_login_new_password') : t('pub_login_password')}
              </span>
              <input
                type="password"
                className={inputClass}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              />
              {(mode === 'signup' || mode === 'reset') && (
                <span className="mt-1 block font-body text-xs text-encre/50">
                  {t('pub_login_password_hint')}
                </span>
              )}
            </label>
          )}

          {error && (
            <p role="alert" className="font-body text-sm text-bordeaux">
              {error}
            </p>
          )}
          {message && <p className="font-body text-sm text-encre/70">{message}</p>}

          <button type="submit" disabled={loading} className="bordero-action-primary w-full px-6 py-3 text-xs">
            {loading ? t('pub_login_wait') : title}
          </button>

          <div className="flex flex-col gap-2 pt-2 text-center font-body text-sm text-encre/60">
            {mode === 'login' && (
              <>
                <button type="button" onClick={() => setMode('forgot')} className="underline">
                  {t('pub_login_forgot_link')}
                </button>
                <button type="button" onClick={() => setMode('signup')} className="underline">
                  {t('pub_login_signup_link')}
                </button>
              </>
            )}
            {mode !== 'login' && (
              <button type="button" onClick={() => setMode('login')} className="underline">
                {t('pub_login_back_login')}
              </button>
            )}
            <a href="/" className="underline">
              {t('pub_login_back_home')}
            </a>
          </div>
        </form>
      </div>
    </main>
  );
}
