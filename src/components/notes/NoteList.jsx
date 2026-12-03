import NoteItem from './NoteItem';
import { useLanguage } from '../../hooks/useLanguage';

export default function NoteList({
  notes,
  hasChildFolders = false,
  activeNoteId,
  isMobile = false,
  selectionMode = false,
  selectedNoteIds = null,
  onToggleSelectNote,
  onCtrlSelectNote,
  onSelectNote,
  onRenameNote,
  onMoveNote,
  onDeleteNote,
}) {
  const { t } = useLanguage();

  if (notes.length === 0) {
    if (hasChildFolders) return null;
    return (
      <p className="py-1 pl-3 text-[11px] italic text-neutral-400 dark:text-neutral-500">
        {t('note.empty')}
      </p>
    );
  }

  return (
    <div className="mt-0.5 space-y-0.5">
      {notes.map((note) => (
        <NoteItem
          key={note.id}
          note={note}
          isActive={note.id === activeNoteId}
          isMobile={isMobile}
          selectionMode={selectionMode}
          isSelected={Boolean(selectedNoteIds?.has(note.id))}
          onToggleSelect={onToggleSelectNote}
          onCtrlSelect={onCtrlSelectNote}
          onSelect={onSelectNote}
          onRename={onRenameNote}
          onMove={onMoveNote}
          onDelete={onDeleteNote}
        />
      ))}
    </div>
  );
}
