import {
  CalendarCheck2,
  Check,
  CheckCircle2,
  ClipboardPaste,
  FilePlus,
  Folder,
  FolderPlus,
  Layers,
  Play,
  RotateCcw,
  Target,
} from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import { toDateInputValue } from '../../utils/dates';
import {
  computeDailyGoalProgress,
  DAILY_GOAL_OPTIONS,
  DEFAULT_DAILY_GOAL,
  getWeeklyConsistency,
} from '../../utils/srs';

function SubjectSummaryCard({
  item,
  onOpenFirstFolderNote,
  onStudyFolder,
  t,
}) {
  const { folder, childrenCount, noteCount, totalCards, dueCount } = item;
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200/90 bg-white px-4 py-3 transition-colors hover:border-neutral-300 dark:border-[#272B36] dark:bg-[#181B22] dark:hover:border-[#363C4D]">
      <button
        type="button"
        onClick={() => onOpenFirstFolderNote?.(folder.id)}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-base dark:bg-[#111318]">
          {folder.icon || (
            <Folder className="h-4 w-4 text-neutral-500 dark:text-neutral-400" />
          )}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-neutral-900 dark:text-[#E4E4E7]">
            {folder.name}
          </p>
          <p className="truncate text-[11px] text-neutral-500 dark:text-neutral-400">
            {childrenCount > 0
              ? `${t('today.unitsCount', { count: childrenCount })} · `
              : ''}
            {t('today.notesCount', { count: noteCount })} ·{' '}
            {t('today.cardsCount', { count: totalCards })}
          </p>
        </div>
      </button>

      <div className="flex shrink-0 items-center gap-2">
        {dueCount > 0 ? (
          <button
            type="button"
            onClick={() => onStudyFolder?.(item)}
            className="inline-flex items-center gap-1 rounded-full border border-amber-200/80 bg-amber-100/80 px-2.5 py-1 text-[11px] font-semibold text-amber-800 transition-colors hover:bg-amber-200/80 dark:border-amber-700/40 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
          >
            <span>{t('today.subjectDue', { count: dueCount })}</span>
          </button>
        ) : totalCards > 0 ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/70 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:border-emerald-800/50 dark:bg-emerald-950/40 dark:text-emerald-300">
            <Check className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{t('today.subjectUpToDateCount', { count: totalCards })}</span>
          </span>
        ) : (
          <span className="inline-flex items-center rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-medium text-neutral-500 dark:bg-[#111318] dark:text-neutral-400">
            {t('today.subjectNoCards')}
          </span>
        )}
      </div>
    </div>
  );
}

export default function TodayReviewView({
  summary,
  studyDays = [],
  hasFolders,
  dailyGoal = DEFAULT_DAILY_GOAL,
  onChangeDailyGoal,
  onStartTodayReview,
  onReviewAllCards,
  onStudyFolder,
  onOpenFirstFolderNote,
  onScanNotes,
  onCreateNote,
  onCreateFolder,
}) {
  const { t, lang, formatDate } = useLanguage();
  const todayStr = toDateInputValue();
  const formattedToday = formatDate(todayStr, 'long');
  const weekly = getWeeklyConsistency(studyDays, lang);
  const goalProgress = computeDailyGoalProgress(
    summary.reviewedTodayCount,
    summary.dueCount,
    dailyGoal
  );

  const nextUpcomingFormatted = summary.nextUpcomingReview
    ? formatDate(summary.nextUpcomingReview, 'long')
    : null;

  const courseGroups = summary.courseGroups || [];
  const standaloneSubjects = summary.standaloneSubjects || [];
  const hasAnySubjects =
    courseGroups.length > 0 || standaloneSubjects.length > 0;

  return (
    <div className="h-full overflow-y-auto bg-white dark:bg-[#111318]">
      <div className="mx-auto max-w-3xl space-y-6 px-4 pt-7 pb-24 sm:px-8 sm:pt-10 lg:pb-10">
        {/* Cabecera */}
        <header className="space-y-1">
          <p className="text-xs font-medium tracking-wide text-neutral-400 uppercase dark:text-neutral-500">
            {formattedToday}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl dark:text-zinc-100">
            {t('today.title')}
          </h1>
          <p className="text-sm leading-relaxed text-neutral-500 dark:text-neutral-400">
            {t('today.subtitle')}
          </p>
        </header>

        {/* Tarjeta principal de Meta Diaria */}
        {summary.dueCount > 0 ? (
          <section className="rounded-2xl border border-emerald-200/90 bg-emerald-50/50 p-6 shadow-xs dark:border-emerald-900/60 dark:bg-[#15201D]">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 rounded-full bg-emerald-100/90 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                    <Target className="h-3.5 w-3.5" />
                    <span>
                      {t('today.dailyGoalProgress', {
                        reviewed: goalProgress.reviewedToday,
                        goal: goalProgress.goal,
                      })}
                      {!goalProgress.goalReached && goalProgress.remainingMinutes > 0
                        ? ` · ${t('today.dailyGoalRemainingMins', {
                            mins: goalProgress.remainingMinutes,
                          })}`
                        : ` · ${t('today.dailyGoalDone')}`}
                    </span>
                  </div>

                  {onChangeDailyGoal && (
                    <div className="inline-flex items-center gap-1 rounded-lg border border-emerald-200/70 bg-white/80 p-0.5 text-[11px] dark:border-emerald-900/60 dark:bg-[#111318]">
                      <span className="px-1.5 text-[10px] font-medium text-neutral-500 dark:text-neutral-400">
                        {t('today.dailyGoalLabel')}
                      </span>
                      {DAILY_GOAL_OPTIONS.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => onChangeDailyGoal(opt)}
                          aria-pressed={goalProgress.goal === opt}
                          className={`rounded-md px-2 py-0.5 font-semibold transition-colors ${
                            goalProgress.goal === opt
                              ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-[#111318]'
                              : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-[#E4E4E7]'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-200/70 dark:bg-emerald-950">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-300 dark:bg-emerald-400"
                    style={{ width: `${goalProgress.progressPercent}%` }}
                  />
                </div>

                <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">
                  <span className="font-medium text-neutral-700 dark:text-neutral-200">
                    {t('today.totalQueueCaption', { count: summary.dueCount })}
                  </span>
                  {summary.folderSummaries.some((item) => item.dueCount > 0) && (
                    <>
                      {' · '}
                      {summary.folderSummaries
                        .filter((item) => item.dueCount > 0)
                        .map((item) => item.folder.name)
                        .join(' · ')}
                    </>
                  )}
                </p>
              </div>

              <button
                type="button"
                onClick={onStartTodayReview}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                <Play className="h-4 w-4" />
                <span>
                  {goalProgress.goalReached
                    ? t('today.startExtraRoundBtn', {
                        count: goalProgress.sessionTargetCount,
                      })
                    : t('today.startGoalBtn', {
                        count: goalProgress.sessionTargetCount,
                      })}
                </span>
              </button>
            </div>
          </section>
        ) : summary.totalCards > 0 ? (
          <section className="rounded-2xl border border-neutral-200 bg-[#fbfbfa] p-6 shadow-xs dark:border-[#272B36] dark:bg-[#181B22]">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-neutral-900 dark:text-[#E4E4E7]">
                    {t('today.allDoneTitle')}
                  </h2>
                  <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                    {t('today.allDoneDesc')}
                  </p>
                  {nextUpcomingFormatted && (
                    <p className="mt-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      {t('today.nextReviewDate', { date: nextUpcomingFormatted })}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={onReviewAllCards}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7] dark:hover:bg-[#222733]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t('today.reviewAllAnyway')}</span>
              </button>
            </div>
          </section>
        ) : (
          <section className="rounded-2xl border border-neutral-200 bg-[#fbfbfa] p-6 shadow-xs dark:border-[#272B36] dark:bg-[#181B22]">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-neutral-200/70 text-neutral-700 dark:bg-[#242936] dark:text-[#E4E4E7]">
                <Layers className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-semibold text-neutral-900 dark:text-[#E4E4E7]">
                  {t('today.noCardsTitle')}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                  {t('today.noCardsDesc')}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {hasFolders && onScanNotes && (
                    <button
                      type="button"
                      onClick={onScanNotes}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-neutral-800 dark:bg-[#E4E4E7] dark:text-[#111318] dark:hover:bg-white"
                    >
                      <ClipboardPaste className="h-3.5 w-3.5" />
                      <span>{t('today.scanAction')}</span>
                    </button>
                  )}
                  {hasFolders && onCreateNote && (
                    <button
                      type="button"
                      onClick={onCreateNote}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7] dark:hover:bg-[#222733]"
                    >
                      <FilePlus className="h-3.5 w-3.5" />
                      <span>{t('today.newNoteAction')}</span>
                    </button>
                  )}
                  {!hasFolders && onCreateFolder && (
                    <button
                      type="button"
                      onClick={onCreateFolder}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-neutral-800 dark:bg-[#E4E4E7] dark:text-[#111318] dark:hover:bg-white"
                    >
                      <FolderPlus className="h-3.5 w-3.5" />
                      <span>{t('today.newFolderAction')}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Constancia semanal sin culpa (7 círculos L-D) */}
        <section className="rounded-2xl border border-neutral-200/90 bg-white p-5 dark:border-[#272B36] dark:bg-[#181B22]">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <CalendarCheck2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-xs font-semibold tracking-wide text-neutral-800 uppercase dark:text-[#E4E4E7]">
                  {t('today.consistencyTitle')}
                </h2>
              </div>
              <p className="text-sm font-medium text-neutral-900 dark:text-[#E4E4E7]">
                {t('today.consistencyDays', { count: weekly.activeCount })}
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {t('today.consistencyCalm')}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {weekly.days.map((day) => (
                <div
                  key={day.dateStr}
                  title={day.dateStr}
                  className="flex flex-col items-center gap-1"
                >
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                      day.studied
                        ? 'bg-emerald-500 text-white dark:bg-emerald-500 dark:text-[#111318]'
                        : day.isToday
                          ? 'border-2 border-emerald-500/60 bg-emerald-50/40 text-neutral-700 dark:border-emerald-400/60 dark:bg-[#111318] dark:text-[#E4E4E7]'
                          : 'border border-neutral-200 bg-neutral-100/70 text-neutral-400 dark:border-[#2C3240] dark:bg-[#111318] dark:text-neutral-500'
                    }`}
                  >
                    {day.studied ? <Check className="h-3.5 w-3.5" /> : day.label}
                  </div>
                  <span
                    className={`text-[10px] ${
                      day.isToday
                        ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                        : 'text-neutral-400 dark:text-neutral-500'
                    }`}
                  >
                    {day.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Resumen jerárquico por curso y asignatura */}
        <section className="space-y-4">
          <h2 className="text-xs font-semibold tracking-wider text-neutral-400 uppercase dark:text-neutral-500">
            {t('today.subjectsTitle')}
          </h2>

          {!hasAnySubjects ? (
            <div className="rounded-xl border border-dashed border-neutral-200 px-4 py-6 text-center text-xs text-neutral-500 dark:border-[#272B36] dark:text-neutral-400">
              {t('today.noSubjects')}
            </div>
          ) : (
            <div className="space-y-5">
              {courseGroups.map((courseItem) => (
                <div key={courseItem.folder.id} className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200/80 bg-[#fbfbfa] px-3.5 py-2.5 dark:border-[#272B36] dark:bg-[#151820]">
                    <div className="flex items-center gap-2.5">
                      <span className="text-base leading-none" aria-hidden="true">
                        {courseItem.folder.icon || '📁'}
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-neutral-900 dark:text-[#E4E4E7]">
                          {courseItem.folder.name}
                        </p>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                          {t('today.notesCount', { count: courseItem.noteCount })} ·{' '}
                          {t('today.cardsCount', { count: courseItem.totalCards })}
                        </p>
                      </div>
                    </div>

                    {courseItem.dueCount > 0 && (
                      <button
                        type="button"
                        onClick={() => onStudyFolder?.(courseItem)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-600 hover:text-white dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-600 dark:hover:text-white"
                      >
                        <Play className="h-3 w-3" />
                        <span>{t('today.subjectDue', { count: courseItem.dueCount })}</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {courseItem.subjects.map((subjItem) => (
                      <SubjectSummaryCard
                        key={subjItem.folder.id}
                        item={subjItem}
                        onOpenFirstFolderNote={onOpenFirstFolderNote}
                        onStudyFolder={onStudyFolder}
                        t={t}
                      />
                    ))}
                  </div>
                </div>
              ))}

              {standaloneSubjects.length > 0 && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {standaloneSubjects.map((item) => (
                    <SubjectSummaryCard
                      key={item.folder.id}
                      item={item}
                      onOpenFirstFolderNote={onOpenFirstFolderNote}
                      onStudyFolder={onStudyFolder}
                      t={t}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
