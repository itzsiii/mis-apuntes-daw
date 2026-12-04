import { useCallback, useMemo, useState } from 'react';
import FolderItem from './FolderItem';
import { useLanguage } from '../../hooks/useLanguage';
import { buildFolderTree } from '../../utils/folderTree';

const SORT_STORAGE_KEY = 'daw-notes-folder-sort';

function loadSortPrefs() {
  try {
    const raw = localStorage.getItem(SORT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export default function FolderList({
  folders,
  notes,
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
  const [sortPrefs, setSortPrefs] = useState(loadSortPrefs);

  const handleChangeSort = useCallback((folderId, mode) => {
    setSortPrefs((prev) => {
      const next = { ...prev, [folderId]: mode };
      try {
        localStorage.setItem(SORT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignorar errores de almacenamiento
      }
      return next;
    });
  }, []);

  const folderTree = useMemo(() => buildFolderTree(folders), [folders]);

  if (folderTree.length === 0) {
    return (
      <div className="px-3 py-6 text-center text-xs text-neutral-400 dark:text-neutral-500">
        {t('folder.none')}
      </div>
    );
  }

  return (
    <div className="space-y-0.5">
      {folderTree.map((rootNode) => (
        <FolderItem
          key={rootNode.id}
          node={rootNode}
          allFolders={folders}
          allNotes={notes}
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
          onChangeSort={handleChangeSort}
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
    </div>
  );
}
