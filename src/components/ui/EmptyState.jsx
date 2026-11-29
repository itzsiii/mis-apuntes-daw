import { BookOpen, FolderPlus, FilePlus } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';

export default function EmptyState({ hasFolders, onCreateNote, onCreateFolder }) {
  const { t } = useLanguage();

  return (
    <div className="flex h-full flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">
        <BookOpen className="h-7 w-7" />
      </div>
      <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
        {hasFolders ? t('empty.titleWithFolders') : t('empty.titleNoFolders')}
      </h2>
      <p className="mt-1.5 max-w-sm text-sm text-neutral-500 dark:text-neutral-400">
        {hasFolders ? t('empty.descWithFolders') : t('empty.descNoFolders')}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        {hasFolders && onCreateNote && (
          <button
            type="button"
            onClick={onCreateNote}
            className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
          >
            <FilePlus className="h-4 w-4" />
            {t('empty.newNote')}
          </button>
        )}
        {onCreateFolder && (
          <button
            type="button"
            onClick={onCreateFolder}
            className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-4 py-2 text-sm font-medium text-neutral-700 transition-colors hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
          >
            <FolderPlus className="h-4 w-4" />
            {t('empty.newFolder')}
          </button>
        )}
      </div>
    </div>
  );
}
