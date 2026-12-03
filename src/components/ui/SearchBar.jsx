import { useEffect, useRef, useState } from 'react';
import { FileText, Folder, Loader2, Search, X } from 'lucide-react';
import { useSearch } from '../../hooks/useSearch';
import { useLanguage } from '../../hooks/useLanguage';
import { flattenFolderTree } from '../../utils/folderTree';

function getSnippet(content, query) {
  if (!content) return '';
  const lowerContent = content.toLowerCase();
  const lowerQuery = query.toLowerCase();
  const idx = lowerContent.indexOf(lowerQuery);
  if (idx === -1) return content.slice(0, 80).replace(/\n/g, ' ');
  const start = Math.max(0, idx - 25);
  const end = Math.min(content.length, idx + query.length + 55);
  const prefix = start > 0 ? '...' : '';
  const suffix = end < content.length ? '...' : '';
  return `${prefix}${content.slice(start, end).replace(/\n/g, ' ')}${suffix}`;
}

export default function SearchBar({ userId, folders, onSelectNote }) {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  const { results, searching } = useSearch(userId, query);

  const folderMap = new Map(
    flattenFolderTree(folders).map((f) => [f.id, f.pathLabel || f.name])
  );
  const visibleResults = results.filter(
    (item) => !item.deleted_at && (!item.folder_id || folderMap.has(item.folder_id))
  );

  // Cerrar dropdown al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Atajo Ctrl+K o Cmd+K para enfocar el buscador
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
      if (e.key === 'Escape') {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSelect = (note) => {
    onSelectNote(note);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-xs">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-neutral-400" />
        <input
          ref={inputRef}
          id="search-notes-input"
          name="searchNotes"
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={t('search.placeholder')}
          aria-label={t('search.aria')}
          className="w-full rounded-lg border border-neutral-200 bg-neutral-100/70 py-1.5 pr-7 pl-8 text-xs text-neutral-900 placeholder-neutral-400 transition-colors focus:border-neutral-400 focus:bg-white focus:outline-none dark:border-neutral-800 dark:bg-neutral-800/70 dark:text-neutral-100 dark:placeholder-neutral-500 dark:focus:border-neutral-600 dark:focus:bg-neutral-900"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label={t('search.clear')}
            className="absolute right-2 rounded p-0.5 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* Dropdown de resultados */}
      {open && query.trim().length > 0 && (
        <div className="fixed inset-x-3 top-14 z-40 max-h-80 overflow-y-auto rounded-xl border border-neutral-200 bg-white p-1.5 shadow-xl sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-1.5 sm:w-88 dark:border-[#272B36] dark:bg-[#181B22]">
          {searching ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-neutral-500 dark:text-neutral-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {t('search.searching')}
            </div>
          ) : visibleResults.length === 0 ? (
            <div className="py-6 text-center text-xs text-neutral-500 dark:text-neutral-400">
              {t('search.noResults', { query: query.trim() })}
            </div>
          ) : (
            <ul className="space-y-0.5">
              {visibleResults.map((item) => {
                const folderName = folderMap.get(item.folder_id) || t('search.folderFallback');
                const snippet = getSnippet(item.content, query.trim());
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelect(item)}
                      className="flex w-full flex-col items-start rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 truncate text-xs font-medium text-neutral-900 dark:text-neutral-100">
                          <FileText className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                          <span className="truncate">{item.title || t('common.untitled')}</span>
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">
                          <Folder className="h-2.5 w-2.5" />
                          {folderName}
                        </span>
                      </div>
                      {snippet && (
                        <p className="mt-1 line-clamp-1 w-full text-[11px] text-neutral-500 dark:text-neutral-400">
                          {snippet}
                        </p>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
