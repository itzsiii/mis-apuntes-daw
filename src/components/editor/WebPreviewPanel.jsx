import { useEffect, useMemo, useState } from 'react';
import {
  Code2,
  Globe,
  Monitor,
  RotateCw,
  Smartphone,
  X,
} from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import {
  buildWebPreviewDocument,
  extractWebPreview,
} from '../../utils/extractWebPreview';

export default function WebPreviewPanel({
  noteId,
  content = '',
  onClose,
  isModal = false,
}) {
  const { t } = useLanguage();

  const [debouncedState, setDebouncedState] = useState(() => ({
    noteId,
    content,
  }));
  const [viewport, setViewport] = useState('desktop'); // 'desktop' | 'mobile'
  const [jsState, setJsState] = useState(() => ({ noteId, enabled: false }));
  const [selectionState, setSelectionState] = useState(() => ({
    noteId,
    value: 'combined', // 'combined' | '0' | '1' ...
  }));
  const [reloadNonce, setReloadNonce] = useState(0);

  // Al cambiar de nota se usa el contenido inmediato; al editar la misma nota se aplica debounce de 300 ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedState({ noteId, content });
    }, 300);
    return () => clearTimeout(timer);
  }, [noteId, content]);

  const effectiveContent =
    debouncedState.noteId === noteId ? debouncedState.content : content;

  const jsEnabled = jsState.noteId === noteId ? jsState.enabled : false;
  const selectedMode =
    selectionState.noteId === noteId ? selectionState.value : 'combined';

  const previewData = useMemo(
    () => extractWebPreview(effectiveContent),
    [effectiveContent]
  );

  const safeSelection = useMemo(() => {
    if (selectedMode === 'combined') return 'combined';
    const idx = Number(selectedMode);
    if (
      Number.isInteger(idx) &&
      idx >= 0 &&
      idx < previewData.htmlBlocks.length
    ) {
      return selectedMode;
    }
    return 'combined';
  }, [selectedMode, previewData.htmlBlocks.length]);

  const srcDoc = useMemo(
    () =>
      buildWebPreviewDocument(previewData, {
        mode: safeSelection === 'combined' ? 'combined' : 'single',
        selectedIndex: safeSelection === 'combined' ? 0 : Number(safeSelection),
        includeJs: jsEnabled,
      }),
    [previewData, safeSelection, jsEnabled]
  );

  useEffect(() => {
    if (!isModal) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isModal, onClose]);

  const panelBody = (
    <div className="flex h-full flex-col overflow-hidden bg-white dark:bg-[#151820]">
      {/* Barra superior compacta del visor */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-neutral-200/90 bg-[#fbfbfa] px-3 py-2 dark:border-[#262A35] dark:bg-[#181B22]">
        <div className="flex min-w-0 items-center gap-1.5">
          <Globe className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
          <span className="truncate text-xs font-semibold text-neutral-800 dark:text-[#E4E4E7]">
            {t('webPreview.title')}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {previewData.htmlBlocks.length > 1 && (
            <select
              value={safeSelection}
              onChange={(e) =>
                setSelectionState({ noteId, value: e.target.value })
              }
              aria-label={t('webPreview.exampleSelectAria')}
              className="rounded-md border border-neutral-200 bg-white px-2 py-1 text-[11px] font-medium text-neutral-700 focus:border-neutral-400 focus:outline-none dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7]"
            >
              <option value="combined">
                {t('webPreview.combinedOption', {
                  count: previewData.htmlBlocks.length,
                })}
              </option>
              {previewData.htmlBlocks.map((block, idx) => (
                <option key={block.index} value={String(idx)}>
                  {t('webPreview.exampleOption', { n: idx + 1 })}
                </option>
              ))}
            </select>
          )}

          {/* Escritorio 100% / Móvil 375px */}
          <div className="inline-flex items-center rounded-md border border-neutral-200 bg-white p-0.5 dark:border-[#2E3442] dark:bg-[#111318]">
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              title={t('webPreview.desktopView')}
              aria-label={t('webPreview.desktopView')}
              aria-pressed={viewport === 'desktop'}
              className={`rounded p-1 transition-colors ${
                viewport === 'desktop'
                  ? 'bg-neutral-900 text-white dark:bg-[#242936] dark:text-[#E4E4E7]'
                  : 'text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-[#E4E4E7]'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              title={t('webPreview.mobileView')}
              aria-label={t('webPreview.mobileView')}
              aria-pressed={viewport === 'mobile'}
              className={`rounded p-1 transition-colors ${
                viewport === 'mobile'
                  ? 'bg-neutral-900 text-white dark:bg-[#242936] dark:text-[#E4E4E7]'
                  : 'text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-[#E4E4E7]'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Interruptor opcional JS (solo si el apunte incluye código JS) */}
          {previewData.hasJs && (
            <button
              type="button"
              onClick={() =>
                setJsState((prev) => ({
                  noteId,
                  enabled: prev.noteId === noteId ? !prev.enabled : true,
                }))
              }
              title={t('webPreview.toggleJsTitle')}
              aria-pressed={jsEnabled}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                jsEnabled
                  ? 'border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'border-neutral-200 bg-white text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800 dark:border-[#2E3442] dark:bg-[#111318] dark:text-neutral-400 dark:hover:bg-[#222733] dark:hover:text-[#E4E4E7]'
              }`}
            >
              <Code2 className="h-3 w-3" />
              <span>{t('webPreview.toggleJs')}</span>
            </button>
          )}

          {/* Recargar */}
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            title={t('webPreview.reload')}
            aria-label={t('webPreview.reload')}
            className="rounded-md border border-neutral-200 bg-white p-1 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-800 dark:border-[#2E3442] dark:bg-[#111318] dark:text-neutral-400 dark:hover:bg-[#222733] dark:hover:text-[#E4E4E7]"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>

          {/* Cerrar */}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title={t('webPreview.close')}
              aria-label={t('webPreview.close')}
              className="rounded-md p-1 text-neutral-400 transition-colors hover:bg-neutral-200/70 hover:text-neutral-800 dark:hover:bg-[#222733] dark:hover:text-[#E4E4E7]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Lienzo del iframe con trama discreta en modo claro, marco suave en oscuro y sandbox estricto */}
      <div
        className={`min-h-0 flex-1 overflow-auto bg-zinc-100 bg-[radial-gradient(#d4d4d8_1px,transparent_1px)] [background-size:14px_14px] p-3 dark:bg-[#111318] dark:bg-none ${
          viewport === 'mobile' ? 'flex justify-center' : ''
        }`}
      >
        <div
          className={
            viewport === 'mobile'
              ? 'h-full w-[375px] max-w-full overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-zinc-300/80 dark:border dark:border-zinc-700/60 dark:ring-0'
              : 'h-full w-full overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-zinc-300/80 dark:border dark:border-zinc-700/60 dark:ring-0'
          }
        >
          <iframe
            key={`${noteId}-${reloadNonce}-${jsEnabled ? 'js' : 'nojs'}-${safeSelection}`}
            title="Web Preview"
            srcDoc={srcDoc}
            sandbox="allow-scripts allow-modals allow-forms"
            className="h-full w-full border-0 bg-white"
          />
        </div>
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0D12]/65 p-3 backdrop-blur-[1px] sm:p-6"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-label={t('webPreview.title')}
      >
        <div
          className="h-[88vh] w-full max-w-4xl overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl dark:border-[#272B36] dark:bg-[#151820]"
          onClick={(e) => e.stopPropagation()}
        >
          {panelBody}
        </div>
      </div>
    );
  }

  return panelBody;
}
