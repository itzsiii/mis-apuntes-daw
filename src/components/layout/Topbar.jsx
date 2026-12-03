import { Menu, PanelLeft } from 'lucide-react';
import SaveIndicator from '../ui/SaveIndicator';
import SearchBar from '../ui/SearchBar';
import ThemeToggle from '../ui/ThemeToggle';
import LanguageToggle from '../ui/LanguageToggle';
import { useLanguage } from '../../hooks/useLanguage';

export default function Topbar({
  sidebarOpen,
  onToggleSidebar,
  activeNote,
  saveStatus,
  userId,
  folders,
  onSelectSearchResult,
}) {
  const { t } = useLanguage();
  const toggleLabel = sidebarOpen ? t('sidebar.hide') : t('sidebar.show');

  return (
    <header className="flex h-13 shrink-0 items-center justify-between gap-2 border-b border-neutral-200 bg-white px-3 sm:px-4 dark:border-[#262A35] dark:bg-[#181B22]">
      {/* Izquierda: botón sidebar */}
      <div className="flex shrink-0 items-center">
        <button
          type="button"
          onClick={onToggleSidebar}
          title={toggleLabel}
          aria-label={toggleLabel}
          className="rounded-lg p-2 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
        >
          <Menu className="h-4 w-4 lg:hidden" />
          <PanelLeft className="hidden h-4 w-4 lg:block" />
        </button>
      </div>

      {/* Derecha: buscador, indicador guardado, idioma y tema */}
      <div className="flex flex-1 items-center justify-end gap-1.5 sm:gap-3">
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

        <LanguageToggle className="shrink-0" />
        <ThemeToggle className="shrink-0" />
      </div>
    </header>
  );
}
