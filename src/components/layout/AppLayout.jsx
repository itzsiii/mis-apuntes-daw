import { useEffect, useState } from 'react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

/**
 * Layout principal. El estado de apertura de la barra lateral lo controla el padre
 * (`sidebarOpen` / `onSidebarOpenChange`); cuando `focusMode` está activo, oculta
 * temporalmente barra lateral y barra superior.
 */
export default function AppLayout({
  sidebarOpen,
  onSidebarOpenChange,
  focusMode = false,
  sidebarProps,
  topbarProps,
  children,
}) {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );

  useEffect(() => {
    const media = window.matchMedia('(max-width: 1023px)');
    const handleChange = (e) => {
      setIsMobile(e.matches);
      onSidebarOpenChange(!e.matches);
    };
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, [onSidebarOpenChange]);

  const handleSelectNote = (note) => {
    sidebarProps.onSelectNote(note);
    if (isMobile) onSidebarOpenChange(false);
  };

  const handleSelectHome = () => {
    sidebarProps.onSelectHome?.();
    if (isMobile) onSidebarOpenChange(false);
  };

  const handleSelectToday = () => {
    sidebarProps.onSelectToday?.();
    if (isMobile) onSidebarOpenChange(false);
  };

  const handleQuickNote = () => {
    sidebarProps.onQuickNote?.();
    if (isMobile) onSidebarOpenChange(false);
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-white text-neutral-900 dark:bg-[#111318] dark:text-[#E4E4E7]">
      {!focusMode && (
        <Sidebar
          {...sidebarProps}
          isOpen={sidebarOpen}
          isMobile={isMobile}
          onClose={() => onSidebarOpenChange(false)}
          onSelectNote={handleSelectNote}
          onSelectHome={handleSelectHome}
          onSelectToday={handleSelectToday}
          onQuickNote={handleQuickNote}
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {!focusMode && (
          <Topbar
            {...topbarProps}
            sidebarOpen={sidebarOpen}
            onToggleSidebar={() => onSidebarOpenChange(!sidebarOpen)}
            onSelectSearchResult={handleSelectNote}
          />
        )}
        <main className="min-h-0 flex-1 overflow-hidden">{children}</main>
      </div>
    </div>
  );
}
