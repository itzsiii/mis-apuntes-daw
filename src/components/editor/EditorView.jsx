import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Columns2, Download, Pencil } from 'lucide-react';
import MarkdownEditor from './MarkdownEditor';
import MarkdownPreview from './MarkdownPreview';
import { downloadMarkdownFile } from '../../utils/download';
import { parseFlashcardsFromContent } from '../../utils/parseFlashcards';

export default function EditorView({
  note,
  onChangeTitle,
  onChangeContent,
  onOpenFlashcards,
  onStudyCsvBlock,
}) {
  // En pantallas grandes empieza en vista dividida; en móvil en modo solo lectura para estudiar cómodo
  const [viewMode, setViewMode] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 1024 ? 'preview' : 'split'
  );

  useEffect(() => {
    const media = window.matchMedia('(max-width: 1023px)');
    const handleResize = (e) => {
      if (e.matches) {
        setViewMode((prev) => (prev === 'split' ? 'preview' : prev));
      }
    };
    media.addEventListener('change', handleResize);
    return () => media.removeEventListener('change', handleResize);
  }, []);

  const previewScrollRef = useRef(null);
  const titleInputRef = useRef(null);

  // Al cambiar de nota, subir scroll al inicio de la vista previa
  useEffect(() => {
    if (previewScrollRef.current) {
      previewScrollRef.current.scrollTop = 0;
    }
  }, [note?.id]);

  const handleEditorScroll = (e) => {
    if (viewMode !== 'split' || !previewScrollRef.current) return;
    const editorEl = e.target;
    const maxEditorScroll = editorEl.scrollHeight - editorEl.clientHeight;
    if (maxEditorScroll <= 0) return;

    const ratio = editorEl.scrollTop / maxEditorScroll;
    const previewEl = previewScrollRef.current;
    const maxPreviewScroll = previewEl.scrollHeight - previewEl.clientHeight;
    previewEl.scrollTop = ratio * maxPreviewScroll;
  };

  const formattedDate = note?.updated_at
    ? new Date(note.updated_at).toLocaleString('es-ES', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const isReadOnly = viewMode === 'preview';

  const noteCards = useMemo(
    () => parseFlashcardsFromContent(note?.content || '', note),
    [note]
  );

  const pendingCardsCount = useMemo(() => {
    const stats = note?.flashcard_stats || {};
    return noteCards.filter((card) => stats[card.id] !== 'mastered').length;
  }, [noteCards, note]);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-white dark:bg-[#191919]">
      {/* Barra de herramientas del editor */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-neutral-200/80 px-4 py-2 sm:px-6 dark:border-neutral-800">
        {/* Modos de visualización */}
        <div className="inline-flex items-center rounded-lg bg-neutral-100 p-0.5 text-xs dark:bg-neutral-800/80">
          <button
            type="button"
            onClick={() => setViewMode('edit')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors ${
              viewMode === 'edit'
                ? 'bg-white text-neutral-900 shadow-xs dark:bg-neutral-700 dark:text-neutral-100'
                : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
            }`}
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Editar</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('split')}
            className={`hidden items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors lg:inline-flex ${
              viewMode === 'split'
                ? 'bg-white text-neutral-900 shadow-xs dark:bg-neutral-700 dark:text-neutral-100'
                : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            <span>Dividida</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('preview')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors ${
              viewMode === 'preview'
                ? 'bg-white text-neutral-900 shadow-xs dark:bg-neutral-700 dark:text-neutral-100'
                : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Solo lectura</span>
          </button>
        </div>

        {/* Acciones derechas */}
        <div className="flex flex-wrap items-center gap-2">
          {formattedDate && (
            <span className="hidden text-[11px] text-neutral-400 sm:inline dark:text-neutral-500">
              Editado {formattedDate}
            </span>
          )}

          {noteCards.length > 0 && onOpenFlashcards && (
            <button
              type="button"
              onClick={onOpenFlashcards}
              title={
                pendingCardsCount === 0
                  ? 'Todas las tarjetas dominadas — clic para repasar'
                  : `${pendingCardsCount} tarjetas por dominar`
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70"
            >
              <span>🎴 Flashcards ({noteCards.length})</span>
              {pendingCardsCount < noteCards.length && (
                <span className="rounded bg-emerald-600/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                  {pendingCardsCount === 0
                    ? '✓'
                    : `${pendingCardsCount} pend.`}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => downloadMarkdownFile(note.title, note.content)}
            title="Descargar apunte como archivo .md"
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Descargar .md</span>
          </button>
        </div>
      </div>

      {/* Título editable estilo Notion */}
      <div className="shrink-0 border-b border-neutral-100 px-4 pt-5 pb-3 sm:px-8 dark:border-neutral-800/70">
        <div className={isReadOnly ? 'mx-auto max-w-3xl' : ''}>
          {isReadOnly ? (
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl dark:text-neutral-50">
              {note.title || 'Sin título'}
            </h1>
          ) : (
            <input
              ref={titleInputRef}
              id="note-title-input"
              name="noteTitle"
              type="text"
              value={note.title ?? ''}
              onChange={(e) => onChangeTitle(e.target.value)}
              placeholder="Título del apunte..."
              aria-label="Título del apunte"
              className="w-full border-0 bg-transparent text-2xl font-bold tracking-tight text-neutral-900 placeholder-neutral-300 focus:outline-none sm:text-3xl dark:text-neutral-50 dark:placeholder-neutral-700"
            />
          )}
        </div>
      </div>

      {/* Área principal: Split / Editar / Solo lectura */}
      <div className="min-h-0 flex-1 overflow-hidden">
        {viewMode === 'edit' && (
          <div className="h-full overflow-y-auto px-4 py-5 sm:px-8">
            <MarkdownEditor
              value={note.content ?? ''}
              onChange={onChangeContent}
            />
          </div>
        )}

        {viewMode === 'preview' && (
          <div
            ref={previewScrollRef}
            className="h-full overflow-y-auto px-4 py-6 sm:px-8"
          >
            <div className="mx-auto max-w-3xl pb-16">
              <MarkdownPreview
                content={note.content ?? ''}
                onStudyCsvBlock={onStudyCsvBlock}
              />
            </div>
          </div>
        )}

        {viewMode === 'split' && (
          <div className="grid h-full grid-cols-1 grid-rows-2 divide-y divide-neutral-200 lg:grid-cols-2 lg:grid-rows-1 lg:divide-x lg:divide-y-0 dark:divide-neutral-800">
            {/* Panel izquierdo: Editor */}
            <div className="min-h-0 overflow-hidden bg-[#fbfbfa] px-4 py-4 sm:px-6 dark:bg-[#161616]">
              <MarkdownEditor
                value={note.content ?? ''}
                onChange={onChangeContent}
                onScroll={handleEditorScroll}
              />
            </div>

            {/* Panel derecho: Vista previa */}
            <div
              ref={previewScrollRef}
              className="min-h-0 overflow-y-auto px-5 py-5 sm:px-8"
            >
              <div className="pb-16">
                <MarkdownPreview
                  content={note.content ?? ''}
                  onStudyCsvBlock={onStudyCsvBlock}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
