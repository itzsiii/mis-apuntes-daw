import { useCallback, useState } from 'react';
import FolderItem from './FolderItem';
import { useLanguage } from '../../hooks/useLanguage';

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
  strictPrefs = {},
  onToggleStrictMode,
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

  if (folders.length === 0) {
    return (
      <div className="px-3 py-6 text-center text-xs text-neutral-400 dark:text-neutral-500">
        {t('folder.none')}
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {folders.map((folder) => {
        const folderNotes = notes.filter((n) => n.folder_id === folder.id);
        return (
          <FolderItem
            key={folder.id}
            folder={folder}
            notes={folderNotes}
            isExpanded={expandedFolders.has(folder.id)}
            activeNoteId={activeNoteId}
            strictMode={Boolean(strictPrefs?.[folder.id])}
            onToggleStrictMode={onToggleStrictMode}
            sortMode={sortPrefs[folder.id] || 'manual'}
            onChangeSort={handleChangeSort}
            onToggleExpand={onToggleExpand}
            onSelectNote={onSelectNote}
            onCreateNote={onCreateNote}
            onRenameFolder={onRenameFolder}
            onDeleteFolder={onDeleteFolder}
            onRenameNote={onRenameNote}
            onDeleteNote={onDeleteNote}
            onStudyFolderFlashcards={onStudyFolderFlashcards}
            onStartFolderExam={onStartFolderExam}
            onScanNotes={onScanNotes}
          />
        );
      })}
    </div>
  );
}
