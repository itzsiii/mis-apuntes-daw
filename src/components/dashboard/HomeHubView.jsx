import { useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  FilePlus,
  FileText,
  Folder,
  Play,
  Search,
  Target,
} from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import { toDateInputValue } from '../../utils/dates';
import {
  getRootFolder,
  normalizeSpaceType,
} from '../../utils/folderTree';
import {
  computeDailyGoalProgress,
  DEFAULT_DAILY_GOAL,
} from '../../utils/srs';
import { getFolderSubtreeNotes } from '../../utils/studyCounts';

function getGreetingKey() {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 13) return 'home.greetingMorning';
  if (hour >= 13 && hour < 20) return 'home.greetingAfternoon';
  return 'home.greetingEvening';
}

export default function HomeHubView({
  folders = [],
  notes = [],
  todaySummary,
  dailyGoal = DEFAULT_DAILY_GOAL,
  onOpenSearch,
  onSelectNote,
  onOpenSpace,
  onCreateNoteInSpace,
  onStartTodayReview,
  onOpenToday,
}) {
  const { t, formatDate } = useLanguage();
  const todayStr = toDateInputValue();
  const formattedToday = formatDate(todayStr, 'long');
  const greetingText = t(getGreetingKey());

  const recentNotes = useMemo(() => {
    const activeNotes = notes.filter((n) => n && !n.deleted_at);
    return [...activeNotes]
      .sort((a, b) => {
        const ta = String(a.updated_at || a.created_at || '');
        const tb = String(b.updated_at || b.created_at || '');
        return ta < tb ? 1 : ta > tb ? -1 : 0;
      })
      .slice(0, 4);
  }, [notes]);

  const latestNote = recentNotes[0] || null;

  const rootSpaces = useMemo(
    () =>
      folders
        .filter((f) => f && !f.deleted_at && !f.parent_id)
        .map((folder) => {
          const spaceType = normalizeSpaceType(folder.space_type);
          const subtreeNotes = getFolderSubtreeNotes(folder.id, folders, notes);
          return {
            folder,
            spaceType,
            notesCount: subtreeNotes.length,
          };
        }),
    [folders, notes]
  );

  const dueCount = todaySummary?.dueCount || 0;
  const totalStudyCards = todaySummary?.totalCards || 0;
  const goalProgress = computeDailyGoalProgress(
    todaySummary?.reviewedTodayCount || 0,
    dueCount,
    dailyGoal
  );

  return (
    <div className="h-full overflow-y-auto bg-white dark:bg-[#111318]">
      <div className="mx-auto max-w-4xl space-y-7 px-4 pt-7 pb-24 sm:px-8 sm:pt-10 lg:pb-12">
        {/* Bloque 1: Cabecera limpia + Buscador rápido + Continuar último apunte */}
        <header className="space-y-4">
          <div className="space-y-1">
            <p className="text-xs font-medium tracking-wide text-neutral-400 uppercase dark:text-neutral-500">
              {formattedToday}
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl dark:text-zinc-100">
              {greetingText}
            </h1>
            <p className="text-sm leading-relaxed text-neutral-500 dark:text-neutral-400">
              {t('home.subtitle')}
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => onOpenSearch?.()}
              className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50/80 px-3.5 py-2.5 text-left text-xs text-neutral-500 transition-colors hover:border-neutral-300 hover:bg-white dark:border-[#272B36] dark:bg-[#181B22] dark:text-neutral-400 dark:hover:border-[#363C4D] dark:hover:bg-[#1D212B]"
            >
              <span className="flex min-w-0 items-center gap-2">
                <Search className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                <span className="truncate">{t('home.searchCommandPlaceholder')}</span>
              </span>
              <kbd className="hidden shrink-0 rounded border border-neutral-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-neutral-500 sm:inline dark:border-[#2E3442] dark:bg-[#111318] dark:text-neutral-400">
                Ctrl+K
              </kbd>
            </button>

            {latestNote && (
              <button
                type="button"
                onClick={() => onSelectNote?.(latestNote)}
                title={latestNote.title || t('common.untitled')}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-neutral-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-neutral-800 dark:bg-[#E4E4E7] dark:text-[#111318] dark:hover:bg-white"
              >
                <FileText className="h-3.5 w-3.5 shrink-0" />
                <span>{t('home.continueLastNote')}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            )}
          </div>
        </header>

        {/* Bloque 2: Recientes (3-4 tarjetas horizontales) */}
        <section className="space-y-3">
          <h2 className="text-xs font-semibold tracking-wider text-neutral-400 uppercase dark:text-neutral-500">
            {t('home.recentsTitle')}
          </h2>

          {recentNotes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-neutral-200 px-4 py-6 text-center text-xs text-neutral-500 dark:border-[#272B36] dark:text-neutral-400">
              {t('home.recentsEmpty')}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {recentNotes.map((note) => {
                const root = getRootFolder(note.folder_id, folders);
                const spaceType = normalizeSpaceType(root?.space_type);
                const displayDate = formatDate(
                  note.note_date || note.updated_at || note.created_at,
                  'short'
                );

                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => onSelectNote?.(note)}
                    className="group flex flex-col justify-between gap-3 rounded-xl border border-neutral-200/90 bg-white p-3.5 text-left transition-all hover:border-neutral-300 hover:shadow-xs dark:border-[#272B36] dark:bg-[#181B22] dark:hover:border-[#363C4D]"
                  >
                    <div className="space-y-1.5">
                      {root && (
                        <span
                          className={`inline-flex max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                            spaceType === 'general'
                              ? 'bg-neutral-100 text-neutral-600 dark:bg-[#222733] dark:text-neutral-300'
                              : 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                          }`}
                        >
                          {root.icon && (
                            <span className="shrink-0" aria-hidden="true">
                              {root.icon}
                            </span>
                          )}
                          <span className="truncate">{root.name}</span>
                        </span>
                      )}

                      <p className="line-clamp-2 text-xs font-semibold text-neutral-900 group-hover:text-black dark:text-[#E4E4E7] dark:group-hover:text-white">
                        {note.title || t('common.untitled')}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-400 dark:text-neutral-500">
                      <span>{displayDate}</span>
                      <ArrowRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Bloque 3: Tus Espacios (cuadrícula de tarjetas) */}
        <section className="space-y-3">
          <h2 className="text-xs font-semibold tracking-wider text-neutral-400 uppercase dark:text-neutral-500">
            {t('home.spacesTitle')}
          </h2>

          {rootSpaces.length === 0 ? (
            <div className="rounded-xl border border-dashed border-neutral-200 px-4 py-6 text-center text-xs text-neutral-500 dark:border-[#272B36] dark:text-neutral-400">
              {t('home.spacesEmpty')}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {rootSpaces.map(({ folder, spaceType, notesCount }) => {
                const isStudy = spaceType === 'study';
                return (
                  <div
                    key={folder.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-neutral-200/90 bg-white p-4 transition-colors hover:border-neutral-300 dark:border-[#272B36] dark:bg-[#181B22] dark:hover:border-[#363C4D]"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenSpace?.(folder)}
                      className="flex w-full items-start gap-3 text-left"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-lg dark:bg-[#111318]">
                        {folder.icon || (
                          <Folder className="h-4 w-4 text-neutral-500 dark:text-neutral-400" />
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-neutral-900 dark:text-[#E4E4E7]">
                            {folder.name}
                          </p>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                              isStudy
                                ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                                : 'bg-neutral-100 text-neutral-600 dark:bg-[#222733] dark:text-neutral-300'
                            }`}
                          >
                            {isStudy ? (
                              <BookOpen className="h-2.5 w-2.5" />
                            ) : (
                              <FileText className="h-2.5 w-2.5" />
                            )}
                            <span>
                              {isStudy ? t('home.spaceStudy') : t('home.spaceGeneral')}
                            </span>
                          </span>
                          <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                            {t('today.notesCount', { count: notesCount })}
                          </span>
                        </div>
                      </div>
                    </button>

                    {notesCount === 0 && onCreateNoteInSpace && (
                      <div className="border-t border-neutral-100 pt-2.5 dark:border-[#242936]">
                        <button
                          type="button"
                          onClick={() => onCreateNoteInSpace(folder.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 transition-colors hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-[#E4E4E7]"
                        >
                          <FilePlus className="h-3.5 w-3.5" />
                          <span>{t('home.createFirstNote')}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Bloque 4: Tarjeta compacta de Meta Diaria / Repaso de Hoy (solo espacios Estudio) */}
        <section>
          {dueCount > 0 ? (
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-200/90 bg-emerald-50/55 p-5 sm:flex-row sm:items-center dark:border-emerald-900/60 dark:bg-[#15201D]">
              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                  <Target className="h-3 w-3" />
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

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-emerald-200/70 dark:bg-emerald-950">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-300 dark:bg-emerald-400"
                    style={{ width: `${goalProgress.progressPercent}%` }}
                  />
                </div>

                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  {t('today.totalQueueCaption', { count: dueCount })} ·{' '}
                  {t('home.todayCardDescDue')}
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenToday}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 dark:border-emerald-900/50 dark:bg-[#111318] dark:text-[#E4E4E7] dark:hover:bg-[#222733]"
                >
                  <CalendarCheck2 className="h-3.5 w-3.5" />
                  <span>{t('home.openTodaySummaryBtn')}</span>
                </button>
                <button
                  type="button"
                  onClick={onStartTodayReview || onOpenToday}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>
                    {t('home.startGoalBtn', {
                      count: goalProgress.sessionTargetCount,
                    })}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-neutral-200/90 bg-[#fbfbfa] p-5 sm:flex-row sm:items-center dark:border-[#272B36] dark:bg-[#181B22]">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100/80 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-neutral-900 dark:text-[#E4E4E7]">
                    {totalStudyCards > 0
                      ? t('today.allDoneTitle')
                      : t('home.todayCardEmptyTitle')}
                  </h2>
                  <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                    {totalStudyCards > 0
                      ? t('home.todayCardUpToDateDesc')
                      : t('home.todayCardEmptyDesc')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenToday}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7] dark:hover:bg-[#222733]"
              >
                <CalendarCheck2 className="h-3.5 w-3.5" />
                <span>{t('home.openTodaySummaryBtn')}</span>
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
