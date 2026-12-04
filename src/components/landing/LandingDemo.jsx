import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ClipboardCheck,
  Code2,
  Layers,
  RotateCcw,
  X,
} from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';

const TABS = [
  { id: 'viewer', icon: Code2, labelKey: 'demo.tabViewer' },
  { id: 'flashcards', icon: Layers, labelKey: 'demo.tabFlashcards' },
  { id: 'exam', icon: ClipboardCheck, labelKey: 'demo.tabExam' },
];

const LEITNER_DAYS = { 1: 1, 2: 3, 3: 7, 4: 21 };
const INITIAL_BOXES = [1, 2, 3];
const CORRECT_OPTION = 'B';

function buildSampleCode(t) {
  return `<style>
  .card {
    max-width: 260px;
    margin: 0 auto;
    padding: 20px;
    border-radius: 16px;
    background: #4f46e5; /* ${t('demo.sampleColorHint')} */
    color: #ffffff;
    font-family: system-ui, sans-serif;
    box-shadow: 0 10px 25px rgba(79, 70, 229, 0.35);
  }
  .card h2 { margin: 0 0 6px; font-size: 20px; }
  .card p { margin: 0 0 14px; font-size: 14px; opacity: 0.9; }
  .card button {
    border: 0;
    padding: 8px 14px;
    border-radius: 10px;
    background: #ffffff;
    color: #4f46e5;
    font-weight: 600;
    cursor: pointer;
  }
</style>

<div class="card">
  <h2>${t('demo.sampleTitle')}</h2>
  <p>${t('demo.sampleText')}</p>
  <button onclick="alert('${t('demo.sampleAlert')}')">${t('demo.sampleButton')}</button>
</div>
`;
}

function buildSrcDoc(code) {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  html, body { margin: 0; }
  body { padding: 20px; background: #ffffff; color: #111827; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; }
</style>
</head>
<body>
${code}
</body>
</html>`;
}

const panelClass =
  'rounded-xl border border-neutral-200/90 bg-neutral-50/70 dark:border-[#272B36] dark:bg-[#14171E]';

const primaryBtn =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-neutral-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#E4E4E7] dark:text-[#111318] dark:hover:bg-white';

const secondaryBtn =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#2E3442] dark:bg-[#181B22] dark:text-[#E4E4E7] dark:hover:bg-[#222733]';

/* ------------------------------ Pestaña 1 ------------------------------ */
function ViewerDemo({ t }) {
  const sampleCode = useMemo(() => buildSampleCode(t), [t]);
  const [customCode, setCustomCode] = useState(null);
  const code = customCode ?? sampleCode;
  const [debouncedCode, setDebouncedCode] = useState(code);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedCode(code), 300);
    return () => clearTimeout(timer);
  }, [code]);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="landing-demo-code"
            className="text-xs font-semibold text-neutral-700 dark:text-neutral-300"
          >
            {t('demo.viewerEditorLabel')}
          </label>
          <button
            type="button"
            onClick={() => setCustomCode(null)}
            disabled={customCode === null}
            className={secondaryBtn}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t('demo.viewerRestore')}</span>
          </button>
        </div>
        <textarea
          id="landing-demo-code"
          name="landingDemoCode"
          value={code}
          onChange={(e) => setCustomCode(e.target.value)}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          className="h-64 w-full resize-none rounded-xl border border-neutral-200 bg-white p-3 font-mono text-[12px] leading-relaxed text-neutral-800 focus:border-neutral-400 focus:outline-none sm:h-80 dark:border-[#272B36] dark:bg-[#111318] dark:text-[#E4E4E7] dark:focus:border-slate-500"
        />
        <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
          {t('demo.viewerHint')}
        </p>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
          {t('demo.viewerResultLabel')}
        </span>
        <div className="h-64 rounded-xl bg-neutral-100 p-3 sm:h-80 dark:bg-[#111318]">
          <div className="h-full overflow-hidden rounded-lg border border-neutral-200/90 bg-white shadow-sm dark:border-zinc-700/60">
            <iframe
              title="Web Preview"
              srcDoc={buildSrcDoc(debouncedCode)}
              sandbox="allow-scripts allow-modals allow-forms"
              className="h-full w-full border-0 bg-white"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Pestaña 2 ------------------------------ */
function FlashcardsDemo({ t }) {
  const cards = [1, 2, 3].map((n) => ({
    front: t(`demo.fc${n}Front`),
    back: t(`demo.fc${n}Back`),
  }));

  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [boxes, setBoxes] = useState(INITIAL_BOXES);
  const [result, setResult] = useState(null); // { from, to, days, outcome }
  const [done, setDone] = useState(false);

  const currentBox = boxes[index];

  const handleRate = (outcome) => {
    if (result) return;
    const from = boxes[index];
    const to = outcome === 'know' ? Math.min(4, from + 1) : 1;
    setBoxes((prev) => prev.map((b, i) => (i === index ? to : b)));
    setResult({ from, to, days: LEITNER_DAYS[to], outcome });
  };

  const handleNext = () => {
    if (index >= cards.length - 1) {
      setDone(true);
      return;
    }
    setIndex((prev) => prev + 1);
    setFlipped(false);
    setResult(null);
  };

  const handleReset = () => {
    setIndex(0);
    setFlipped(false);
    setBoxes(INITIAL_BOXES);
    setResult(null);
    setDone(false);
  };

  if (done) {
    return (
      <div className={`flex flex-col items-center gap-4 px-4 py-10 text-center ${panelClass}`}>
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
          <Check className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-semibold text-neutral-900 dark:text-[#E4E4E7]">
            {t('demo.fcDoneTitle')}
          </p>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
            {t('demo.fcDoneDesc')}
          </p>
        </div>
        <button type="button" onClick={handleReset} className={secondaryBtn}>
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{t('demo.fcRestart')}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
      <div className="space-y-4">
        <div className="flex items-center justify-between text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
          <span>{t('demo.fcCounter', { current: index + 1, total: cards.length })}</span>
          <span>{t('demo.fcFlipHint')}</span>
        </div>

        <button
          type="button"
          onClick={() => setFlipped((prev) => !prev)}
          aria-pressed={flipped}
          aria-label={flipped ? t('demo.fcFlipBackAria') : t('demo.fcFlipAria')}
          className="flip-scene block h-44 w-full cursor-pointer rounded-2xl text-left focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:outline-none sm:h-52"
        >
          <div className={`flip-inner ${flipped ? 'is-flipped' : ''}`}>
            <div
              aria-hidden={flipped}
              className="flip-face rounded-2xl border border-neutral-200 bg-white px-6 text-center shadow-xs dark:border-[#272B36] dark:bg-[#181B22]"
            >
              <span className="mb-2 text-[10px] font-semibold tracking-wider text-neutral-400 uppercase dark:text-neutral-500">
                {t('demo.fcFront')}
              </span>
              <span className="text-lg font-semibold text-neutral-900 dark:text-[#E4E4E7]">
                {cards[index].front}
              </span>
            </div>
            <div
              aria-hidden={!flipped}
              className="flip-face flip-face-back rounded-2xl border border-emerald-200 bg-emerald-50 px-6 text-center shadow-xs dark:border-emerald-900/60 dark:bg-[#15201D]"
            >
              <span className="mb-2 text-[10px] font-semibold tracking-wider text-emerald-700 uppercase dark:text-emerald-400">
                {t('demo.fcBack')}
              </span>
              <span className="text-sm leading-relaxed font-medium text-neutral-800 dark:text-[#E4E4E7]">
                {cards[index].back}
              </span>
            </div>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!flipped || Boolean(result)}
            onClick={() => handleRate('review')}
            className={secondaryBtn}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t('demo.fcReview')}</span>
          </button>
          <button
            type="button"
            disabled={!flipped || Boolean(result)}
            onClick={() => handleRate('know')}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-emerald-500"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{t('demo.fcKnow')}</span>
          </button>
          {!flipped && !result && (
            <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
              {t('demo.fcFlipFirst')}
            </span>
          )}
        </div>

        <div aria-live="polite" className="min-h-[3.25rem]">
          {result && (
            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                result.outcome === 'know'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-[#15201D] dark:text-emerald-200'
                  : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200'
              }`}
            >
              <span className="font-medium">
                {t('demo.fcResult', {
                  from: result.from,
                  to: result.to,
                  count: result.days,
                })}
              </span>
              <button type="button" onClick={handleNext} className={primaryBtn}>
                {index >= cards.length - 1 ? t('demo.fcFinish') : t('demo.fcNext')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Escalera de cajas Leitner */}
      <div className={`space-y-2 p-4 ${panelClass}`}>
        <p className="text-xs font-semibold text-neutral-800 dark:text-[#E4E4E7]">
          {t('demo.fcLadderTitle')}
        </p>
        <ol className="space-y-1.5">
          {[1, 2, 3, 4].map((box) => {
            const active = box === currentBox;
            return (
              <li
                key={box}
                className={`flex items-center justify-between rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                  active
                    ? 'border-emerald-300 bg-emerald-50 font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-[#15201D] dark:text-emerald-200'
                    : 'border-neutral-200 bg-white text-neutral-500 dark:border-[#272B36] dark:bg-[#181B22] dark:text-neutral-400'
                }`}
              >
                <span>{t('demo.fcBox', { n: box })}</span>
                <span>{t('demo.fcDays', { n: LEITNER_DAYS[box] })}</span>
              </li>
            );
          })}
        </ol>
        <p className="pt-1 text-[11px] leading-relaxed text-neutral-500 dark:text-neutral-400">
          {t('demo.fcLadderHint')}
        </p>
      </div>
    </div>
  );
}

/* ------------------------------ Pestaña 3 ------------------------------ */
function ExamDemo({ t }) {
  const [selected, setSelected] = useState(null);
  const [doubtMarked, setDoubtMarked] = useState(false);

  const options = [
    { key: 'A', text: t('demo.examOptA') },
    { key: 'B', text: t('demo.examOptB') },
    { key: 'C', text: t('demo.examOptC') },
    { key: 'D', text: t('demo.examOptD') },
  ];

  const answered = selected !== null;
  const isCorrect = selected === CORRECT_OPTION;

  const handleRetry = () => {
    setSelected(null);
    setDoubtMarked(false);
  };

  const optionClass = (key) => {
    const base =
      'flex w-full items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors disabled:cursor-default';
    if (!answered) {
      return `${base} border-neutral-200 bg-white text-neutral-800 hover:border-neutral-400 hover:bg-neutral-50 dark:border-[#272B36] dark:bg-[#181B22] dark:text-[#E4E4E7] dark:hover:border-[#3A4154] dark:hover:bg-[#1D212B]`;
    }
    if (key === CORRECT_OPTION) {
      return `${base} border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-[#15201D] dark:text-emerald-200`;
    }
    if (key === selected) {
      return `${base} border-red-300 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200`;
    }
    return `${base} border-neutral-200 bg-white text-neutral-400 opacity-70 dark:border-[#272B36] dark:bg-[#181B22] dark:text-neutral-500`;
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="space-y-1">
        <p className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
          {t('exam.questionOf', { current: 1, total: 1 })}
        </p>
        <h3 className="text-base font-semibold text-neutral-900 dark:text-[#E4E4E7]">
          {t('demo.examQuestion')}
        </h3>
      </div>

      <div className="space-y-2" role="group" aria-label={t('demo.examQuestion')}>
        {options.map((opt) => (
          <button
            key={opt.key}
            type="button"
            disabled={answered}
            onClick={() => setSelected(opt.key)}
            aria-label={t('exam.optionAria', { key: opt.key })}
            className={optionClass(opt.key)}
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-current/30 text-xs font-semibold">
              {opt.key}
            </span>
            <span className="min-w-0 flex-1 pt-0.5">{opt.text}</span>
            {answered && opt.key === CORRECT_OPTION && (
              <Check className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            {answered && opt.key === selected && opt.key !== CORRECT_OPTION && (
              <X className="mt-0.5 h-4 w-4 shrink-0" />
            )}
          </button>
        ))}
      </div>

      {!answered && (
        <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
          {t('demo.examHint')}
        </p>
      )}

      <div aria-live="polite">
        {answered && (
          <div
            className={`space-y-3 rounded-xl border px-4 py-3 text-xs ${
              isCorrect
                ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-[#15201D]'
                : 'border-red-200 bg-red-50/70 dark:border-red-900/50 dark:bg-red-950/20'
            }`}
          >
            <p
              className={`flex items-center gap-1.5 text-sm font-semibold ${
                isCorrect
                  ? 'text-emerald-800 dark:text-emerald-300'
                  : 'text-red-800 dark:text-red-300'
              }`}
            >
              {isCorrect ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
              <span>
                {isCorrect
                  ? t('exam.correct')
                  : t('exam.incorrect', { key: CORRECT_OPTION })}
              </span>
            </p>

            <div className="space-y-0.5">
              <p className="font-semibold text-neutral-800 dark:text-[#E4E4E7]">
                {t('exam.explanation')}
              </p>
              <p className="leading-relaxed text-neutral-600 dark:text-neutral-300">
                {t('demo.examExplanation')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isCorrect && (
                <button
                  type="button"
                  disabled={doubtMarked}
                  onClick={() => setDoubtMarked(true)}
                  className={secondaryBtn}
                >
                  {doubtMarked ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Layers className="h-3.5 w-3.5" />
                  )}
                  <span>{doubtMarked ? t('exam.doubtMarked') : t('exam.doubtBtn')}</span>
                </button>
              )}
              <button type="button" onClick={handleRetry} className={primaryBtn}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t('demo.examRetry')}</span>
              </button>
            </div>

            {doubtMarked && (
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {t('demo.examDoubtNote')}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function LandingDemo({ activeTab: controlledTab, onTabChange } = {}) {
  const { t } = useLanguage();
  const [internalTab, setInternalTab] = useState('viewer');
  const activeTab = controlledTab ?? internalTab;

  const handleSelectTab = (tabId) => {
    if (onTabChange) {
      onTabChange(tabId);
    } else {
      setInternalTab(tabId);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm dark:border-[#272B36] dark:bg-[#181B22]">
      <div
        role="tablist"
        aria-label={t('demo.tablistAria')}
        className="flex gap-1 overflow-x-auto border-b border-neutral-200 bg-neutral-50/80 p-2 dark:border-[#272B36] dark:bg-[#14171E]"
      >
        {TABS.map(({ id, icon: Icon, labelKey }) => {
          const selected = activeTab === id;
          return (
            <button
              key={id}
              id={`demo-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`demo-panel-${id}`}
              onClick={() => handleSelectTab(id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                selected
                  ? 'bg-white text-neutral-900 shadow-xs dark:bg-[#242936] dark:text-[#E4E4E7]'
                  : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-[#E4E4E7]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t(labelKey)}</span>
            </button>
          );
        })}
      </div>

      <div
        id={`demo-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`demo-tab-${activeTab}`}
        className="min-h-[420px] p-4 sm:p-6"
      >
        {activeTab === 'viewer' && <ViewerDemo t={t} />}
        {activeTab === 'flashcards' && <FlashcardsDemo t={t} />}
        {activeTab === 'exam' && <ExamDemo t={t} />}
      </div>
    </div>
  );
}
