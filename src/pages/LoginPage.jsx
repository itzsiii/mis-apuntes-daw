import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import AuthForm from '../components/auth/AuthForm';
import ThemeToggle from '../components/ui/ThemeToggle';
import LanguageToggle from '../components/ui/LanguageToggle';
import { useLanguage } from '../hooks/useLanguage';

export default function LoginPage() {
  const { t } = useLanguage();

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-x-hidden bg-[#fbfbfa] px-4 py-16 dark:bg-[#111318]">
      <Link
        to="/"
        className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>{t('auth.backHome')}</span>
      </Link>
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <LanguageToggle />
        <ThemeToggle />
      </div>
      <AuthForm />
      <p className="mt-6 text-center text-xs text-neutral-400 dark:text-neutral-500">
        {t('app.tagline')}
      </p>
    </div>
  );
}
