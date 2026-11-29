import { isValidElement, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeHighlight from 'rehype-highlight';
import {
  ClipboardCheck,
  Code2,
  Eye,
  EyeOff,
  Layers,
  ListChecks,
  Play,
  Plus,
} from 'lucide-react';
import csharp from 'highlight.js/lib/languages/csharp';
import sql from 'highlight.js/lib/languages/sql';
import bash from 'highlight.js/lib/languages/bash';
import xml from 'highlight.js/lib/languages/xml';
import javascript from 'highlight.js/lib/languages/javascript';
import css from 'highlight.js/lib/languages/css';
import json from 'highlight.js/lib/languages/json';
import python from 'highlight.js/lib/languages/python';
import 'katex/dist/katex.min.css';
import CodeBlock from './CodeBlock';
import { useLanguage } from '../../hooks/useLanguage';
import {
  hasExamAnswers,
  stripExamAnswers,
  stripExamSections,
} from '../../utils/parseExam';
import {
  parseFlashcardsFromContent,
  stripFlashcardBlocks,
} from '../../utils/parseFlashcards';
import { getExamQuestionsForNote } from '../../utils/generateAutoExam';
import { toDateInputValue } from '../../utils/dates';
import { getCardStat, isCardDue, isCardUpToDate } from '../../utils/srs';

function csvLanguage() {
  return {
    name: 'csv',
    contains: [
      { className: 'string', begin: /"/, end: /"/ },
      { className: 'number', begin: /\b\d+(?:[.,]\d+)?\b/ },
      { className: 'symbol', begin: /[,;]/ },
    ],
  };
}

const highlightLanguages = {
  csharp,
  sql,
  bash,
  xml,
  csv: csvLanguage,
  javascript,
  css,
  json,
  python,
};

const highlightAliases = {
  csharp: ['cs'],
  bash: ['sh', 'shell', 'zsh'],
  xml: ['html', 'svg'],
  javascript: ['js'],
  python: ['py'],
};

export default function MarkdownPreview({
  content,
  onStudyCsvBlock,
  allowHideAnswers = true,
  interactiveGames = false,
  strictFolderMode = false,
  flashcardStats = null,
  examStats = null,
  noteUpdatedAt = null,
  onOpenFlashcards,
  onOpenExam,
  onQuickAddCard,
  onQuickAddQuestion,
  onManageCards,
}) {
  const { t, lang } = useLanguage();
  const [hideAnswers, setHideAnswers] = useState(false);
  const [showRaw, setShowRaw] = useState(false);

  const detectedCards = useMemo(
    () => (interactiveGames ? parseFlashcardsFromContent(content || '') : []),
    [interactiveGames, content]
  );

  const examInfo = useMemo(
    () =>
      interactiveGames
        ? getExamQuestionsForNote({ content: content || '' }, lang, {
            strict: strictFolderMode,
          })
        : { questions: [], isAuto: false },
    [interactiveGames, content, lang, strictFolderMode]
  );
  const detectedQuestions = examInfo.questions;

  const hasDetectedGames = detectedCards.length > 0 || detectedQuestions.length > 0;
  const usingCleanCardsView = interactiveGames && hasDetectedGames && !showRaw;

  const answersPresent = useMemo(
    () => !usingCleanCardsView && allowHideAnswers && hasExamAnswers(content),
    [usingCleanCardsView, allowHideAnswers, content]
  );

  const renderedContent = useMemo(() => {
    if (!content) return '';
    if (usingCleanCardsView) {
      let cleaned = content;
      if (detectedCards.length > 0) cleaned = stripFlashcardBlocks(cleaned);
      if (detectedQuestions.length > 0) cleaned = stripExamSections(cleaned);
      return cleaned;
    }
    if (answersPresent && hideAnswers) {
      return stripExamAnswers(content);
    }
    return content;
  }, [
    content,
    usingCleanCardsView,
    detectedCards.length,
    detectedQuestions.length,
    answersPresent,
    hideAnswers,
  ]);

  const { upToDateCount, dueCount } = useMemo(() => {
    if (!detectedCards.length) return { upToDateCount: 0, dueCount: 0 };
    const today = toDateInputValue();
    const refDate = noteUpdatedAt ? String(noteUpdatedAt).slice(0, 10) : today;
    let up = 0;
    let due = 0;
    for (const c of detectedCards) {
      const stat = getCardStat(flashcardStats, c, refDate, today);
      if (isCardUpToDate(stat, today)) {
        up += 1;
      } else if (isCardDue(stat, today)) {
        due += 1;
      }
    }
    return { upToDateCount: up, dueCount: due };
  }, [detectedCards, flashcardStats, noteUpdatedAt]);

  const flashcardProgressPercent =
    detectedCards.length > 0
      ? Math.round((upToDateCount / detectedCards.length) * 100)
      : 0;

  const markdownComponents = useMemo(
    () => ({
      pre({ children }) {
        if (isValidElement(children)) {
          return children;
        }
        return <pre>{children}</pre>;
      },
      code: (codeProps) => <CodeBlock {...codeProps} onStudyCsv={onStudyCsvBlock} />,
      table({ node: _node, children, ...props }) {
        return (
          <div className="notion-table-wrap">
            <table {...props}>{children}</table>
          </div>
        );
      },
      a({ node: _node, href, children, ...props }) {
        return (
          <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
            {children}
          </a>
        );
      },
    }),
    [onStudyCsvBlock]
  );

  if (!content || !content.trim()) {
    return (
      <div className="mx-auto max-w-3xl leading-relaxed">
        <p className="text-sm italic text-neutral-400 dark:text-neutral-500">
          {t('preview.empty')}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl leading-relaxed text-neutral-800 dark:text-[#E4E4E7]">
      {/* Barra superior discreta para ocultar respuestas o alternar texto original */}
      {(answersPresent || (interactiveGames && hasDetectedGames)) && (
        <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
          {answersPresent && (
            <button
              type="button"
              onClick={() => setHideAnswers((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                hideAnswers
                  ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-300'
                  : 'border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50 dark:border-[#2E3442] dark:bg-[#181B22] dark:text-[#E4E4E7] dark:hover:bg-[#222733]'
              }`}
            >
              {hideAnswers ? (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  <span>{t('preview.showAnswers')}</span>
                </>
              ) : (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  <span>{t('preview.hideAnswers')}</span>
                </>
              )}
            </button>
          )}

          {interactiveGames && hasDetectedGames && (
            <button
              type="button"
              onClick={() => setShowRaw((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-[11px] font-medium text-neutral-500 transition-colors hover:bg-neutral-50 hover:text-neutral-800 dark:border-[#2E3442] dark:bg-[#181B22] dark:text-neutral-400 dark:hover:bg-[#222733] dark:hover:text-[#E4E4E7]"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>{showRaw ? t('preview.hideRaw') : t('preview.showRaw')}</span>
            </button>
          )}
        </div>
      )}

      {/* Contenido principal limpio */}
      {renderedContent.trim() && (
        <div className="notion-markdown leading-relaxed">
          <ReactMarkdown
            remarkPlugins={[remarkGfm, remarkMath]}
            rehypePlugins={[
              rehypeKatex,
              [
                rehypeHighlight,
                {
                  languages: highlightLanguages,
                  aliases: highlightAliases,
                  detect: false,
                },
              ],
            ]}
            components={markdownComponents}
          >
            {renderedContent}
          </ReactMarkdown>
        </div>
      )}

      {answersPresent && hideAnswers && (
        <div className="mt-6 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 px-4 py-3 text-center text-xs text-neutral-500 dark:border-[#2E3442] dark:bg-[#181B22] dark:text-neutral-400">
          {t('preview.answersHidden')}
        </div>
      )}

      {/* Tarjetas visuales interactivas reemplazando el CSV y Examen crudos */}
      {usingCleanCardsView && (
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {detectedCards.length > 0 && onOpenFlashcards && (
            <div className="flex flex-col justify-between rounded-2xl border border-emerald-200/90 bg-emerald-50/45 p-5 shadow-xs dark:border-emerald-900/60 dark:bg-[#15201D]">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-[#E4E4E7]">
                  <Layers className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{t('preview.flashcardsTitle', { count: detectedCards.length })}</span>
                </h3>
                <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                  {t('preview.flashcardsProgress', {
                    done: upToDateCount,
                    total: detectedCards.length,
                  })}
                  {dueCount > 0
                    ? t('preview.flashcardsPendingToday', { due: dueCount })
                    : ''}
                </p>

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-emerald-200/70 dark:bg-emerald-950">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-300 dark:bg-emerald-400"
                    style={{ width: `${flashcardProgressPercent}%` }}
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onOpenFlashcards}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{t('preview.flashcardsAction')}</span>
                </button>
                {onQuickAddCard && (
                  <button
                    type="button"
                    onClick={onQuickAddCard}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#111318] dark:text-emerald-300 dark:hover:bg-emerald-950/60"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t('preview.addCardBtn')}</span>
                  </button>
                )}
                {onManageCards && (
                  <button
                    type="button"
                    onClick={onManageCards}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#111318] dark:text-emerald-300 dark:hover:bg-emerald-950/60"
                  >
                    <ListChecks className="h-3.5 w-3.5" />
                    <span>{t('preview.manageCardsBtn')}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {detectedQuestions.length > 0 && onOpenExam && (
            <div className="flex flex-col justify-between rounded-2xl border border-blue-200/90 bg-blue-50/45 p-5 shadow-xs dark:border-blue-900/60 dark:bg-[#151C28]">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-[#E4E4E7]">
                  <ClipboardCheck className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                  <span>{t('preview.examTitle', { count: detectedQuestions.length })}</span>
                </h3>
                <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                  {examStats?.total > 0
                    ? t('preview.examBest', {
                        best: examStats.bestScore,
                        total: examStats.total,
                      })
                    : examInfo.isAuto
                      ? t('preview.examAutoHint')
                      : t('preview.examHint')}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onOpenExam}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{t('preview.examAction')}</span>
                </button>
                {onQuickAddQuestion && (
                  <button
                    type="button"
                    onClick={onQuickAddQuestion}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-blue-300 bg-white px-3 py-2 text-xs font-medium text-blue-800 transition-colors hover:bg-blue-50 dark:border-blue-800 dark:bg-[#111318] dark:text-blue-300 dark:hover:bg-blue-950/60"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t('preview.addQuestionBtn')}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Botones rápidos para crear la primera tarjeta o pregunta aunque no haya ninguna todavía */}
      {interactiveGames &&
        !showRaw &&
        (detectedCards.length === 0 || detectedQuestions.length === 0) &&
        (onQuickAddCard || onQuickAddQuestion) && (
          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-4 dark:border-[#272B36]">
            {detectedCards.length === 0 && onQuickAddCard && (
              <button
                type="button"
                onClick={onQuickAddCard}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-[#2E3442] dark:bg-[#181B22] dark:text-[#E4E4E7] dark:hover:bg-[#222733]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t('preview.addCardBtn')}</span>
              </button>
            )}
            {detectedQuestions.length === 0 && onQuickAddQuestion && (
              <button
                type="button"
                onClick={onQuickAddQuestion}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-[#2E3442] dark:bg-[#181B22] dark:text-[#E4E4E7] dark:hover:bg-[#222733]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t('preview.addQuestionBtn')}</span>
              </button>
            )}
          </div>
        )}
    </div>
  );
}
