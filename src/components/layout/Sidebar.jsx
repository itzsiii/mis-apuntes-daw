import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronsLeft,
  FolderPlus,
  Loader2,
  LogOut,
  Plus,
  X,
} from 'lucide-react';
import FolderList from '../folders/FolderList';

export default function Sidebar({
  isOpen,
  isMobile,
  onClose,
  userEmail,
  onSignOut,
  folders,
  notes,
  loading,
  expandedFolders,
  activeNoteId,
  onToggleExpand,
  onSelectNote,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onCreateNote,
  onRenameNote,
  onDeleteNote,
  onStudyFolderFlashcards,
  creatingFolderRequest,
  onClearCreateFolderRequest,
}) {
  const [addingFolder, setAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [submittingFolder, setSubmittingFolder] = useState(false);
  const folderInputRef = useRef(null);

  useEffect(() => {
    if (creatingFolderRequest) {
      setAddingFolder(true);
      onClearCreateFolderRequest?.();
    }
  }, [creatingFolderRequest, onClearCreateFolderRequest]);

  useEffect(() => {
    if (addingFolder) {
      folderInputRef.current?.focus();
    }
  }, [addingFolder]);

  const handleCreateFolderSubmit = async (e) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed || submittingFolder) return;

    setSubmittingFolder(true);
    try {
      await onCreateFolder(trimmed);
      setNewFolderName('');
      setAddingFolder(false);
    } finally {
      setSubmittingFolder(false);
    }
  };

  const sidebarContent = (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-neutral-200 bg-[#f7f7f5] dark:border-neutral-800 dark:bg-[#202020]">
      {/* Cabecera */}
      <div className="flex h-13 shrink-0 items-center justify-between border-b border-neutral-200/80 px-3.5 dark:border-neutral-800">
        <div className="flex items-center gap-2 overflow-hidden">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900">
            <BookOpen className="h-3.5 w-3.5" />
          </div>
          <span className="truncate text-sm font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            Apuntes 1º DAW
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          title="Ocultar barra lateral"
          aria-label="Ocultar barra lateral"
          className="rounded-md p-1.5 text-neutral-400 transition-colors hover:bg-neutral-200/70 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
        >
          {isMobile ? <X className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
        </button>
      </div>

      {/* Acción rápida: nueva carpeta */}
      <div className="px-3 pt-3 pb-2">
        <div className="flex items-center justify-between px-1 pb-1.5">
          <span className="text-[11px] font-semibold tracking-wider text-neutral-400 uppercase dark:text-neutral-500">
            Módulos
          </span>
          <button
            type="button"
            onClick={() => setAddingFolder((prev) => !prev)}
            title="Nueva carpeta"
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-neutral-600 transition-colors hover:bg-neutral-200/70 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            <span>Nueva</span>
          </button>
        </div>

        {addingFolder && (
          <form onSubmit={handleCreateFolderSubmit} className="mb-2 flex items-center gap-1">
            <input
              ref={folderInputRef}
              id="new-folder-input"
              name="newFolderName"
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setAddingFolder(false);
                  setNewFolderName('');
                }
              }}
              placeholder="Nombre de carpeta..."
              className="min-w-0 flex-1 rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-xs text-neutral-900 placeholder-neutral-400 focus:border-neutral-500 focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
            />
            <button
              type="submit"
              disabled={submittingFolder || !newFolderName.trim()}
              className="rounded-md bg-neutral-900 p-1.5 text-white transition-colors hover:bg-neutral-800 disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900"
              aria-label="Confirmar carpeta"
            >
              {submittingFolder ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
            </button>
          </form>
        )}
      </div>

      {/* Lista de carpetas y apuntes */}
      <nav className="flex-1 overflow-y-auto px-2.5 pb-4">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-neutral-400">
            <Loader2 className="h-4 w-4 animate-spin" />
            Cargando apuntes...
          </div>
        ) : (
          <FolderList
            folders={folders}
            notes={notes}
            expandedFolders={expandedFolders}
            activeNoteId={activeNoteId}
            onToggleExpand={onToggleExpand}
            onSelectNote={onSelectNote}
            onCreateNote={onCreateNote}
            onRenameFolder={onRenameFolder}
            onDeleteFolder={onDeleteFolder}
            onRenameNote={onRenameNote}
            onDeleteNote={onDeleteNote}
            onStudyFolderFlashcards={(folder) => {
              onStudyFolderFlashcards?.(folder);
              if (isMobile) onClose?.();
            }}
          />
        )}
      </nav>

      {/* Pie con usuario y botón cerrar sesión */}
      <div className="shrink-0 border-t border-neutral-200/80 p-3 dark:border-neutral-800">
        <div className="flex items-center justify-between gap-2 rounded-lg bg-neutral-200/50 px-2.5 py-2 dark:bg-neutral-800/60">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-neutral-800 dark:text-neutral-200">
              {userEmail}
            </p>
            <p className="text-[10px] text-neutral-500 dark:text-neutral-400">
              Sesión privada
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-300/60 hover:text-red-600 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-red-400"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Salir</span>
          </button>
        </div>
      </div>
    </aside>
  );

  // Versión móvil: Drawer con backdrop
  if (isMobile) {
    return (
      <>
        {isOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[1px] transition-opacity lg:hidden"
            onClick={onClose}
            aria-hidden="true"
          />
        )}
        <div
          aria-hidden={!isOpen}
          inert={!isOpen}
          className={`fixed inset-y-0 left-0 z-40 transform transition-transform duration-200 ease-out lg:hidden ${
            isOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {sidebarContent}
        </div>
      </>
    );
  }

  // Versión escritorio: colapsable con transición
  return (
    <div
      aria-hidden={!isOpen}
      inert={!isOpen}
      className={`hidden h-full shrink-0 overflow-hidden transition-[width] duration-200 ease-out lg:block ${
        isOpen ? 'w-72' : 'w-0'
      }`}
    >
      {sidebarContent}
    </div>
  );
}
