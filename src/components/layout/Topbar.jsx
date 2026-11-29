import { Menu, PanelLeft } from 'lucide-react';
import SaveIndicator from '../ui/SaveIndicator';
import SearchBar from '../ui/SearchBar';
import ThemeToggle from '../ui/ThemeToggle';

export default function Topbar({
  sidebarOpen,
  onToggleSidebar,
  activeNote,
  activeFolderName,
  saveStatus,
  userId,
  folders,
  onSelectSearchResult,
}) {
  return (
    <header className="flex h-13 shrink-0 items-center justify-between gap-2 border-b border-neutral-200 bg-white px-3 sm:px-4 dark:border-neutral-800 dark:bg-[#191919]">
      {/* Izquierda: botón sidebar + breadcrumb */}
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onToggleSidebar}
          title={sidebarOpen ? 'Ocultar barra lateral' : 'Mostrar barra lateral'}
          aria-label={sidebarOpen ? 'Ocultar barra lateral' : 'Mostrar barra lateral'}
          className="rounded-lg p-2 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
        >
          <Menu className="h-4 w-4 lg:hidden" />
          <PanelLeft className="hidden h-4 w-4 lg:block" />
        </button>

        {activeNote && (
          <div className="hidden min-w-0 items-center gap-1.5 text-xs text-neutral-500 md:flex dark:text-neutral-400">
            {activeFolderName && (
              <>
                <span className="max-w-[140px] truncate">{activeFolderName}</span>
                <span className="text-neutral-300 dark:text-neutral-700">/</span>
              </>
            )}
            <span className="max-w-[200px] truncate font-medium text-neutral-800 dark:text-neutral-200">
              {activeNote.title || 'Sin título'}
            </span>
          </div>
        )}
      </div>

      {/* Centro/Derecha: buscador, indicador guardado, tema */}
      <div className="flex flex-1 items-center justify-end gap-2 sm:gap-3">
        <SearchBar
          userId={userId}
          folders={folders}
          onSelectNote={onSelectSearchResult}
        />

        {activeNote && (
          <div className="shrink-0">
            <SaveIndicator status={saveStatus} />
          </div>
        )}

        <ThemeToggle className="shrink-0" />
      </div>
    </header>
  );
}
