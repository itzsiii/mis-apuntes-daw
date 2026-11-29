import AuthForm from '../components/auth/AuthForm';
import ThemeToggle from '../components/ui/ThemeToggle';
import LanguageToggle from '../components/ui/LanguageToggle';
import { useLanguage } from '../hooks/useLanguage';

export default function LoginPage() {
  const { t } = useLanguage();

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#fbfbfa] px-4 py-12 dark:bg-[#191919]">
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
