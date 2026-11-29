import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronRight,
  ClipboardCheck,
  Folder,
  FolderOpen,
  Layers,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import NoteList from '../notes/NoteList';
import { getFolderStudyCounts, sortNotes } from '../../utils/studyCounts';
import { useLanguage } from '../../hooks/useLanguage';

export default function FolderItem({
  folder,
  notes,
  isExpanded,
  activeNoteId,
  sortMode,
  onChangeSort,
  onToggleExpand,
  onSelectNote,
  onCreateNote,
  onRenameFolder,
  onDeleteFolder,
  onRenameNote,
  onDeleteNote,
  onStudyFolderFlashcards,
  onStartFolderExam,
  onScanNotes,
}) {
  const { t } = useLanguage();
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(folder.name);
  const [menuOpen, setMenuOpen] = useState(false);
  const inputRef = useRef(null);
  const menuRef = useRef(null);

  const sortedNotes = useMemo(() => sortNotes(notes, sortMode), [notes, sortMode]);

  const counts = useMemo(() => getFolderStudyCounts(notes), [notes]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const startEditing = () => {
    setDraftName(folder.name);
    setEditing(true);
  };

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const commitRename = async () => {
    setEditing(false);
    const trimmed = draftName.trim();
    if (!trimmed || trimmed === folder.name) {
      setDraftName(folder.name);
      return;
    }
    try {
      await onRenameFolder(folder.id, trimmed);
    } catch {
      setDraftName(folder.name);
    }
  };

  const menuItemClass =
    'flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-neutral-700 hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-45 dark:text-neutral-200 dark:hover:bg-neutral-800';
  const countBadge =
    'rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300';

  const runAndClose = (e, fn) => {
    e.stopPropagation();
    setMenuOpen(false);
    fn();
  };

  return (
    <div className="select-none">
      <div className="group relative flex items-center justify-between rounded-md px-1.5 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-200/55 dark:text-neutral-300 dark:hover:bg-neutral-800/70">
        {editing ? (
          <input
            ref={inputRef}
            id={`rename-folder-${folder.id}`}
            name="folderName"
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename();
              if (e.key === 'Escape') {
                setDraftName(folder.name);
                setEditing(false);
              }
            }}
            className="w-full rounded border border-neutral-300 bg-white px-2 py-0.5 text-xs font-medium text-neutral-900 focus:border-neutral-500 focus:outline-none dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100"
          />
        ) : (
          <>
            <button
              type="button"
              onClick={() => onToggleExpand(folder.id)}
              onDoubleClick={startEditing}
              className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
            >
              <ChevronRight
                className={`h-3.5 w-3.5 shrink-0 text-neutral-400 transition-transform duration-150 ${
                  isExpanded ? 'rotate-90' : ''
                }`}
              />
              {folder.icon ? (
                <span className="shrink-0 text-xs leading-none" aria-hidden="true">
                  {folder.icon}
                </span>
              ) : isExpanded ? (
                <FolderOpen className="h-3.5 w-3.5 shrink-0 text-neutral-500 dark:text-neutral-400" />
              ) : (
                <Folder className="h-3.5 w-3.5 shrink-0 text-neutral-500 dark:text-neutral-400" />
              )}
              <span className="truncate">{folder.name}</span>
              <span className="ml-1 shrink-0 text-[10px] font-normal text-neutral-400 dark:text-neutral-500">
                {notes.length}
              </span>
            </button>

            <div className="ml-1 flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCreateNote(folder.id);
                }}
                title={t('folder.newNote')}
                aria-label={t('folder.newNote')}
                className="rounded p-1 text-neutral-400 hover:bg-neutral-300/60 hover:text-neutral-800 dark:hover:bg-neutral-700 dark:hover:text-neutral-100"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>

              <div ref={menuRef} className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpen((prev) => !prev);
                  }}
                  title={t('folder.options')}
                  aria-label={t('folder.options')}
                  className="rounded p-1 text-neutral-400 hover:bg-neutral-300/60 hover:text-neutral-800 dark:hover:bg-neutral-700 dark:hover:text-neutral-100"
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </button>

                {menuOpen && (
                  <div className="absolute right-0 z-30 mt-1 w-60 rounded-lg border border-neutral-200 bg-white p-1 shadow-lg dark:border-neutral-700 dark:bg-[#252525]">
                    <button
                      type="button"
                      disabled={counts.cards === 0}
                      onClick={(e) => runAndClose(e, () => onStudyFolderFlashcards?.(folder))}
                      className={menuItemClass}
                    >
                      <span className="flex items-center gap-2">
                        <Layers className="h-3 w-3 shrink-0" />
                        <span>{t('folder.studyFlashcards')}</span>
                      </span>
                      {counts.cards > 0 && <span className={countBadge}>{counts.cards}</span>}
                    </button>

                    <button
                      type="button"
                      disabled={counts.questions === 0}
                      onClick={(e) => runAndClose(e, () => onStartFolderExam?.(folder))}
                      className={menuItemClass}
                    >
                      <span className="flex items-center gap-2">
                        <ClipboardCheck className="h-3 w-3 shrink-0" />
                        <span>{t('folder.mockExam')}</span>
                      </span>
                      {counts.questions > 0 && (
                        <span className={countBadge}>{counts.questions}</span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => runAndClose(e, () => onScanNotes?.(folder.id))}
                      className={menuItemClass}
                    >
                      <span className="flex items-center gap-2">
                        <Camera className="h-3 w-3 shrink-0" />
                        <span>{t('folder.scan')}</span>
                      </span>
                    </button>

                    <div className="my-1 border-t border-neutral-100 dark:border-neutral-800" />
                    <p className="px-2.5 pt-1 pb-0.5 text-[10px] font-semibold tracking-wider text-neutral-400 uppercase dark:text-neutral-500">
                      {t('folder.sortLabel')}
                    </p>

                    {[
                      { id: 'date', label: t('folder.sortDate') },
                      { id: 'manual', label: t('folder.sortManual') },
                    ].map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={(e) => runAndClose(e, () => onChangeSort?.(folder.id, option.id))}
                        className={menuItemClass}
                      >
                        <span>{option.label}</span>
                        {sortMode === option.id && (
                          <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                        )}
                      </button>
                    ))}

                    <div className="my-1 border-t border-neutral-100 dark:border-neutral-800" />

                    <button
                      type="button"
                      onClick={(e) => runAndClose(e, startEditing)}
                      className={menuItemClass}
                    >
                      <span className="flex items-center gap-2">
                        <Pencil className="h-3 w-3" />
                        {t('folder.rename')}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => runAndClose(e, () => onDeleteFolder(folder))}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
                    >
                      <Trash2 className="h-3 w-3" />
                      {t('folder.delete')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {isExpanded && (
        <NoteList
          notes={sortedNotes}
          activeNoteId={activeNoteId}
          onSelectNote={onSelectNote}
          onRenameNote={onRenameNote}
          onDeleteNote={onDeleteNote}
        />
      )}
    </div>
  );
}
