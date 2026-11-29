import { useEffect, useRef, useState } from 'react';
import { FileText, Pencil, Trash2 } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';

export default function NoteItem({
  note,
  isActive,
  onSelect,
  onRename,
  onDelete,
}) {
  const { t, formatDate } = useLanguage();
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(note.title);
  const inputRef = useRef(null);

  const displayTitle = note.title || t('common.untitled');
  const dateLabel = formatDate(note.note_date || note.created_at, 'short');

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const startEditing = () => {
    setDraftTitle(note.title);
    setEditing(true);
  };

  const commitRename = async () => {
    setEditing(false);
    const trimmed = draftTitle.trim();
    if (!trimmed || trimmed === note.title) {
      setDraftTitle(note.title);
      return;
    }
    try {
      await onRename(note.id, trimmed);
    } catch {
      setDraftTitle(note.title);
    }
  };

  if (editing) {
    return (
      <div className="px-2 py-0.5">
        <input
          ref={inputRef}
          id={`rename-note-${note.id}`}
          name="noteTitle"
          type="text"
          value={draftTitle}
          onChange={(e) => setDraftTitle(e.target.value)}
          onBlur={commitRename}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitRename();
            if (e.key === 'Escape') {
              setDraftTitle(note.title);
              setEditing(false);
            }
          }}
          className="w-full rounded-md border border-neutral-300 bg-white px-2 py-1 text-xs text-neutral-900 focus:border-neutral-500 focus:outline-none dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100"
        />
      </div>
    );
  }

  return (
    <div
      className={`group flex items-center justify-between rounded-md px-2 py-1.5 text-xs transition-colors ${
        isActive
          ? 'bg-neutral-200/80 font-medium text-neutral-950 dark:bg-neutral-800 dark:text-neutral-50'
          : 'text-neutral-600 hover:bg-neutral-200/45 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800/60 dark:hover:text-neutral-100'
      }`}
    >
      <button
        type="button"
        onClick={() => onSelect(note)}
        onDoubleClick={startEditing}
        className="flex min-w-0 flex-1 items-center gap-2 text-left"
      >
        <FileText
          className={`h-3.5 w-3.5 shrink-0 ${
            isActive
              ? 'text-neutral-800 dark:text-neutral-200'
              : 'text-neutral-400 dark:text-neutral-500'
          }`}
        />
        <span className="min-w-0">
          <span className="block truncate">{displayTitle}</span>
          {dateLabel && (
            <span className="block truncate text-[10px] font-normal text-neutral-400 dark:text-neutral-500">
              {dateLabel}
            </span>
          )}
        </span>
      </button>

      <div className="ml-1 flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            startEditing();
          }}
          title={t('note.rename')}
          aria-label={t('note.rename')}
          className="rounded p-1 text-neutral-400 hover:bg-neutral-300/60 hover:text-neutral-800 dark:hover:bg-neutral-700 dark:hover:text-neutral-200"
        >
          <Pencil className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(note);
          }}
          title={t('note.delete')}
          aria-label={t('note.delete')}
          className="rounded p-1 text-neutral-400 hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-950/60 dark:hover:text-red-400"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
