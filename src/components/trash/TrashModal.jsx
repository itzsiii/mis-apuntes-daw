import { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  FileText,
  Folder,
  Loader2,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import {
  getFolderPathLabel,
  getRootFolder,
  getSubtreeFolderIds,
  normalizeSpaceType,
} from '../../utils/folderTree';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function computeDaysLeft(deletedAt) {
  const deletedMs = Date.parse(deletedAt || '');
  if (!Number.isFinite(deletedMs)) return 30;
  const remainingMs = deletedMs + THIRTY_DAYS_MS - Date.now();
  return Math.max(0, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
}

export default function TrashModal({
  isOpen,
  onClose,
  activeFolders = [],
  trashedFolders = [],
  trashedNotes = [],
  suspendEsc = false,
  onRestoreFolder,
  onRestoreNote,
  onDeleteFolderForever,
  onDeleteNoteForever,
  onEmptyTrash,
}) {
  const { t, formatDate } = useLanguage();
  const [busyKey, setBusyKey] = useState(null);

  useEffect(() => {
    if (!isOpen || suspendEsc) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !busyKey) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, suspendEsc, busyKey, onClose]);

  const combinedFolders = useMemo(
    () => [...activeFolders, ...trashedFolders],
    [activeFolders, trashedFolders]
  );

  const items = useMemo(() => {
    const folderItems = trashedFolders.map((folder) => {
      const subtreeSet = new Set(getSubtreeFolderIds(folder.id, trashedFolders));
      const notesInside = trashedNotes.filter((n) => subtreeSet.has(n.folder_id)).length;
      const parentPath = folder.parent_id
        ? getFolderPathLabel(folder.parent_id, combinedFolders)
        : '';
      const rootSpace = folder.parent_id
        ? getRootFolder(folder.id, combinedFolders) || folder
        : folder;
      return {
        kind: 'folder',
        key: `folder-${folder.id}`,
        raw: folder,
        name: folder.name,
        icon: folder.icon,
        deletedAt: folder.deleted_at,
        daysLeft: computeDaysLeft(folder.deleted_at),
        locationLabel: parentPath || t('trash.rootPath'),
        rootSpace,
        notesInside,
      };
    });

    const noteItems = trashedNotes.map((note) => {
      const folderPath = note.folder_id
        ? getFolderPathLabel(note.folder_id, combinedFolders)
        : '';
      const rootSpace = note.folder_id
        ? getRootFolder(note.folder_id, combinedFolders)
        : null;
      return {
        kind: 'note',
        key: `note-${note.id}`,
        raw: note,
        name: note.title || t('common.untitled'),
        icon: null,
        deletedAt: note.deleted_at,
        daysLeft: computeDaysLeft(note.deleted_at),
        locationLabel: folderPath || t('trash.rootPath'),
        rootSpace,
        notesInside: 0,
      };
    });

    return [...folderItems, ...noteItems].sort(
      (a, b) => new Date(b.deletedAt || 0) - new Date(a.deletedAt || 0)
    );
  }, [trashedFolders, trashedNotes, combinedFolders, t]);

  if (!isOpen) return null;

  const runAction = async (key, fn) => {
    if (busyKey || !fn) return;
    setBusyKey(key);
    try {
      await fn();
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0D12]/60 p-4 backdrop-blur-[1px]"
      onClick={() => !busyKey && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={t('trash.title')}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl dark:border-[#272B36] dark:bg-[#181B22]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-5 py-3.5 dark:border-[#272B36]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-900 text-white dark:bg-[#E4E4E7] dark:text-[#111318]">
              <Trash2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-[#E4E4E7]">
                {t('trash.title')}
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {t('trash.retentionNotice')}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={Boolean(busyKey)}
            onClick={onClose}
            aria-label={t('common.close')}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 disabled:opacity-50 dark:hover:bg-[#222733] dark:hover:text-[#E4E4E7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Cuerpo */}
        <div className="flex-1 overflow-y-auto p-4">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400 dark:bg-[#111318] dark:text-neutral-500">
                <Trash2 className="h-6 w-6" />
              </div>
              <p className="text-sm font-semibold text-neutral-800 dark:text-[#E4E4E7]">
                {t('trash.emptyTitle')}
              </p>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                {t('trash.emptyDesc')}
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {items.map((item) => {
                const isBusy = busyKey === item.key;
                return (
                  <li
                    key={item.key}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-neutral-200/90 bg-neutral-50/50 px-3.5 py-2.5 sm:flex-row sm:items-center dark:border-[#272B36] dark:bg-[#111318]"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-neutral-500 shadow-2xs dark:bg-[#181B22] dark:text-neutral-400">
                        {item.kind === 'folder' ? (
                          item.icon ? (
                            <span className="text-sm leading-none" aria-hidden="true">
                              {item.icon}
                            </span>
                          ) : (
                            <Folder className="h-3.5 w-3.5" />
                          )
                        ) : (
                          <FileText className="h-3.5 w-3.5" />
                        )}
                      </span>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-xs font-semibold text-neutral-900 dark:text-[#E4E4E7]">
                            {item.name}
                          </span>
                          <span className="rounded bg-neutral-200/70 px-1.5 py-0.5 text-[10px] font-medium text-neutral-600 dark:bg-[#222733] dark:text-neutral-400">
                            {item.kind === 'folder'
                              ? t('trash.folderType')
                              : t('trash.noteType')}
                          </span>
                          {item.rootSpace && (
                            <span
                              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                normalizeSpaceType(item.rootSpace.space_type) === 'general'
                                  ? 'bg-neutral-200/60 text-neutral-700 dark:bg-[#222733] dark:text-neutral-300'
                                  : 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                              }`}
                            >
                              {item.rootSpace.icon && (
                                <span aria-hidden="true">{item.rootSpace.icon}</span>
                              )}
                              <span>{item.rootSpace.name}</span>
                            </span>
                          )}
                          {item.kind === 'folder' && item.notesInside > 0 && (
                            <span className="text-[10px] text-neutral-500 dark:text-neutral-400">
                              {t('trash.includesNotes', { count: item.notesInside })}
                            </span>
                          )}
                        </div>

                        <p className="mt-0.5 truncate text-[11px] text-neutral-500 dark:text-neutral-400">
                          {t('trash.pathPrefix', { path: item.locationLabel })}
                        </p>

                        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-neutral-400 dark:text-neutral-500">
                          {item.deletedAt && (
                            <span>
                              {t('trash.deletedOn', {
                                date: formatDate(item.deletedAt, 'short'),
                              })}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                            <Clock className="h-2.5 w-2.5" />
                            {t('trash.daysLeft', { count: item.daysLeft })}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={Boolean(busyKey)}
                        onClick={() =>
                          runAction(item.key, () =>
                            item.kind === 'folder'
                              ? onRestoreFolder?.(item.raw)
                              : onRestoreNote?.(item.raw)
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-neutral-700 transition-colors hover:bg-neutral-100 disabled:opacity-50 dark:border-[#2E3442] dark:bg-[#181B22] dark:text-[#E4E4E7] dark:hover:bg-[#222733]"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <RotateCcw className="h-3 w-3" />
                        )}
                        <span>{t('trash.restoreBtn')}</span>
                      </button>

                      <button
                        type="button"
                        disabled={Boolean(busyKey)}
                        onClick={() =>
                          item.kind === 'folder'
                            ? onDeleteFolderForever?.(item.raw)
                            : onDeleteNoteForever?.(item.raw)
                        }
                        title={t('trash.deleteForeverBtn')}
                        aria-label={t('trash.deleteForeverBtn')}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/70 px-2.5 py-1.5 text-[11px] font-medium text-red-600 transition-colors hover:bg-red-100 disabled:opacity-50 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-950/70"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span className="hidden sm:inline">
                          {t('trash.deleteForeverBtn')}
                        </span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Pie */}
        {items.length > 0 && (
          <div className="flex items-center justify-end border-t border-neutral-200 bg-neutral-50/70 px-5 py-3 dark:border-[#272B36] dark:bg-[#151820]">
            <button
              type="button"
              disabled={Boolean(busyKey)}
              onClick={() => onEmptyTrash?.()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t('trash.emptyBtn')}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
