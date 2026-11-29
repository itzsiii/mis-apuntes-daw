import { useEffect, useState } from 'react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

/**
 * Layout principal. El estado de apertura de la barra lateral lo controla el padre
 * (`sidebarOpen` / `onSidebarOpenChange`); aquí solo se detecta el modo móvil.
 */
export default function AppLayout({
  sidebarOpen,
  onSidebarOpenChange,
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

  return (
    <div className="flex h-screen w-full overflow-hidden bg-white text-neutral-900 dark:bg-[#191919] dark:text-neutral-100">
      <Sidebar
        {...sidebarProps}
        isOpen={sidebarOpen}
        isMobile={isMobile}
        onClose={() => onSidebarOpenChange(false)}
        onSelectNote={handleSelectNote}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Topbar
          {...topbarProps}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => onSidebarOpenChange(!sidebarOpen)}
          onSelectSearchResult={handleSelectNote}
        />
        <main className="min-h-0 flex-1 overflow-hidden">{children}</main>
      </div>
    </div>
  );
}
