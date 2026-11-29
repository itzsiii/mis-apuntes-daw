import { useLanguage } from '../../hooks/useLanguage';

export default function LanguageToggle({ className = '' }) {
  const { lang, setLang, t } = useLanguage();

  const base =
    'rounded-md px-2 py-1 text-[11px] font-semibold tracking-wide transition-colors';
  const active = 'bg-white text-neutral-900 shadow-xs dark:bg-neutral-700 dark:text-neutral-100';
  const inactive =
    'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200';

  return (
    <div
      role="group"
      aria-label={t('language.label')}
      className={`inline-flex items-center rounded-lg bg-neutral-100 p-0.5 dark:bg-neutral-800/80 ${className}`}
    >
      <button
        type="button"
        onClick={() => setLang('es')}
        aria-pressed={lang === 'es'}
        className={`${base} ${lang === 'es' ? active : inactive}`}
      >
        {t('language.es')}
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={`${base} ${lang === 'en' ? active : inactive}`}
      >
        {t('language.en')}
      </button>
    </div>
  );
}
