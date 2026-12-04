import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  ClipboardPaste,
  Download,
  FileText,
  FolderTree,
  Globe,
  Layers,
  Menu,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import LandingDemo from '../components/landing/LandingDemo';
import LanguageToggle from '../components/ui/LanguageToggle';
import ThemeToggle from '../components/ui/ThemeToggle';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';

const NAV_LINKS = [
  { id: 'demo', labelKey: 'landing.navDemo' },
  { id: 'funciones', labelKey: 'landing.navFeatures' },
  { id: 'faq', labelKey: 'landing.navFaq' },
];

const TOOLS = [
  { id: 'notes', icon: FileText, labelKey: 'landing.toolNotes', targetSection: 'funciones' },
  { id: 'flashcards', icon: Layers, labelKey: 'landing.toolFlashcards', demoTab: 'flashcards' },
  { id: 'exam', icon: ClipboardCheck, labelKey: 'landing.toolExam', demoTab: 'exam' },
  { id: 'viewer', icon: Globe, labelKey: 'landing.toolViewer', demoTab: 'viewer' },
];

const FEATURES = [
  { icon: FolderTree, n: 1 },
  { icon: Layers, n: 2 },
  { icon: ClipboardCheck, n: 3 },
  { icon: Globe, n: 4 },
  { icon: ClipboardPaste, n: 5 },
  { icon: ShieldCheck, n: 6 },
];

const FAQ_ITEMS = [1, 2, 3, 4];
const CURRENT_YEAR = new Date().getFullYear();

const primaryCta =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-neutral-800 dark:bg-[#E4E4E7] dark:text-[#111318] dark:hover:bg-white';

const secondaryCta =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50 dark:border-[#2E3442] dark:bg-[#181B22] dark:text-[#E4E4E7] dark:hover:bg-[#222733]';

function scrollToSection(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduceMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}

function BrandMark({ t }) {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2" aria-label={t('app.name')}>
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-900 text-white dark:bg-[#E4E4E7] dark:text-[#111318]">
        <BookOpen className="h-4 w-4" />
      </span>
      <span className="text-sm font-semibold tracking-tight text-neutral-900 dark:text-[#E4E4E7]">
        {t('app.name')}
      </span>
      <span className="rounded-md bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
        {t('landing.badgeBeta')}
      </span>
    </Link>
  );
}

function Navbar({ user, t }) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [menuOpen]);

  const handleAnchor = (e, id) => {
    e.preventDefault();
    setMenuOpen(false);
    scrollToSection(id);
  };

  const ctaLabel = user ? t('landing.navGoApp') : t('landing.navCta');
  const ctaTarget = user ? '/app' : '/login?mode=register';

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200/80 bg-white/80 backdrop-blur-md dark:border-[#262A35] dark:bg-[#111318]/80">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <BrandMark t={t} />

        <nav aria-label={t('landing.navAria')} className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map(({ id, labelKey }) => (
            <a
              key={id}
              href={`#${id}`}
              onClick={(e) => handleAnchor(e, id)}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-[#1D212B] dark:hover:text-[#E4E4E7]"
            >
              {t(labelKey)}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <LanguageToggle className="hidden sm:inline-flex" />
          <ThemeToggle className="hidden sm:inline-flex" />
          {!user && (
            <Link
              to="/login"
              className="hidden rounded-lg px-3 py-2 text-sm font-medium text-neutral-700 transition-colors hover:bg-neutral-100 md:inline-flex dark:text-neutral-300 dark:hover:bg-[#1D212B]"
            >
              {t('landing.navLogin')}
            </Link>
          )}
          <Link to={ctaTarget} className={`${primaryCta} hidden !py-2 sm:inline-flex`}>
            <span>{ctaLabel}</span>
            {user && <ArrowRight className="h-4 w-4" />}
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="landing-mobile-menu"
            aria-label={menuOpen ? t('landing.navMenuClose') : t('landing.navMenuOpen')}
            className="inline-flex items-center justify-center rounded-lg p-2 text-neutral-600 transition-colors hover:bg-neutral-100 lg:hidden dark:text-neutral-300 dark:hover:bg-[#1D212B]"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div
          id="landing-mobile-menu"
          className="border-t border-neutral-200/80 bg-white px-4 pt-3 pb-4 lg:hidden dark:border-[#262A35] dark:bg-[#111318]"
        >
          <nav aria-label={t('landing.navAria')} className="flex flex-col">
            {NAV_LINKS.map(({ id, labelKey }) => (
              <a
                key={id}
                href={`#${id}`}
                onClick={(e) => handleAnchor(e, id)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-[#1D212B]"
              >
                {t(labelKey)}
              </a>
            ))}
          </nav>

          <div className="mt-3 flex flex-col gap-2 border-t border-neutral-200/80 pt-3 dark:border-[#262A35]">
            {!user && (
              <Link to="/login" className={secondaryCta} onClick={() => setMenuOpen(false)}>
                {t('landing.navLogin')}
              </Link>
            )}
            <Link to={ctaTarget} className={primaryCta} onClick={() => setMenuOpen(false)}>
              <span>{ctaLabel}</span>
              {user && <ArrowRight className="h-4 w-4" />}
            </Link>
            <div className="flex items-center justify-between pt-1">
              <LanguageToggle />
              <ThemeToggle />
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

function Hero({ user, t }) {
  const trustItems = [
    { icon: ShieldCheck, key: 'landing.trust1' },
    { icon: RefreshCw, key: 'landing.trust2' },
    { icon: Download, key: 'landing.trust3' },
  ];

  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[28rem] bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.14),transparent_65%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.18),transparent_65%)]"
      />
      <div className="mx-auto max-w-4xl px-4 pt-14 pb-12 text-center sm:px-6 sm:pt-20 sm:pb-16">
        <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-neutral-200 bg-white/80 px-3 py-1 text-xs font-medium text-neutral-600 dark:border-[#2E3442] dark:bg-[#181B22]/80 dark:text-neutral-300">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-indigo-500 dark:text-indigo-400" />
          <span className="truncate">{t('landing.heroEyebrow')}</span>
        </span>

        <h1 className="mx-auto mt-5 max-w-3xl text-4xl leading-[1.1] font-bold tracking-tight text-neutral-900 sm:text-5xl dark:text-zinc-100">
          {t('landing.heroTitle')}
        </h1>

        <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-neutral-600 sm:text-lg dark:text-neutral-400">
          {t('landing.heroSubtitle')}
        </p>

        <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          {user ? (
            <Link to="/app" className={`${primaryCta} !px-6 !py-3`}>
              <span>{t('landing.heroGoApp')}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <Link to="/login?mode=register" className={`${primaryCta} !px-6 !py-3`}>
              <span>{t('landing.heroCta')}</span>
            </Link>
          )}
          <a
            href="#demo"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('demo');
            }}
            className={`${secondaryCta} !px-6 !py-3`}
          >
            <span>{t('landing.heroDemo')}</span>
          </a>
        </div>

        <ul className="mt-8 flex flex-col items-center justify-center gap-x-6 gap-y-2 text-xs text-neutral-500 sm:flex-row sm:flex-wrap dark:text-neutral-400">
          {trustItems.map(({ icon: Icon, key }) => (
            <li key={key} className="inline-flex items-center gap-1.5">
              <Icon className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{t(key)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function SectionHeading({ title, subtitle }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <h2 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl dark:text-zinc-100">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-3 text-sm leading-relaxed text-neutral-600 sm:text-base dark:text-neutral-400">
          {subtitle}
        </p>
      )}
    </div>
  );
}

function FaqAccordion({ t }) {
  const [openIndex, setOpenIndex] = useState(null);

  return (
    <ul className="divide-y divide-neutral-200 overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:divide-[#272B36] dark:border-[#272B36] dark:bg-[#181B22]">
      {FAQ_ITEMS.map((n) => {
        const isOpen = openIndex === n;
        return (
          <li key={n}>
            <h3>
              <button
                type="button"
                id={`faq-trigger-${n}`}
                aria-expanded={isOpen}
                aria-controls={`faq-panel-${n}`}
                onClick={() => setOpenIndex(isOpen ? null : n)}
                className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left text-sm font-semibold text-neutral-900 transition-colors hover:bg-neutral-50 sm:px-5 dark:text-[#E4E4E7] dark:hover:bg-[#1D212B]"
              >
                <span>{t(`landing.faq${n}Q`)}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-neutral-400 transition-transform duration-200 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </h3>
            {isOpen && (
              <div
                id={`faq-panel-${n}`}
                role="region"
                aria-labelledby={`faq-trigger-${n}`}
                className="px-4 pb-4 text-sm leading-relaxed text-neutral-600 sm:px-5 dark:text-neutral-400"
              >
                {t(`landing.faq${n}A`)}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function LandingPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [demoTab, setDemoTab] = useState('viewer');

  useEffect(() => {
    const previousTitle = document.title;
    document.title = t('landing.metaTitle');
    return () => {
      document.title = previousTitle;
    };
  }, [t]);

  const handleToolPillClick = (tool) => {
    if (tool.demoTab) {
      setDemoTab(tool.demoTab);
      scrollToSection('demo');
    } else if (tool.targetSection) {
      scrollToSection(tool.targetSection);
    }
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-neutral-900 dark:bg-[#111318] dark:text-[#E4E4E7]">
      <Navbar user={user} t={t} />

      <main>
        <Hero user={user} t={t} />

        {/* Demo interactiva */}
        <section id="demo" className="scroll-mt-20 px-4 py-12 sm:px-6 sm:py-16">
          <div className="mx-auto max-w-5xl space-y-8">
            <SectionHeading title={t('landing.demoTitle')} subtitle={t('landing.demoSubtitle')} />
            <LandingDemo activeTab={demoTab} onTabChange={setDemoTab} />
          </div>
        </section>

        {/* 4 herramientas en 1 + 6 funciones */}
        <section
          id="funciones"
          className="scroll-mt-20 border-y border-neutral-200/80 bg-[#fbfbfa] px-4 py-12 sm:px-6 sm:py-16 dark:border-[#262A35] dark:bg-[#14171E]"
        >
          <div className="mx-auto max-w-6xl space-y-10">
            <div className="space-y-5">
              <SectionHeading
                title={t('landing.toolsTitle')}
                subtitle={t('landing.toolsSubtitle')}
              />
              <div className="flex flex-wrap items-center justify-center gap-2">
                {TOOLS.map((tool) => {
                  const { id, icon: Icon, labelKey, demoTab: targetTab } = tool;
                  const isActiveDemoTool = Boolean(targetTab && demoTab === targetTab);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleToolPillClick(tool)}
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-200 ${
                        isActiveDemoTool
                          ? 'border-indigo-300/90 bg-indigo-50/60 text-indigo-800 dark:border-indigo-500/40 dark:bg-indigo-500/10 dark:text-indigo-200'
                          : 'border-neutral-200 bg-white text-neutral-700 dark:border-[#2E3442] dark:bg-[#181B22] dark:text-[#E4E4E7]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
                      <span>{t(labelKey)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, n }) => (
                <li
                  key={n}
                  className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-5 transition-colors hover:border-neutral-300 dark:border-[#272B36] dark:bg-[#181B22] dark:hover:border-[#363C4D]"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#E4E4E7]">
                    {t(`landing.feat${n}Title`)}
                  </h3>
                  <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                    {t(`landing.feat${n}Desc`)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Preguntas frecuentes */}
        <section id="faq" className="scroll-mt-20 px-4 py-12 sm:px-6 sm:py-16">
          <div className="mx-auto max-w-3xl space-y-8">
            <SectionHeading title={t('landing.faqTitle')} />
            <FaqAccordion t={t} />
          </div>
        </section>

        {/* CTA final */}
        <section className="px-4 pb-14 sm:px-6 sm:pb-20">
          <div className="mx-auto max-w-4xl rounded-3xl border border-neutral-200 bg-[#fbfbfa] px-6 py-10 text-center sm:px-10 sm:py-12 dark:border-[#272B36] dark:bg-[#181B22]">
            <h2 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl dark:text-zinc-100">
              {t('landing.ctaTitle')}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-neutral-600 sm:text-base dark:text-neutral-400">
              {t('landing.ctaSubtitle')}
            </p>
            <div className="mt-7 flex justify-center">
              {user ? (
                <Link to="/app" className={`${primaryCta} !px-6 !py-3`}>
                  <span>{t('landing.heroGoApp')}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <Link to="/login?mode=register" className={`${primaryCta} !px-6 !py-3`}>
                  <span>{t('landing.ctaBtn')}</span>
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-neutral-200/80 px-4 py-8 sm:px-6 dark:border-[#262A35]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-xs text-neutral-500 sm:flex-row dark:text-neutral-400">
          <div className="flex flex-col items-center gap-1 sm:items-start">
            <span className="font-medium text-neutral-700 dark:text-neutral-300">
              {t('landing.footerRights', { year: CURRENT_YEAR, name: t('app.name') })}
            </span>
            <span>{t('landing.footerBetaNote')}</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
            <Link
              to="/privacy"
              className="transition-colors hover:text-neutral-900 dark:hover:text-neutral-100"
            >
              {t('landing.footerPrivacy')}
            </Link>
            <Link
              to="/terms"
              className="transition-colors hover:text-neutral-900 dark:hover:text-neutral-100"
            >
              {t('landing.footerTerms')}
            </Link>
            <LanguageToggle />
          </div>
        </div>
      </footer>
    </div>
  );
}
