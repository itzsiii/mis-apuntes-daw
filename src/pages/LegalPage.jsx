import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, FileText, ShieldCheck } from 'lucide-react';
import LanguageToggle from '../components/ui/LanguageToggle';
import ThemeToggle from '../components/ui/ThemeToggle';
import { useLanguage } from '../hooks/useLanguage';

const SECTION_COUNT = { privacy: 6, terms: 6 };
const LAST_UPDATED = '2026-12-04';

export default function LegalPage({ type = 'privacy' }) {
  const { t, formatDate } = useLanguage();
  const docType = type === 'terms' ? 'terms' : 'privacy';
  const sections = Array.from({ length: SECTION_COUNT[docType] }, (_, i) => i + 1);
  const Icon = docType === 'privacy' ? ShieldCheck : FileText;

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${t(`legal.${docType}.title`)} · ${t('app.name')}`;
    window.scrollTo(0, 0);
    return () => {
      document.title = previousTitle;
    };
  }, [t, docType]);

  const tabClass = (active) =>
    `rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
      active
        ? 'bg-neutral-900 text-white dark:bg-[#E4E4E7] dark:text-[#111318]'
        : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-[#1D212B]'
    }`;

  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-neutral-900 dark:bg-[#111318] dark:text-[#E4E4E7]">
      <header className="sticky top-0 z-40 border-b border-neutral-200/80 bg-white/80 backdrop-blur-md dark:border-[#262A35] dark:bg-[#111318]/80">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-lg px-1 py-1 text-sm font-semibold text-neutral-900 dark:text-[#E4E4E7]"
          >
            <ArrowLeft className="h-4 w-4 text-neutral-400" />
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-900 text-white dark:bg-[#E4E4E7] dark:text-[#111318]">
              <BookOpen className="h-3.5 w-3.5" />
            </span>
            <span className="hidden min-[400px]:inline">{t('app.name')}</span>
          </Link>
          <div className="flex items-center gap-2">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <nav aria-label={t('legal.navAria')} className="mb-8 flex flex-wrap gap-1">
          <Link to="/privacy" className={tabClass(docType === 'privacy')}>
            {t('legal.privacy.title')}
          </Link>
          <Link to="/terms" className={tabClass(docType === 'terms')}>
            {t('legal.terms.title')}
          </Link>
        </nav>

        <article className="space-y-8">
          <header className="space-y-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300">
              <Icon className="h-5 w-5" />
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-neutral-900 dark:text-zinc-100">
              {t(`legal.${docType}.title`)}
            </h1>
            <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
              {t(`legal.${docType}.intro`)}
            </p>
            <p className="text-xs text-neutral-400 dark:text-neutral-500">
              {t('legal.updated', { date: formatDate(LAST_UPDATED, 'long') })}
            </p>
          </header>

          {sections.map((n) => (
            <section key={n} className="space-y-2">
              <h2 className="text-lg font-semibold text-neutral-900 dark:text-[#E4E4E7]">
                {t(`legal.${docType}.s${n}Title`)}
              </h2>
              <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                {t(`legal.${docType}.s${n}Body`)}
              </p>
            </section>
          ))}

          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            {t('legal.betaNotice')}
          </p>
        </article>

        <div className="mt-10 border-t border-neutral-200/80 pt-6 dark:border-[#262A35]">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t('auth.backHome')}</span>
          </Link>
        </div>
      </main>
    </div>
  );
}
