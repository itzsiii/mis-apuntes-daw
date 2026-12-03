import { useEffect, useMemo, useState } from 'react';
import { Check, Folder, FolderInput, Home, Info, Loader2, X } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import {
  evaluateBulkMoveTarget,
  flattenFolderTree,
  formatFolderLabel,
} from '../../utils/folderTree';

const REASON_KEYS = {
  SELF_TARGET: 'bulk.reasonSelf',
  DESCENDANT_TARGET: 'bulk.reasonDescendant',
  MAX_DEPTH_EXCEEDED: 'bulk.reasonMaxDepth',
  NOTES_REQUIRE_FOLDER: 'bulk.reasonNotesNeedFolder',
};

export default function MoveTargetModal({
  isOpen,
  mode, // 'folder' | 'note' | 'bulk'
  item, // folder o note a mover en modo simple
  bulkSelection = null, // { rootFolderIds, standaloneNotes, totalSelectedCount, skippedSubfolderCount, skippedNoteCount }
  folders = [],
  onSelectTarget,
  onClose,
}) {
  const { t } = useLanguage();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, submitting, onClose]);

  const normalizedBatch = useMemo(() => {
    if (mode === 'bulk' && bulkSelection) {
      return {
        rootFolderIds: bulkSelection.rootFolderIds || [],
        standaloneNotes: bulkSelection.standaloneNotes || [],
        totalSelectedCount: bulkSelection.totalSelectedCount || 0,
        hasFilteredDescendants:
          (bulkSelection.skippedSubfolderCount || 0) > 0 ||
          (bulkSelection.skippedNoteCount || 0) > 0,
      };
    }
    if (mode === 'folder' && item) {
      return {
        rootFolderIds: [item.id],
        standaloneNotes: [],
        totalSelectedCount: 1,
        hasFilteredDescendants: false,
      };
    }
    if (mode === 'note' && item) {
      return {
        rootFolderIds: [],
        standaloneNotes: [item],
        totalSelectedCount: 1,
        hasFilteredDescendants: false,
      };
    }
    return {
      rootFolderIds: [],
      standaloneNotes: [],
      totalSelectedCount: 0,
      hasFilteredDescendants: false,
    };
  }, [mode, item, bulkSelection]);

  const flatTargets = useMemo(() => flattenFolderTree(folders), [folders]);

  const rootEvaluation = useMemo(
    () =>
      evaluateBulkMoveTarget({
        rootFolderIds: normalizedBatch.rootFolderIds,
        standaloneNotes: normalizedBatch.standaloneNotes,
        targetParentId: null,
        folders,
      }),
    [normalizedBatch, folders]
  );

  const evaluatedTargets = useMemo(
    () =>
      flatTargets.map((target) => ({
        target,
        evaluation: evaluateBulkMoveTarget({
          rootFolderIds: normalizedBatch.rootFolderIds,
          standaloneNotes: normalizedBatch.standaloneNotes,
          targetParentId: target.id,
          folders,
        }),
      })),
    [flatTargets, normalizedBatch, folders]
  );

  const isActive =
    isOpen &&
    ((mode === 'bulk' && normalizedBatch.totalSelectedCount > 0) || Boolean(item));

  if (!isActive) return null;

  const isFolderMode = mode === 'folder';
  const isBulkMode = mode === 'bulk';
  const showRootOption = isFolderMode || (isBulkMode && normalizedBatch.rootFolderIds.length > 0);

  const modalTitle = isBulkMode
    ? t('bulk.moveTitle', { count: normalizedBatch.totalSelectedCount })
    : isFolderMode
      ? t('folder.moveFolderTitle', { name: item.name })
      : t('note.moveTitle', { name: item.title || t('common.untitled') });

  const handlePick = async (targetId) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onSelectTarget(targetId);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const renderStatusBadge = (reason) => {
    if (!reason) return null;
    if (reason === 'CURRENT_TARGET') {
      return (
        <span className="inline-flex shrink-0 items-center gap-1 rounded bg-neutral-200/80 px-1.5 py-0.5 text-[10px] font-medium text-neutral-600 dark:bg-[#111318] dark:text-neutral-400">
          <Check className="h-3 w-3" />
          <span>
            {mode === 'note'
              ? t('note.moveCurrent')
              : t('folder.moveFolderCurrent')}
          </span>
        </span>
      );
    }
    const key = REASON_KEYS[reason];
    if (!key) return null;
    return (
      <span className="shrink-0 rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] text-neutral-500 dark:bg-[#111318] dark:text-neutral-400">
        {t(key)}
      </span>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0D12]/60 p-4 backdrop-blur-[1px]"
      onClick={() => !submitting && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={modalTitle}
    >
      <div
        className="flex max-h-[82vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl dark:border-[#272B36] dark:bg-[#181B22]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-5 py-3.5 dark:border-[#272B36]">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-900 text-white dark:bg-[#E4E4E7] dark:text-[#111318]">
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FolderInput className="h-4 w-4" />
              )}
            </div>
            <h3 className="truncate text-sm font-semibold text-neutral-900 dark:text-[#E4E4E7]">
              {modalTitle}
            </h3>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label={t('common.close')}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 disabled:opacity-50 dark:hover:bg-[#222733] dark:hover:text-[#E4E4E7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {normalizedBatch.hasFilteredDescendants && (
          <div className="flex items-start gap-2 border-b border-neutral-100 bg-neutral-50/80 px-4 py-2 text-[11px] text-neutral-600 dark:border-[#272B36] dark:bg-[#151820] dark:text-neutral-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-400" />
            <span>{t('bulk.filteredHint')}</span>
          </div>
        )}

        <div className="flex-1 space-y-1 overflow-y-auto p-3">
          {showRootOption && (
            <button
              type="button"
              disabled={!rootEvaluation.valid || submitting}
              onClick={() => handlePick(null)}
              className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-55 dark:hover:bg-[#222733]"
            >
              <span className="flex items-center gap-2 font-medium text-neutral-800 dark:text-[#E4E4E7]">
                <Home className="h-3.5 w-3.5 shrink-0 text-neutral-500 dark:text-neutral-400" />
                <span>{t('folder.moveFolderRoot')}</span>
              </span>
              {renderStatusBadge(rootEvaluation.reason)}
            </button>
          )}

          {evaluatedTargets.length === 0 ? (
            <p className="py-6 text-center text-xs text-neutral-400">
              {t('folder.none')}
            </p>
          ) : (
            evaluatedTargets.map(({ target, evaluation }) => (
              <button
                key={target.id}
                type="button"
                disabled={!evaluation.valid || submitting}
                onClick={() => handlePick(target.id)}
                style={{ paddingLeft: `${12 + target.depth * 12}px` }}
                className="flex w-full items-center justify-between gap-2 rounded-xl py-2 pr-3 text-left text-xs transition-colors hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-55 dark:hover:bg-[#222733]"
              >
                <span className="flex min-w-0 items-center gap-2 text-neutral-800 dark:text-[#E4E4E7]">
                  {target.icon ? (
                    <span className="shrink-0 text-sm leading-none" aria-hidden="true">
                      {target.icon}
                    </span>
                  ) : (
                    <Folder className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                  )}
                  <span className="truncate font-medium">
                    {target.depth > 0 ? target.pathLabel : formatFolderLabel(target)}
                  </span>
                </span>

                {renderStatusBadge(evaluation.reason)}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
