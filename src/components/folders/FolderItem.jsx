import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  BookOpen,
  Check,
  ChevronRight,
  ClipboardCheck,
  ClipboardPaste,
  FileText,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  Layers,
  ListTree,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import NoteList from '../notes/NoteList';
import {
  getFolderSubtreeStudyCounts,
  sortNotes,
} from '../../utils/studyCounts';
import {
  getEffectiveSpaceType,
  MAX_FOLDER_DEPTH,
} from '../../utils/folderTree';
import { useLanguage } from '../../hooks/useLanguage';

export default function FolderItem({
  node,
  allFolders,
  allNotes,
  expandedFolders,
  activeNoteId,
  isMobile = false,
  selectionMode = false,
  selectedFolderIds = null,
  selectedNoteIds = null,
  onToggleSelectFolder,
  onToggleSelectNote,
  onCtrlSelectFolder,
  onCtrlSelectNote,
  strictPrefs = {},
  sortPrefs = {},
  onChangeSort,
  onToggleStrictMode,
  onToggleExpand,
  onExpandFolder,
  onSelectNote,
  onCreateNote,
  onCreateSubfolder,
  onCreateUnitsBatch,
  onRenameFolder,
  onToggleSpaceType,
  onRequestMoveFolder,
  onDeleteFolder,
  onRenameNote,
  onRequestMoveNote,
  onDeleteNote,
  onStudyFolderFlashcards,
  onStartFolderExam,
  onScanNotes,
}) {
  const { t } = useLanguage();
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(node.name);
  const [menuOpen, setMenuOpen] = useState(false);
  const [addingSubfolder, setAddingSubfolder] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [submittingSub, setSubmittingSub] = useState(false);
  const [creatingUnits, setCreatingUnits] = useState(false);
  const [creatingNote, setCreatingNote] = useState(false);

  const inputRef = useRef(null);
  const subInputRef = useRef(null);
  const menuRef = useRef(null);

  const isExpanded = expandedFolders.has(node.id);
  const isSelected = Boolean(selectedFolderIds?.has(node.id));
  const spaceType = useMemo(
    () => getEffectiveSpaceType(node.id, allFolders),
    [node.id, allFolders]
  );
  const isStudySpace = spaceType === 'study';
  const strictMode = isStudySpace && Boolean(strictPrefs?.[node.id]);
  const rawSortMode = sortPrefs?.[node.id];
  const sortMode =
    rawSortMode === 'date' ? 'date-desc' : rawSortMode || 'date-asc';

  const directNotes = useMemo(
    () => allNotes.filter((n) => n.folder_id === node.id),
    [allNotes, node.id]
  );

  const sortedNotes = useMemo(
    () => sortNotes(directNotes, sortMode),
    [directNotes, sortMode]
  );

  const counts = useMemo(
    () =>
      getFolderSubtreeStudyCounts(node.id, allFolders, allNotes, {
        strict: strictMode,
      }),
    [node.id, allFolders, allNotes, strictMode]
  );

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  useEffect(() => {
    if (addingSubfolder) {
      subInputRef.current?.focus();
    }
  }, [addingSubfolder]);

  const startEditing = () => {
    if (selectionMode) return;
    setDraftName(node.name);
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
    if (!trimmed || trimmed === node.name) {
      setDraftName(node.name);
      return;
    }
    try {
      await onRenameFolder(node.id, trimmed);
    } catch {
      setDraftName(node.name);
    }
  };

  const handleCreateSubSubmit = async (e) => {
    e.preventDefault();
    const trimmed = newSubName.trim();
    if (!trimmed || submittingSub) return;

    setSubmittingSub(true);
    try {
      await onCreateSubfolder?.(trimmed, node.id);
      setNewSubName('');
      setAddingSubfolder(false);
    } finally {
      setSubmittingSub(false);
    }
  };

  const handleBatchUnitsClick = async () => {
    if (creatingUnits || !onCreateUnitsBatch) return;
    setCreatingUnits(true);
    try {
      onExpandFolder?.(node.id);
      await onCreateUnitsBatch(node.id);
    } finally {
      setCreatingUnits(false);
    }
  };

  const handleCreateDirectNote = async (e) => {
    e.stopPropagation();
    if (creatingNote || !onCreateNote) return;
    setCreatingNote(true);
    try {
      await onCreateNote(node.id);
    } finally {
      setCreatingNote(false);
    }
  };

  const handleRowClick = (e) => {
    if (!isMobile && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      e.stopPropagation();
      onCtrlSelectFolder?.(node.id);
      return;
    }
    if (selectionMode) {
      e.preventDefault();
      onToggleSelectFolder?.(node.id);
      return;
    }
    onToggleExpand(node.id);
  };

  const menuItemClass =
    'flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-neutral-700 hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-45 dark:text-neutral-200 dark:hover:bg-[#222733]';
  const countBadge =
    'rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-600 dark:bg-[#111318] dark:text-neutral-300';

  const runAndClose = (e, fn) => {
    e.stopPropagation();
    setMenuOpen(false);
    fn();
  };

  const canHaveSubfolders = node.depth < MAX_FOLDER_DEPTH;
  const showBatchUnitsAction =
    isStudySpace && node.depth === 1 && node.children.length === 0;

  return (
    <div className="select-none">
      <div
        className={`group relative flex items-center justify-between rounded-md px-1 py-1 text-xs font-medium transition-colors ${
          isSelected && selectionMode
            ? 'bg-blue-50/90 text-blue-900 dark:bg-blue-950/40 dark:text-blue-200'
            : 'text-neutral-700 hover:bg-neutral-200/55 dark:text-neutral-300 dark:hover:bg-[#222733]'
        }`}
      >
        {editing ? (
          <input
            ref={inputRef}
            id={`rename-folder-${node.id}`}
            name="folderName"
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename();
              if (e.key === 'Escape') {
                setDraftName(node.name);
                setEditing(false);
              }
            }}
            className="w-full rounded border border-neutral-300 bg-white px-2 py-0.5 text-xs font-medium text-neutral-900 focus:border-neutral-500 focus:outline-none dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7]"
          />
        ) : (
          <>
            <div className="flex min-w-0 flex-1 items-center gap-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleExpand(node.id);
                }}
                aria-label={node.name}
                className="rounded p-0.5 text-neutral-400 hover:bg-neutral-300/40 dark:hover:bg-[#2A303E]"
              >
                <ChevronRight
                  className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
                    isExpanded ? 'rotate-90' : ''
                  }`}
                />
              </button>

              <button
                type="button"
                title={node.name}
                onClick={handleRowClick}
                onDoubleClick={startEditing}
                className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
              >
                {selectionMode && (
                  <span
                    role="checkbox"
                    aria-checked={isSelected}
                    aria-label={t('folder.selectFolderAria', { name: node.name })}
                    className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border transition-colors ${
                      isSelected
                        ? 'border-blue-600 bg-blue-600 text-white dark:border-blue-500 dark:bg-blue-500'
                        : 'border-neutral-300 bg-white dark:border-[#3A4154] dark:bg-[#111318]'
                    }`}
                  >
                    {isSelected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                  </span>
                )}
                {node.icon ? (
                  <span className="shrink-0 text-xs leading-none" aria-hidden="true">
                    {node.icon}
                  </span>
                ) : isExpanded ? (
                  <FolderOpen className="h-3.5 w-3.5 shrink-0 text-neutral-500 dark:text-neutral-400" />
                ) : (
                  <Folder className="h-3.5 w-3.5 shrink-0 text-neutral-500 dark:text-neutral-400" />
                )}
                <span className="truncate">{node.name}</span>
                {strictMode && (
                  <ShieldCheck
                    className="h-3 w-3 shrink-0 text-blue-500/80 dark:text-blue-400/80"
                    title={t('folder.strictMode')}
                  />
                )}
                <span className="ml-0.5 shrink-0 text-[10px] font-normal text-neutral-400 dark:text-neutral-500">
                  {counts.notesCount}
                </span>
              </button>
            </div>

            {!selectionMode && (
              <div className="ml-1 flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                <button
                  type="button"
                  disabled={creatingNote}
                  onClick={handleCreateDirectNote}
                  title={t('folder.newNote')}
                  aria-label={t('folder.newNote')}
                  className="rounded p-1 text-neutral-400 hover:bg-neutral-300/60 hover:text-neutral-800 disabled:opacity-50 dark:hover:bg-[#2A303E] dark:hover:text-[#E4E4E7]"
                >
                  {creatingNote ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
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
                    className="rounded p-1 text-neutral-400 hover:bg-neutral-300/60 hover:text-neutral-800 dark:hover:bg-[#2A303E] dark:hover:text-[#E4E4E7]"
                  >
                    <MoreHorizontal className="h-3.5 w-3.5" />
                  </button>

                  {menuOpen && (
                    <div className="absolute right-0 z-30 mt-1 w-64 rounded-lg border border-neutral-200 bg-white p-1 shadow-lg dark:border-[#2E3442] dark:bg-[#181B22]">
                      {isStudySpace && (
                        <>
                          <button
                            type="button"
                            disabled={counts.cards === 0}
                            onClick={(e) =>
                              runAndClose(e, () => onStudyFolderFlashcards?.(node))
                            }
                            className={menuItemClass}
                          >
                            <span className="flex items-center gap-2">
                              <Layers className="h-3 w-3 shrink-0" />
                              <span>{t('folder.studyFlashcards')}</span>
                            </span>
                            {counts.cards > 0 && (
                              <span className={countBadge}>{counts.cards}</span>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={counts.questions === 0}
                            onClick={(e) => runAndClose(e, () => onStartFolderExam?.(node))}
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
                        </>
                      )}

                      <button
                        type="button"
                        onClick={(e) => runAndClose(e, () => onScanNotes?.(node.id))}
                        className={menuItemClass}
                      >
                        <span className="flex items-center gap-2">
                          <ClipboardPaste className="h-3 w-3 shrink-0" />
                          <span>{t('folder.scan')}</span>
                        </span>
                      </button>

                      {(canHaveSubfolders || showBatchUnitsAction) && (
                        <div className="my-1 border-t border-neutral-100 dark:border-[#272B36]" />
                      )}

                      {canHaveSubfolders && (
                        <button
                          type="button"
                          onClick={(e) =>
                            runAndClose(e, () => {
                              onExpandFolder?.(node.id);
                              setAddingSubfolder(true);
                            })
                          }
                          className={menuItemClass}
                        >
                          <span className="flex items-center gap-2">
                            <FolderPlus className="h-3 w-3 shrink-0" />
                            <span>+ {t('folder.newSubfolder')}</span>
                          </span>
                        </button>
                      )}

                      {showBatchUnitsAction && (
                        <button
                          type="button"
                          disabled={creatingUnits}
                          onClick={(e) => runAndClose(e, handleBatchUnitsClick)}
                          className={menuItemClass}
                        >
                          <span className="flex items-center gap-2">
                            <ListTree className="h-3 w-3 shrink-0" />
                            <span>{t('folder.createUnitsBatch')}</span>
                          </span>
                        </button>
                      )}

                      <div className="my-1 border-t border-neutral-100 dark:border-[#272B36]" />
                      <p className="flex items-center gap-1.5 px-2.5 pt-1 pb-0.5 text-[10px] font-semibold tracking-wider text-neutral-400 uppercase dark:text-neutral-500">
                        <ArrowUpDown className="h-3 w-3" />
                        <span>{t('folder.sortLabel')}</span>
                      </p>

                      {[
                        { id: 'date-asc', label: t('folder.sortDateAsc') },
                        { id: 'date-desc', label: t('folder.sortDateDesc') },
                        { id: 'manual', label: t('folder.sortManual') },
                      ].map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          onClick={(e) =>
                            runAndClose(e, () => onChangeSort?.(node.id, option.id))
                          }
                          className={menuItemClass}
                        >
                          <span>{option.label}</span>
                          {sortMode === option.id && (
                            <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                          )}
                        </button>
                      ))}

                      {isStudySpace && (
                        <>
                          <div className="my-1 border-t border-neutral-100 dark:border-[#272B36]" />

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleStrictMode?.(node.id);
                            }}
                            title={t('folder.strictModeHint')}
                            aria-pressed={strictMode}
                            className={menuItemClass}
                          >
                            <span className="flex items-center gap-2">
                              <ShieldCheck className="h-3 w-3 shrink-0" />
                              <span>{t('folder.strictMode')}</span>
                            </span>
                            <span
                              className={`flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                                strictMode
                                  ? 'justify-end bg-blue-600'
                                  : 'justify-start bg-neutral-300 dark:bg-neutral-700'
                              }`}
                            >
                              <span className="h-3 w-3 rounded-full bg-white shadow-xs" />
                            </span>
                          </button>
                        </>
                      )}

                      {node.depth === 0 && onToggleSpaceType && (
                        <>
                          <div className="my-1 border-t border-neutral-100 dark:border-[#272B36]" />
                          <button
                            type="button"
                            onClick={(e) =>
                              runAndClose(e, () =>
                                onToggleSpaceType(
                                  node.id,
                                  isStudySpace ? 'general' : 'study'
                                )
                              )
                            }
                            className={menuItemClass}
                          >
                            <span className="flex items-center gap-2">
                              {isStudySpace ? (
                                <FileText className="h-3 w-3 shrink-0" />
                              ) : (
                                <BookOpen className="h-3 w-3 shrink-0" />
                              )}
                              <span>
                                {isStudySpace
                                  ? t('folder.switchToGeneral')
                                  : t('folder.switchToStudy')}
                              </span>
                            </span>
                          </button>
                        </>
                      )}

                      <div className="my-1 border-t border-neutral-100 dark:border-[#272B36]" />

                      <button
                        type="button"
                        onClick={(e) =>
                          runAndClose(e, () => onRequestMoveFolder?.(node))
                        }
                        className={menuItemClass}
                      >
                        <span className="flex items-center gap-2">
                          <FolderInput className="h-3 w-3 shrink-0" />
                          <span>{t('folder.moveFolder')}</span>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => runAndClose(e, startEditing)}
                        className={menuItemClass}
                      >
                        <span className="flex items-center gap-2">
                          <Pencil className="h-3 w-3" />
                          <span>{t('folder.rename')}</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => runAndClose(e, () => onDeleteFolder(node))}
                        className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>{t('folder.delete')}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {isExpanded && (
        <div className="mt-0.5 ml-1.5 border-l border-neutral-200/80 pl-1.5 dark:border-[#262A35]">
          {node.children.map((childNode) => (
            <FolderItem
              key={childNode.id}
              node={childNode}
              allFolders={allFolders}
              allNotes={allNotes}
              expandedFolders={expandedFolders}
              activeNoteId={activeNoteId}
              isMobile={isMobile}
              selectionMode={selectionMode}
              selectedFolderIds={selectedFolderIds}
              selectedNoteIds={selectedNoteIds}
              onToggleSelectFolder={onToggleSelectFolder}
              onToggleSelectNote={onToggleSelectNote}
              onCtrlSelectFolder={onCtrlSelectFolder}
              onCtrlSelectNote={onCtrlSelectNote}
              strictPrefs={strictPrefs}
              sortPrefs={sortPrefs}
              onChangeSort={onChangeSort}
              onToggleStrictMode={onToggleStrictMode}
              onToggleExpand={onToggleExpand}
              onExpandFolder={onExpandFolder}
              onSelectNote={onSelectNote}
              onCreateNote={onCreateNote}
              onCreateSubfolder={onCreateSubfolder}
              onCreateUnitsBatch={onCreateUnitsBatch}
              onRenameFolder={onRenameFolder}
              onToggleSpaceType={onToggleSpaceType}
              onRequestMoveFolder={onRequestMoveFolder}
              onDeleteFolder={onDeleteFolder}
              onRenameNote={onRenameNote}
              onRequestMoveNote={onRequestMoveNote}
              onDeleteNote={onDeleteNote}
              onStudyFolderFlashcards={onStudyFolderFlashcards}
              onStartFolderExam={onStartFolderExam}
              onScanNotes={onScanNotes}
            />
          ))}

          {addingSubfolder && (
            <form onSubmit={handleCreateSubSubmit} className="my-1 flex items-center gap-1 pr-1">
              <input
                ref={subInputRef}
                id={`new-subfolder-${node.id}`}
                name="newSubfolderName"
                type="text"
                value={newSubName}
                onChange={(e) => setNewSubName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setAddingSubfolder(false);
                    setNewSubName('');
                  }
                }}
                placeholder={t('folder.subfolderPlaceholder')}
                className="min-w-0 flex-1 rounded-md border border-neutral-300 bg-white px-2 py-1 text-xs text-neutral-900 placeholder-neutral-400 focus:border-neutral-500 focus:outline-none dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7]"
              />
              <button
                type="submit"
                disabled={submittingSub || !newSubName.trim()}
                className="rounded-md bg-neutral-900 p-1 text-white transition-colors hover:bg-neutral-800 disabled:opacity-50 dark:bg-[#E4E4E7] dark:text-[#111318]"
                aria-label={t('folder.confirmSubfolder')}
              >
                {submittingSub ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
              </button>
            </form>
          )}

          {(sortedNotes.length > 0 || (node.children.length === 0 && !addingSubfolder)) && (
            <NoteList
              notes={sortedNotes}
              hasChildFolders={node.children.length > 0}
              activeNoteId={activeNoteId}
              isMobile={isMobile}
              selectionMode={selectionMode}
              selectedNoteIds={selectedNoteIds}
              onToggleSelectNote={onToggleSelectNote}
              onCtrlSelectNote={onCtrlSelectNote}
              onSelectNote={onSelectNote}
              onRenameNote={onRenameNote}
              onMoveNote={onRequestMoveNote}
              onDeleteNote={onDeleteNote}
            />
          )}
        </div>
      )}
    </div>
  );
}
