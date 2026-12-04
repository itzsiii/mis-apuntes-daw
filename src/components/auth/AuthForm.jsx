import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../hooks/useLanguage';

function mapAuthError(message, t) {
  if (!message) return t('common.unknownError');
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) return t('auth.errInvalidCredentials');
  if (lower.includes('user already registered')) return t('auth.errAlreadyRegistered');
  if (lower.includes('password should be at least')) return t('auth.errPasswordMin');
  if (lower.includes('email not confirmed')) return t('auth.errEmailNotConfirmed');
  if (lower.includes('unable to validate email')) return t('auth.errInvalidEmail');
  return message;
}

const inputClass =
  'w-full rounded-lg border border-neutral-200 bg-neutral-50 py-2 pr-3 pl-9 text-sm text-neutral-900 placeholder-neutral-400 transition-colors focus:border-neutral-400 focus:bg-white focus:outline-none dark:border-neutral-700 dark:bg-neutral-900/70 dark:text-neutral-100 dark:placeholder-neutral-500 dark:focus:border-neutral-500 dark:focus:bg-neutral-900';

export default function AuthForm() {
  const { signIn, signUp } = useAuth();
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  // Sincroniza la pestaña activa con `?mode=register` / `/login`
  const mode = searchParams.get('mode') === 'register' ? 'register' : 'login';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const isLogin = mode === 'login';

  const switchMode = (nextMode) => {
    setSearchParams(nextMode === 'register' ? { mode: 'register' } : {}, {
      replace: true,
    });
    setError('');
    setInfoMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError(t('auth.errEnterCredentials'));
      return;
    }
    if (!isLogin && password.length < 6) {
      setError(t('auth.errPasswordMin'));
      return;
    }

    setSubmitting(true);
    try {
      if (isLogin) {
        const { error: signInError } = await signIn(trimmedEmail, password);
        if (signInError) {
          setError(mapAuthError(signInError.message, t));
        }
      } else {
        const { data, error: signUpError } = await signUp(trimmedEmail, password);
        if (signUpError) {
          setError(mapAuthError(signUpError.message, t));
        } else if (data?.user && !data?.session) {
          setInfoMessage(t('auth.infoConfirmEmail'));
          setSearchParams({}, { replace: true });
          setPassword('');
        }
      }
    } catch {
      setError(t('auth.errNetwork'));
    } finally {
      setSubmitting(false);
    }
  };

  const tabClass = (active) =>
    `rounded-md py-1.5 font-medium transition-all ${
      active
        ? 'bg-white text-neutral-900 shadow-xs dark:bg-neutral-700 dark:text-neutral-100'
        : 'text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200'
    }`;

  return (
    <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-7 shadow-sm dark:border-[#272B36] dark:bg-[#181B22]">
      <div className="mb-6 text-center">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900">
          <BookOpen className="h-5 w-5" />
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
          {t('app.name')}
        </h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          {isLogin ? t('auth.subtitleLogin') : t('auth.subtitleRegister')}
        </p>
      </div>

      <div className="mb-5 grid grid-cols-2 rounded-lg bg-neutral-100 p-1 text-sm dark:bg-neutral-800/70">
        <button type="button" onClick={() => switchMode('login')} className={tabClass(isLogin)}>
          {t('auth.tabLogin')}
        </button>
        <button type="button" onClick={() => switchMode('register')} className={tabClass(!isLogin)}>
          {t('auth.tabRegister')}
        </button>
      </div>

      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {infoMessage && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{infoMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="auth-email"
            className="mb-1.5 block text-xs font-medium text-neutral-700 dark:text-neutral-300"
          >
            {t('auth.email')}
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('auth.emailPlaceholder')}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="auth-password"
            className="mb-1.5 block text-xs font-medium text-neutral-700 dark:text-neutral-300"
          >
            {t('auth.password')}
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              id="auth-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className={`${inputClass} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              title={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
              aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
              aria-pressed={showPassword}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-neutral-400 transition-colors hover:text-neutral-700 dark:hover:text-neutral-200"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {!isLogin && (
            <p className="mt-1 text-[11px] text-neutral-400 dark:text-neutral-500">
              {t('auth.passwordHint')}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {isLogin ? t('auth.submitLogin') : t('auth.submitRegister')}
        </button>
      </form>
    </div>
  );
}
