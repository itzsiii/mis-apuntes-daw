import FolderItem from './FolderItem';

export default function FolderList({
  folders,
  notes,
  expandedFolders,
  activeNoteId,
  onToggleExpand,
  onSelectNote,
  onCreateNote,
  onRenameFolder,
  onDeleteFolder,
  onRenameNote,
  onDeleteNote,
  onStudyFolderFlashcards,
}) {
  if (folders.length === 0) {
    return (
      <div className="px-3 py-6 text-center text-xs text-neutral-400 dark:text-neutral-500">
        No tienes carpetas aún. Crea una arriba para comenzar.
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
            onToggleExpand={onToggleExpand}
            onSelectNote={onSelectNote}
            onCreateNote={onCreateNote}
            onRenameFolder={onRenameFolder}
            onDeleteFolder={onDeleteFolder}
            onRenameNote={onRenameNote}
            onDeleteNote={onDeleteNote}
            onStudyFolderFlashcards={onStudyFolderFlashcards}
          />
        );
      })}
    </div>
  );
}
