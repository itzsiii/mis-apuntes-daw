import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  BookOpen,
  CalendarCheck2,
  CheckSquare,
  ChevronsLeft,
  ClipboardPaste,
  FileText,
  FolderInput,
  FolderPlus,
  Home,
  Loader2,
  LogOut,
  Plus,
  SquarePen,
  Trash2,
  X,
} from 'lucide-react';
import FolderList from '../folders/FolderList';
import { useLanguage } from '../../hooks/useLanguage';

const SIDEBAR_WIDTH_STORAGE_KEY = 'studynotes-sidebar-width';
const MIN_SIDEBAR_WIDTH = 240;
const MAX_SIDEBAR_WIDTH = 420;
const DEFAULT_SIDEBAR_WIDTH = 288;

function clampSidebarWidth(w) {
  const num = Number(w);
  if (!Number.isFinite(num)) return DEFAULT_SIDEBAR_WIDTH;
  return Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, Math.round(num)));
}

function loadSidebarWidth() {
  if (typeof window === 'undefined') return DEFAULT_SIDEBAR_WIDTH;
  try {
    const saved = window.localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY);
    return saved ? clampSidebarWidth(saved) : DEFAULT_SIDEBAR_WIDTH;
  } catch {
    return DEFAULT_SIDEBAR_WIDTH;
  }
}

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
  strictPrefs = {},
  onToggleStrictMode,
  activeView = 'home',
  todayDueCount = 0,
  onSelectHome,
  onSelectToday,
  onQuickNote,
  onToggleExpand,
  onExpandFolder,
  onSelectNote,
  onCreateFolder,
  onCreateSubfolder,
  onCreateUnitsBatch,
  onRenameFolder,
  onToggleSpaceType,
  onDeleteFolder,
  onRequestMoveFolder,
  onCreateNote,
  onRenameNote,
  onDeleteNote,
  onRequestMoveNote,
  onStudyFolderFlashcards,
  onStartFolderExam,
  onScanNotes,
  creatingFolderRequest,
  onClearCreateFolderRequest,
  selectionMode = false,
  selectedFolderIds = null,
  selectedNoteIds = null,
  bulkBusy = false,
  onToggleSelectionMode,
  onToggleSelectFolder,
  onToggleSelectNote,
  onCtrlSelectFolder,
  onCtrlSelectNote,
  onBulkMove,
  onBulkTrash,
  onCancelSelection,
  trashCount = 0,
  onOpenTrash,
  canExportZip = false,
  onExportZip,
}) {
  const { t } = useLanguage();
  const [addingFolder, setAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newSpaceType, setNewSpaceType] = useState('study');
  const [submittingFolder, setSubmittingFolder] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(loadSidebarWidth);
  const [isResizing, setIsResizing] = useState(false);

  const folderInputRef = useRef(null);
  const latestWidthRef = useRef(sidebarWidth);

  useEffect(() => {
    latestWidthRef.current = sidebarWidth;
  }, [sidebarWidth]);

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

  // Redimensionado por arrastre en escritorio (240px - 420px)
  const handleStartResize = (e) => {
    if (isMobile || !isOpen) return;
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = latestWidthRef.current;
    setIsResizing(true);
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';

    const handleMouseMove = (moveEvent) => {
      const next = clampSidebarWidth(startWidth + (moveEvent.clientX - startX));
      latestWidthRef.current = next;
      setSidebarWidth(next);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      try {
        window.localStorage.setItem(
          SIDEBAR_WIDTH_STORAGE_KEY,
          String(latestWidthRef.current)
        );
      } catch {
        // Ignorar errores de almacenamiento
      }
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const handleCreateFolderSubmit = async (e) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed || submittingFolder) return;

    setSubmittingFolder(true);
    try {
      const icon = newSpaceType === 'general' ? '📝' : '📚';
      await onCreateFolder(trimmed, icon, newSpaceType);
      setNewFolderName('');
      setNewSpaceType('study');
      setAddingFolder(false);
    } finally {
      setSubmittingFolder(false);
    }
  };

  const selectedCount =
    (selectedFolderIds?.size || 0) + (selectedNoteIds?.size || 0);
  const todayBadgeText = todayDueCount > 99 ? '99+' : String(todayDueCount);
  const isHomeView = activeView === 'home';
  const isTodayView = activeView === 'today';

  const sidebarContent = (
    <aside
      className={`relative flex h-full shrink-0 flex-col border-r border-neutral-200 bg-[#f7f7f5] dark:border-[#262A35] dark:bg-[#181B22] ${
        isMobile ? 'w-72' : 'w-full'
      }`}
    >
      {/* Cabecera */}
      <div className="flex h-13 shrink-0 items-center justify-between border-b border-neutral-200/80 px-3.5 dark:border-[#262A35]">
        <div className="flex items-center gap-2 overflow-hidden">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-neutral-900 text-white dark:bg-[#E4E4E7] dark:text-[#111318]">
            <BookOpen className="h-3.5 w-3.5" />
          </div>
          <span className="truncate text-sm font-semibold tracking-tight text-neutral-900 dark:text-[#E4E4E7]">
            {t('app.name')}
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          title={t('sidebar.hide')}
          aria-label={t('sidebar.hide')}
          className="rounded-md p-1.5 text-neutral-400 transition-colors hover:bg-neutral-200/70 hover:text-neutral-700 dark:hover:bg-[#222733] dark:hover:text-[#E4E4E7]"
        >
          {isMobile ? <X className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
        </button>
      </div>

      {/* Acciones rápidas: + Nota rápida, Inicio, Hoy e Importar / Pegar */}
      <div className="px-3 pt-3 pb-2">
        {onQuickNote && (
          <button
            type="button"
            onClick={() => onQuickNote()}
            className="mb-2 flex w-full items-center justify-center gap-2 rounded-lg bg-neutral-900 px-3 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-neutral-800 dark:bg-[#E4E4E7] dark:text-[#111318] dark:hover:bg-white"
          >
            <SquarePen className="h-3.5 w-3.5" />
            <span>{t('sidebar.quickNote')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onSelectHome?.()}
          className={`mb-1 flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
            isHomeView
              ? 'bg-neutral-900 text-white shadow-xs dark:bg-[#242936] dark:text-[#E4E4E7]'
              : 'text-neutral-700 hover:bg-neutral-200/60 dark:text-neutral-300 dark:hover:bg-[#222733]'
          }`}
        >
          <span className="flex items-center gap-2">
            <Home className="h-3.5 w-3.5" />
            <span>{t('sidebar.home')}</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectToday?.()}
          className={`mb-2 flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
            isTodayView
              ? 'bg-neutral-900 text-white shadow-xs dark:bg-[#242936] dark:text-[#E4E4E7]'
              : 'text-neutral-700 hover:bg-neutral-200/60 dark:text-neutral-300 dark:hover:bg-[#222733]'
          }`}
        >
          <span className="flex items-center gap-2">
            <CalendarCheck2 className="h-3.5 w-3.5" />
            <span>{t('sidebar.today')}</span>
          </span>
          {todayDueCount > 0 && (
            <span
              title={t('sidebar.todayBadgeTitle', { count: todayDueCount })}
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                isTodayView
                  ? 'bg-emerald-500 text-white dark:bg-emerald-500 dark:text-[#111318]'
                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
              }`}
            >
              {todayBadgeText}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onScanNotes?.(null)}
          className="mb-3 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-neutral-300 bg-white/60 px-3 py-2 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-white dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7] dark:hover:border-slate-500 dark:hover:bg-[#151820]"
        >
          <ClipboardPaste className="h-3.5 w-3.5" />
          <span>{t('sidebar.scan')}</span>
        </button>

        <div className="flex items-center justify-between px-1 pb-1.5">
          <span className="text-[11px] font-semibold tracking-wider text-neutral-400 uppercase dark:text-neutral-500">
            {t('sidebar.modules')}
          </span>
          <div className="flex items-center gap-1">
            {onToggleSelectionMode && (
              <button
                type="button"
                onClick={onToggleSelectionMode}
                title={
                  selectionMode
                    ? t('sidebar.selectModeExit')
                    : t('sidebar.selectMode')
                }
                aria-label={
                  selectionMode
                    ? t('sidebar.selectModeExit')
                    : t('sidebar.selectMode')
                }
                aria-pressed={selectionMode}
                className={`rounded-md p-1 transition-colors ${
                  selectionMode
                    ? 'bg-blue-600 text-white dark:bg-blue-500'
                    : 'text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-[#222733] dark:hover:text-[#E4E4E7]'
                }`}
              >
                <CheckSquare className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              disabled={submittingFolder}
              onClick={() => setAddingFolder((prev) => !prev)}
              title={t('sidebar.newFolderTitle')}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-neutral-600 transition-colors hover:bg-neutral-200/70 hover:text-neutral-900 disabled:opacity-50 dark:text-neutral-400 dark:hover:bg-[#222733] dark:hover:text-[#E4E4E7]"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>{t('sidebar.newFolder')}</span>
            </button>
          </div>
        </div>

        {addingFolder && (
          <form onSubmit={handleCreateFolderSubmit} className="mb-2 space-y-1.5 rounded-lg border border-neutral-200/80 bg-white/70 p-2 dark:border-[#2A303E] dark:bg-[#13161D]">
            <div className="flex items-center gap-1">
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
                placeholder={t('sidebar.folderPlaceholder')}
                className="min-w-0 flex-1 rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-xs text-neutral-900 placeholder-neutral-400 focus:border-neutral-500 focus:outline-none dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7]"
              />
              <button
                type="submit"
                disabled={submittingFolder || !newFolderName.trim()}
                className="rounded-md bg-neutral-900 p-1.5 text-white transition-colors hover:bg-neutral-800 disabled:opacity-50 dark:bg-[#E4E4E7] dark:text-[#111318]"
                aria-label={t('sidebar.confirmFolder')}
              >
                {submittingFolder ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-md bg-neutral-100 p-0.5 text-[11px] dark:bg-[#111318]">
              <button
                type="button"
                onClick={() => setNewSpaceType('study')}
                className={`inline-flex items-center justify-center gap-1 rounded py-1 font-medium transition-colors ${
                  newSpaceType === 'study'
                    ? 'bg-white text-neutral-900 shadow-2xs dark:bg-[#242936] dark:text-[#E4E4E7]'
                    : 'text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-[#E4E4E7]'
                }`}
              >
                <BookOpen className="h-3 w-3" />
                <span>{t('sidebar.spaceTypeStudy')}</span>
              </button>
              <button
                type="button"
                onClick={() => setNewSpaceType('general')}
                className={`inline-flex items-center justify-center gap-1 rounded py-1 font-medium transition-colors ${
                  newSpaceType === 'general'
                    ? 'bg-white text-neutral-900 shadow-2xs dark:bg-[#242936] dark:text-[#E4E4E7]'
                    : 'text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-[#E4E4E7]'
                }`}
              >
                <FileText className="h-3 w-3" />
                <span>{t('sidebar.spaceTypeGeneral')}</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Lista de carpetas y apuntes */}
      <nav className="flex-1 overflow-y-auto px-2 pb-4">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-neutral-400">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t('sidebar.loading')}
          </div>
        ) : (
          <FolderList
            folders={folders}
            notes={notes}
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
            onStudyFolderFlashcards={(folder) => {
              onStudyFolderFlashcards?.(folder);
              if (isMobile) onClose?.();
            }}
            onStartFolderExam={(folder) => {
              onStartFolderExam?.(folder);
              if (isMobile) onClose?.();
            }}
            onScanNotes={(folderId) => {
              onScanNotes?.(folderId);
              if (isMobile) onClose?.();
            }}
          />
        )}
      </nav>

      {/* Barra contextual de acciones en lote */}
      {selectionMode && (
        <div className="shrink-0 border-t border-blue-200/80 bg-blue-50/75 px-3 py-2 dark:border-blue-900/50 dark:bg-[#141C2B]">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-blue-900 dark:text-blue-200">
              {t('bulk.selectedCount', { count: selectedCount })}
            </span>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={onCancelSelection}
              className="rounded px-1.5 py-0.5 text-[11px] font-medium text-neutral-600 hover:bg-white/70 disabled:opacity-50 dark:text-neutral-300 dark:hover:bg-[#222733]"
            >
              {t('bulk.cancel')}
            </button>
          </div>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={selectedCount === 0 || bulkBusy}
              onClick={onBulkMove}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#2E3442] dark:bg-[#181B22] dark:text-[#E4E4E7] dark:hover:bg-[#222733]"
            >
              {bulkBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FolderInput className="h-3.5 w-3.5" />
              )}
              <span>{t('bulk.move')}</span>
            </button>
            <button
              type="button"
              disabled={selectedCount === 0 || bulkBusy}
              onClick={onBulkTrash}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-950/80"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t('bulk.trash')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Pie con Exportar copia (.zip) + Papelera + Sesión de usuario */}
      <div className="shrink-0 space-y-1.5 border-t border-neutral-200/80 p-3 dark:border-[#262A35]">
        {onExportZip && (
          <button
            type="button"
            disabled={!canExportZip}
            onClick={() => {
              onExportZip();
              if (isMobile) onClose?.();
            }}
            title={t('sidebar.exportZipTitle')}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-200/60 hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-45 dark:text-neutral-400 dark:hover:bg-[#222733] dark:hover:text-[#E4E4E7]"
          >
            <span className="flex items-center gap-2">
              <Archive className="h-3.5 w-3.5" />
              <span>{t('sidebar.exportZip')}</span>
            </span>
          </button>
        )}

        {onOpenTrash && (
          <button
            type="button"
            onClick={() => {
              onOpenTrash();
              if (isMobile) onClose?.();
            }}
            aria-label={t('sidebar.trashAria', { count: trashCount })}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-200/60 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-[#222733] dark:hover:text-[#E4E4E7]"
          >
            <span className="flex items-center gap-2">
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t('sidebar.trash')}</span>
            </span>
            {trashCount > 0 && (
              <span className="rounded-full bg-neutral-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-700 dark:bg-[#262A35] dark:text-neutral-300">
                {trashCount > 99 ? '99+' : trashCount}
              </span>
            )}
          </button>
        )}

        <div className="flex items-center justify-between gap-2 rounded-lg bg-neutral-200/50 px-2.5 py-2 dark:bg-[#111318]">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-neutral-800 dark:text-[#E4E4E7]">
              {userEmail}
            </p>
            <p className="text-[10px] text-neutral-500 dark:text-neutral-400">
              {t('sidebar.privateSession')}
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            title={t('sidebar.signOutTitle')}
            aria-label={t('sidebar.signOutTitle')}
            className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-300/60 hover:text-red-600 dark:text-neutral-400 dark:hover:bg-[#222733] dark:hover:text-red-400"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{t('sidebar.signOut')}</span>
          </button>
        </div>
      </div>

      {/* Borde arrastrable para ajustar ancho en escritorio */}
      {isOpen && !isMobile && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={t('sidebar.resizeHandle')}
          title={t('sidebar.resizeHandle')}
          onMouseDown={handleStartResize}
          className={`absolute top-0 right-0 z-20 hidden h-full w-1.5 cursor-col-resize transition-colors lg:block ${
            isResizing
              ? 'bg-blue-500/60'
              : 'hover:bg-neutral-300/80 dark:hover:bg-[#3A4154]'
          }`}
        />
      )}
    </aside>
  );

  // Versión móvil: Drawer con backdrop
  if (isMobile) {
    return (
      <>
        {isOpen && (
          <div
            className="fixed inset-0 z-30 bg-[#0B0D12]/50 backdrop-blur-[1px] transition-opacity lg:hidden"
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

  // Versión escritorio: colapsable con transición (desactivada mientras se arrastra)
  return (
    <div
      aria-hidden={!isOpen}
      inert={!isOpen}
      style={{ width: isOpen ? `${sidebarWidth}px` : '0px' }}
      className={`hidden h-full shrink-0 overflow-hidden lg:block ${
        isResizing ? '' : 'transition-[width] duration-200 ease-out'
      }`}
    >
      {sidebarContent}
    </div>
  );
}
