import NoteItem from './NoteItem';

export default function NoteList({
  notes,
  activeNoteId,
  onSelectNote,
  onRenameNote,
  onDeleteNote,
}) {
  if (notes.length === 0) {
    return (
      <p className="py-1.5 pl-6 text-[11px] italic text-neutral-400 dark:text-neutral-500">
        Sin apuntes todavía
      </p>
    );
  }

  return (
    <div className="mt-0.5 space-y-0.5 pl-3">
      {notes.map((note) => (
        <NoteItem
          key={note.id}
          note={note}
          isActive={note.id === activeNoteId}
          onSelect={onSelectNote}
          onRename={onRenameNote}
          onDelete={onDeleteNote}
        />
      ))}
    </div>
  );
}
