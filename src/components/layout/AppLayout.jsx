import { useEffect, useState } from 'react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

export default function AppLayout({
  userEmail,
  userId,
  onSignOut,
  folders,
  notes,
  loadingData,
  expandedFolders,
  activeNote,
  activeFolderName,
  saveStatus,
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
  sidebarOpenExternal,
  onSidebarOpenChange,
  children,
}) {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [internalOpen, setInternalOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  const sidebarOpen =
    sidebarOpenExternal !== undefined ? sidebarOpenExternal : internalOpen;

  const setSidebarOpen = (valueOrUpdater) => {
    const next =
      typeof valueOrUpdater === 'function'
        ? valueOrUpdater(sidebarOpen)
        : valueOrUpdater;
    setInternalOpen(next);
    onSidebarOpenChange?.(next);
  };

  useEffect(() => {
    const media = window.matchMedia('(max-width: 1023px)');
    const handleChange = (e) => {
      setIsMobile(e.matches);
      setSidebarOpen(!e.matches);
    };
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectNote = (note) => {
    onSelectNote(note);
    if (isMobile) {
      setSidebarOpen(false);
    }
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-white text-neutral-900 dark:bg-[#191919] dark:text-neutral-100">
      <Sidebar
        isOpen={sidebarOpen}
        isMobile={isMobile}
        onClose={() => setSidebarOpen(false)}
        userEmail={userEmail}
        onSignOut={onSignOut}
        folders={folders}
        notes={notes}
        loading={loadingData}
        expandedFolders={expandedFolders}
        activeNoteId={activeNote?.id}
        onToggleExpand={onToggleExpand}
        onSelectNote={handleSelectNote}
        onCreateFolder={onCreateFolder}
        onRenameFolder={onRenameFolder}
        onDeleteFolder={onDeleteFolder}
        onCreateNote={onCreateNote}
        onRenameNote={onRenameNote}
        onDeleteNote={onDeleteNote}
        onStudyFolderFlashcards={onStudyFolderFlashcards}
        creatingFolderRequest={creatingFolderRequest}
        onClearCreateFolderRequest={onClearCreateFolderRequest}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Topbar
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          activeNote={activeNote}
          activeFolderName={activeFolderName}
          saveStatus={saveStatus}
          userId={userId}
          folders={folders}
          onSelectSearchResult={handleSelectNote}
        />
        <main className="min-h-0 flex-1 overflow-hidden">{children}</main>
      </div>
    </div>
  );
}
