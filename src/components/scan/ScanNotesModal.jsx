import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  ClipboardCheck,
  ClipboardPaste,
  FileImage,
  FileText,
  Info,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import MarkdownPreview from '../editor/MarkdownPreview';
import { useLanguage } from '../../hooks/useLanguage';
import { toDateInputValue } from '../../utils/dates';
import { compressImageToJpeg, scanImagesOffline } from '../../utils/scanNotes';
import {
  autoStructureNotes,
  buildPlainMarkdownImport,
  buildStructuredMarkdown,
  cleanOcrText,
  extractDefinitions,
  isStructuredNote,
} from '../../utils/autoStructure';
import {
  parseFlashcardsFromContent,
  replaceCsvCardsInContent,
} from '../../utils/parseFlashcards';
import { hasExamSection, parseExamFromContent } from '../../utils/parseExam';
import { getExamQuestionsForNote } from '../../utils/generateAutoExam';
import { flattenFolderTree, getEffectiveSpaceType } from '../../utils/folderTree';

const MAX_PHOTOS = 5;

export default function ScanNotesModal({
  isOpen,
  onClose,
  folders,
  defaultFolderId,
  strictByFolderId = {},
  onSaveScannedNote,
}) {
  const { t, lang } = useLanguage();

  const folderOptions = useMemo(() => flattenFolderTree(folders), [folders]);

  // Pestaña principal por defecto: Pegar texto (recomendado para cuadernos)
  const [sourceTab, setSourceTab] = useState('paste'); // 'paste' | 'photos'
  const [photos, setPhotos] = useState([]);
  const [pastedText, setPastedText] = useState('');
  const [folderId, setFolderId] = useState(
    defaultFolderId || folderOptions[0]?.id || folders[0]?.id || ''
  );
  // Preferencia por carpeta: 'clean' por defecto en General, 'study' en Estudio
  const [importModeOverride, setImportModeOverride] = useState(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteDate, setNoteDate] = useState(() => toDateInputValue());
  const [ocrLangPref, setOcrLangPref] = useState('app'); // 'app' | 'es' | 'en'

  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState({ percent: 0, photoIndex: 1, totalPhotos: 1 });
  const [saving, setSaving] = useState(false);

  const [bodyText, setBodyText] = useState('');
  const [isResultStructured, setIsResultStructured] = useState(false);
  const [isCleanMarkdownResult, setIsCleanMarkdownResult] = useState(false);
  const [editableCards, setEditableCards] = useState([]);
  const [generatedMarkdown, setGeneratedMarkdown] = useState('');
  const [resultTab, setResultTab] = useState('preview'); // 'preview' | 'cards' | 'raw'
  const [error, setError] = useState('');

  const uploadInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const pasteAreaRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setFolderId(defaultFolderId || folders[0]?.id || '');
  }, [isOpen, defaultFolderId, folders]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !scanning && !saving) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, scanning, saving, onClose]);

  const resolvedLang = ocrLangPref === 'app' ? lang : ocrLangPref;
  const targetSpaceType = useMemo(
    () => getEffectiveSpaceType(folderId, folders),
    [folderId, folders]
  );
  const isGeneralSpace = targetSpaceType === 'general';
  const importMode =
    importModeOverride?.folderId === folderId
      ? importModeOverride.mode
      : isGeneralSpace
        ? 'clean'
        : 'study';
  const isCleanImportMode = importMode === 'clean';
  const isTargetStrict = Boolean(strictByFolderId?.[folderId]) || isGeneralSpace;

  // Detección en tiempo real mientras se pega o escribe texto
  const livePasteStats = useMemo(() => {
    if (!pastedText.trim() || isCleanImportMode) {
      return { isStructured: false, cards: 0, questions: 0 };
    }
    if (isStructuredNote(pastedText)) {
      const cards = parseFlashcardsFromContent(pastedText);
      const manualQs = parseExamFromContent(pastedText);
      const hasExam = manualQs.length > 0 || hasExamSection(pastedText);
      const questions = hasExam
        ? manualQs.length
        : !isTargetStrict && cards.length >= 4
          ? cards.length
          : 0;
      return {
        isStructured: true,
        cards: cards.length,
        questions,
      };
    }
    const defs = extractDefinitions(cleanOcrText(pastedText));
    return {
      isStructured: false,
      cards: defs.length,
      questions: !isTargetStrict && defs.length >= 4 ? defs.length : 0,
    };
  }, [pastedText, isTargetStrict, isCleanImportMode]);

  const detectedCards = useMemo(
    () => (generatedMarkdown ? parseFlashcardsFromContent(generatedMarkdown) : []),
    [generatedMarkdown]
  );

  const detectedExamInfo = useMemo(
    () =>
      generatedMarkdown
        ? getExamQuestionsForNote({ content: generatedMarkdown }, resolvedLang, {
            strict: isTargetStrict,
          })
        : { questions: [], isAuto: false },
    [generatedMarkdown, resolvedLang, isTargetStrict]
  );

  if (!isOpen) return null;

  const rebuildFromEditableCards = (nextCards, customTitle = noteTitle) => {
    setEditableCards(nextCards);
    if (isResultStructured) {
      setGeneratedMarkdown(
        replaceCsvCardsInContent(
          generatedMarkdown,
          nextCards,
          resolvedLang === 'en' ? 'Concept,Explanation' : 'Concepto,Explicación'
        )
      );
      return;
    }
    setGeneratedMarkdown(
      buildStructuredMarkdown({
        title: customTitle,
        bodyText,
        cards: nextCards,
        lang: resolvedLang,
      })
    );
  };

  const handlePasteFromClipboard = async () => {
    setError('');
    try {
      const clipText = await navigator.clipboard.readText();
      if (!clipText || !clipText.trim()) {
        setError(t('scan.errNoText'));
        return;
      }
      setPastedText((prev) =>
        prev.trim() ? `${prev.trimEnd()}\n${clipText.trim()}` : clipText.trim()
      );
      pasteAreaRef.current?.focus();
    } catch {
      setError(t('scan.pasteClipboardError'));
      pasteAreaRef.current?.focus();
    }
  };

  const handleFilesSelected = async (fileList) => {
    const incoming = Array.from(fileList || []).filter((f) =>
      f.type.startsWith('image/')
    );
    if (incoming.length === 0) return;

    setError('');
    const remainingSlots = MAX_PHOTOS - photos.length;
    const slice = incoming.slice(0, Math.max(0, remainingSlots));

    try {
      const compressed = await Promise.all(
        slice.map((file) => compressImageToJpeg(file, 1600, 0.8))
      );
      setPhotos((prev) => [
        ...prev,
        ...compressed.map((item, idx) => ({
          id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
          ...item,
        })),
      ]);
    } catch {
      setError(t('scan.errImage'));
    }
  };

  const handleRemovePhoto = (id) => {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  };

  const applyStructuredResult = (structured, cleanMode = false) => {
    if (!noteTitle.trim() && structured.title) {
      setNoteTitle(structured.title);
    }
    setIsCleanMarkdownResult(cleanMode);
    setIsResultStructured(Boolean(structured.isStructured));
    setBodyText(structured.bodyText);
    setEditableCards(
      structured.definitions.map((d, idx) => ({
        id: `${Date.now()}-${idx}`,
        front: d.front,
        back: d.back,
      }))
    );
    setGeneratedMarkdown(structured.markdown);
    setResultTab('preview');
  };

  const handleScanPhotos = async () => {
    setError('');
    if (photos.length === 0) {
      setError(t('scan.errNoPhotos'));
      return;
    }
    if (!folderId) {
      setError(t('scan.errNoFolder'));
      return;
    }

    setScanning(true);
    setProgress({ percent: 0, photoIndex: 1, totalPhotos: photos.length });
    try {
      const result = await scanImagesOffline({
        images: photos,
        lang: resolvedLang,
        title: noteTitle,
        onProgress: setProgress,
      });
      const processed = isCleanImportMode
        ? buildPlainMarkdownImport(result.rawText, {
            title: noteTitle,
            lang: resolvedLang,
          })
        : autoStructureNotes(result.rawText, {
            title: noteTitle,
            lang: resolvedLang,
          });
      applyStructuredResult(processed, isCleanImportMode);
    } catch (err) {
      if (err?.code === 'EMPTY_OCR') {
        setError(t('scan.errEmpty'));
      } else {
        setError(t('scan.errOcr', { message: err?.message || t('common.unknownError') }));
      }
    } finally {
      setScanning(false);
    }
  };

  const handleProcessPastedText = () => {
    setError('');
    if (!pastedText.trim()) {
      setError(t('scan.errNoText'));
      return;
    }
    if (!folderId) {
      setError(t('scan.errNoFolder'));
      return;
    }

    const processed = isCleanImportMode
      ? buildPlainMarkdownImport(pastedText, {
          title: noteTitle,
          lang: resolvedLang,
        })
      : autoStructureNotes(pastedText, {
          title: noteTitle,
          lang: resolvedLang,
        });
    applyStructuredResult(processed, isCleanImportMode);
  };

  const handleSave = async () => {
    if (!generatedMarkdown.trim() || !folderId || saving) return;
    setSaving(true);
    setError('');
    try {
      await onSaveScannedNote({
        folderId,
        title: noteTitle.trim() || t('common.untitled'),
        content: generatedMarkdown,
        noteDate,
      });
      onClose();
    } catch (err) {
      setError(t('scan.errSave', { message: err?.message || t('common.unknownError') }));
    } finally {
      setSaving(false);
    }
  };

  const hasResult = Boolean(generatedMarkdown);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0D12]/65 p-3 backdrop-blur-xs sm:p-6"
      onClick={() => !scanning && !saving && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={t('scan.title')}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl dark:border-[#272B36] dark:bg-[#181B22]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="flex items-start justify-between gap-3 border-b border-neutral-200 px-4 py-3.5 sm:px-6 dark:border-[#272B36]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neutral-900 text-white dark:bg-[#E4E4E7] dark:text-[#111318]">
              <ClipboardPaste className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-[#E4E4E7]">
                {t('scan.title')}
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {t('scan.subtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={scanning || saving}
            onClick={onClose}
            aria-label={t('common.close')}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 disabled:opacity-40 dark:hover:bg-[#222733] dark:hover:text-[#E4E4E7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Cuerpo */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {folders.length === 0 ? (
            <div className="py-10 text-center text-xs text-neutral-500 dark:text-neutral-400">
              {t('scan.noFolders')}
            </div>
          ) : !hasResult ? (
            <div className="space-y-4">
              {/* Pestañas: Pegar texto (principal) vs Foto de libro/impreso */}
              <div className="grid grid-cols-1 gap-1 rounded-xl bg-neutral-100 p-1 text-xs sm:grid-cols-2 dark:bg-[#111318]">
                <button
                  type="button"
                  disabled={scanning}
                  onClick={() => {
                    setError('');
                    setSourceTab('paste');
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 font-medium transition-colors ${
                    sourceTab === 'paste'
                      ? 'bg-white text-neutral-900 shadow-xs dark:bg-[#242936] dark:text-[#E4E4E7]'
                      : 'text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-[#E4E4E7]'
                  }`}
                >
                  <ClipboardPaste className="h-3.5 w-3.5 shrink-0" />
                  <span>{t('scan.tabPaste')}</span>
                </button>
                <button
                  type="button"
                  disabled={scanning}
                  onClick={() => {
                    setError('');
                    setSourceTab('photos');
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 font-medium transition-colors ${
                    sourceTab === 'photos'
                      ? 'bg-white text-neutral-900 shadow-xs dark:bg-[#242936] dark:text-[#E4E4E7]'
                      : 'text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-[#E4E4E7]'
                  }`}
                >
                  <FileImage className="h-3.5 w-3.5 shrink-0" />
                  <span>{t('scan.tabPhotos')}</span>
                </button>
              </div>

              {sourceTab === 'paste' ? (
                <div className="space-y-3">
                  {/* Mini guía visual de 2 pasos */}
                  <div className="rounded-xl border border-blue-200/80 bg-blue-50/60 px-3.5 py-2.5 text-xs text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">
                    <p className="font-semibold">{t('scan.pasteGuideTitle')}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-blue-800 dark:text-blue-300">
                      {t('scan.pasteGuideSteps')}
                    </p>
                  </div>

                  {/* Botón grande pegar desde el portapapeles */}
                  <button
                    type="button"
                    onClick={handlePasteFromClipboard}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-neutral-300 bg-neutral-50 px-4 py-3 text-xs font-semibold text-neutral-800 transition-colors hover:border-neutral-500 hover:bg-white dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7] dark:hover:border-slate-500 dark:hover:bg-[#151820]"
                  >
                    <ClipboardPaste className="h-4 w-4" />
                    <span>{t('scan.pasteClipboardBtn')}</span>
                  </button>

                  <div>
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="scan-paste-textarea"
                        className="text-xs font-semibold text-neutral-700 dark:text-neutral-300"
                      >
                        {t('scan.pasteLabel')}
                      </label>
                      {pastedText.trim() && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isCleanImportMode ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-700 dark:bg-[#222733] dark:text-neutral-300">
                              <FileText className="h-3 w-3" />
                              <span>{t('scan.cleanModeBadge')}</span>
                            </span>
                          ) : (
                            <>
                              {livePasteStats.isStructured && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                                  <Check className="h-3 w-3" />
                                  <span>{t('scan.structuredBadge')}</span>
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                                <Layers className="h-3 w-3" />
                                <span>{t('scan.liveDetect', livePasteStats)}</span>
                              </span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                    <textarea
                      ref={pasteAreaRef}
                      id="scan-paste-textarea"
                      name="pastedNotes"
                      rows={7}
                      value={pastedText}
                      onChange={(e) => setPastedText(e.target.value)}
                      placeholder={t('scan.pastePlaceholder')}
                      className="w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs leading-relaxed text-neutral-900 placeholder-neutral-400 focus:border-neutral-400 focus:bg-white focus:outline-none dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7]"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Aviso sobre texto impreso vs manuscrito */}
                  <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-[11px] text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{t('scan.ocrNotice')}</span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                      {t('scan.photos')} ({photos.length}/{MAX_PHOTOS})
                    </span>
                    <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
                      {t('scan.maxPhotos', { max: MAX_PHOTOS })}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <input
                      ref={uploadInputRef}
                      id="scan-upload-input"
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        handleFilesSelected(e.target.files);
                        e.target.value = '';
                      }}
                    />
                    <input
                      ref={cameraInputRef}
                      id="scan-camera-input"
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => {
                        handleFilesSelected(e.target.files);
                        e.target.value = '';
                      }}
                    />

                    <button
                      type="button"
                      disabled={photos.length >= MAX_PHOTOS || scanning}
                      onClick={() => uploadInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 disabled:opacity-45 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {t('scan.upload')}
                    </button>

                    <button
                      type="button"
                      disabled={photos.length >= MAX_PHOTOS || scanning}
                      onClick={() => cameraInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 disabled:opacity-45 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      {t('scan.takePhoto')}
                    </button>
                  </div>

                  {photos.length > 0 && (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                      {photos.map((photo, idx) => (
                        <div
                          key={photo.id}
                          className="group relative aspect-square overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900"
                        >
                          <img
                            src={photo.dataUrl}
                            alt={t('scan.imageAlt', { n: idx + 1 })}
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            disabled={scanning}
                            onClick={() => handleRemovePhoto(photo.id)}
                            aria-label={t('scan.removePhoto', { n: idx + 1 })}
                            className="absolute top-1 right-1 rounded-md bg-[#0B0D12]/70 p-1 text-white opacity-90 transition-opacity hover:bg-red-600 disabled:opacity-40"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Datos del apunte */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="scan-folder-select"
                    className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300"
                  >
                    {t('scan.folder')}
                  </label>
                  <select
                    id="scan-folder-select"
                    name="scanFolder"
                    value={folderId}
                    onChange={(e) => setFolderId(e.target.value)}
                    className="w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-900 focus:border-neutral-400 focus:bg-white focus:outline-none dark:border-[#2E3442] dark:bg-[#111318] dark:text-[#E4E4E7]"
                  >
                    {folderOptions.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.pathLabel || (f.icon ? `${f.icon} ${f.name}` : f.name)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="scan-date-input"
                    className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300"
                  >
                    {t('scan.date')}
                  </label>
                  <input
                    id="scan-date-input"
                    name="scanDate"
                    type="date"
                    value={noteDate}
                    onChange={(e) => setNoteDate(e.target.value)}
                    className="w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-900 focus:border-neutral-400 focus:bg-white focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="scan-title-input"
                    className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300"
                  >
                    {t('scan.noteTitle')}
                  </label>
                  <input
                    id="scan-title-input"
                    name="scanTitle"
                    type="text"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    placeholder={t('scan.titlePlaceholder')}
                    className="w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-900 placeholder-neutral-400 focus:border-neutral-400 focus:bg-white focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="scan-lang-select"
                    className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300"
                  >
                    {t('scan.outputLang')}
                  </label>
                  <select
                    id="scan-lang-select"
                    name="scanLang"
                    value={ocrLangPref}
                    onChange={(e) => setOcrLangPref(e.target.value)}
                    className="w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-900 focus:border-neutral-400 focus:bg-white focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
                  >
                    <option value="app">{t('scan.langApp')}</option>
                    <option value="es">{t('scan.langEs')}</option>
                    <option value="en">{t('scan.langEn')}</option>
                  </select>
                </div>
              </div>

              {/* Formato en espacios Generales vs Estudio */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200/80 bg-[#fbfbfa] px-3 py-2 text-xs dark:border-[#272B36] dark:bg-[#14171E]">
                <div className="min-w-0">
                  <p className="font-medium text-neutral-800 dark:text-[#E4E4E7]">
                    {t('scan.importModeLabel')}
                  </p>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {isCleanImportMode
                      ? t('scan.importModeCleanHint')
                      : t('scan.importModeStudyHint')}
                  </p>
                </div>
                <div className="inline-flex shrink-0 rounded-lg bg-neutral-200/70 p-0.5 text-[11px] dark:bg-[#111318]">
                  <button
                    type="button"
                    onClick={() => setImportModeOverride({ folderId, mode: 'clean' })}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors ${
                      isCleanImportMode
                        ? 'bg-white text-neutral-900 shadow-xs dark:bg-[#242936] dark:text-[#E4E4E7]'
                        : 'text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    <FileText className="h-3 w-3" />
                    <span>{t('scan.importModeClean')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportModeOverride({ folderId, mode: 'study' })}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors ${
                      !isCleanImportMode
                        ? 'bg-white text-neutral-900 shadow-xs dark:bg-[#242936] dark:text-[#E4E4E7]'
                        : 'text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>{t('scan.importModeStudy')}</span>
                  </button>
                </div>
              </div>

              {scanning && (
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-neutral-700 dark:text-neutral-200">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {t('scan.ocrProgress', {
                        current: progress.photoIndex,
                        total: progress.totalPhotos,
                      })}
                    </span>
                    <span className="font-mono text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                      {progress.percent}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                    <div
                      className="h-full rounded-full bg-neutral-900 transition-all duration-200 dark:bg-neutral-100"
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Resultado con edición rápida de tarjetas antes de guardar */
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-[#fbfbfa] px-3.5 py-2.5 dark:border-[#272B36] dark:bg-[#14171E]">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-semibold text-neutral-900 dark:text-[#E4E4E7]">
                      {t('scan.resultTitle')}: {noteTitle || t('common.untitled')}
                    </p>
                    {isResultStructured && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                        <Check className="h-3 w-3" />
                        <span>{t('scan.structuredBadge')}</span>
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                    {isCleanMarkdownResult ? (
                      <>
                        <FileText className="h-3 w-3 shrink-0" />
                        <span>{t('scan.cleanModeBadge')}</span>
                      </>
                    ) : (
                      <>
                        <ClipboardCheck className="h-3 w-3 shrink-0" />
                        <span>
                          {t(
                            detectedExamInfo.isAuto ? 'scan.stats' : 'scan.statsManual',
                            {
                              cards: detectedCards.length,
                              questions: detectedExamInfo.questions.length,
                            }
                          )}
                        </span>
                      </>
                    )}
                  </p>
                </div>

                <div className="inline-flex rounded-lg bg-neutral-200/70 p-0.5 text-[11px] dark:bg-[#111318]">
                  <button
                    type="button"
                    onClick={() => setResultTab('preview')}
                    className={`rounded-md px-2.5 py-1 font-medium ${
                      resultTab === 'preview'
                        ? 'bg-white text-neutral-900 shadow-xs dark:bg-[#242936] dark:text-[#E4E4E7]'
                        : 'text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {t('scan.tabPreview')}
                  </button>
                  {!isCleanMarkdownResult && (
                    <button
                      type="button"
                      onClick={() => setResultTab('cards')}
                      className={`rounded-md px-2.5 py-1 font-medium ${
                        resultTab === 'cards'
                          ? 'bg-white text-neutral-900 shadow-xs dark:bg-[#242936] dark:text-[#E4E4E7]'
                          : 'text-neutral-600 dark:text-neutral-400'
                      }`}
                    >
                      {t('scan.tabCards', { count: editableCards.length })}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setResultTab('raw')}
                    className={`rounded-md px-2.5 py-1 font-medium ${
                      resultTab === 'raw'
                        ? 'bg-white text-neutral-900 shadow-xs dark:bg-[#242936] dark:text-[#E4E4E7]'
                        : 'text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {t('scan.tabMarkdown')}
                  </button>
                </div>
              </div>

              {!isCleanMarkdownResult && detectedCards.length === 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
                  {t('scan.noDefsHint')}
                </div>
              )}

              <div className="max-h-[48vh] overflow-y-auto rounded-xl border border-neutral-200 bg-white p-4 dark:border-[#272B36] dark:bg-[#111318]">
                {resultTab === 'preview' && (
                  <MarkdownPreview
                    content={generatedMarkdown}
                    interactiveGames
                    strictFolderMode={isTargetStrict}
                    allowHideAnswers={false}
                  />
                )}

                {resultTab === 'cards' && (
                  <div className="space-y-2">
                    {editableCards.map((card, idx) => (
                      <div key={card.id} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={card.front}
                          aria-label={`${t('flashcards.frontLabel')} ${idx + 1}`}
                          onChange={(e) => {
                            const next = editableCards.map((c) =>
                              c.id === card.id ? { ...c, front: e.target.value } : c
                            );
                            rebuildFromEditableCards(next);
                          }}
                          placeholder={t('flashcards.frontLabel')}
                          className="min-w-0 flex-1 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-xs text-neutral-900 focus:border-neutral-400 focus:bg-white focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
                        />
                        <input
                          type="text"
                          value={card.back}
                          aria-label={`${t('flashcards.backLabel')} ${idx + 1}`}
                          onChange={(e) => {
                            const next = editableCards.map((c) =>
                              c.id === card.id ? { ...c, back: e.target.value } : c
                            );
                            rebuildFromEditableCards(next);
                          }}
                          placeholder={t('flashcards.backLabel')}
                          className="min-w-0 flex-1 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-xs text-neutral-900 focus:border-neutral-400 focus:bg-white focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
                        />
                        <button
                          type="button"
                          aria-label={t('common.delete')}
                          onClick={() => {
                            const next = editableCards.filter((c) => c.id !== card.id);
                            rebuildFromEditableCards(next);
                          }}
                          className="rounded-lg p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={() =>
                        rebuildFromEditableCards([
                          ...editableCards,
                          { id: `${Date.now()}-new`, front: '', back: '' },
                        ])
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t('scan.addQuickRow')}
                    </button>
                  </div>
                )}

                {resultTab === 'raw' && (
                  <textarea
                    id="scan-result-markdown"
                    name="scanResultMarkdown"
                    value={generatedMarkdown}
                    onChange={(e) => setGeneratedMarkdown(e.target.value)}
                    rows={16}
                    className="w-full resize-none bg-transparent font-mono text-xs leading-relaxed text-neutral-800 focus:outline-none dark:text-neutral-200"
                  />
                )}
              </div>
            </div>
          )}
        </div>

        {/* Pie */}
        {folders.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 bg-[#fbfbfa] px-4 py-3 sm:px-6 dark:border-[#272B36] dark:bg-[#14171E]">
            {hasResult ? (
              <>
                <button
                  type="button"
                  disabled={scanning || saving}
                  onClick={() => {
                    setGeneratedMarkdown('');
                    setIsResultStructured(false);
                    setIsCleanMarkdownResult(false);
                  }}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-200/70 dark:text-neutral-400 dark:hover:bg-neutral-800"
                >
                  {t('scan.discard')}
                </button>
                <div className="flex items-center gap-2">
                  {sourceTab === 'photos' && (
                    <button
                      type="button"
                      disabled={scanning || saving}
                      onClick={handleScanPhotos}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {t('scan.regenerate')}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={saving || scanning}
                    onClick={handleSave}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
                  >
                    {saving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    {saving ? t('scan.saving') : t('scan.save')}
                  </button>
                </div>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={scanning}
                  onClick={onClose}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-200/70 dark:text-neutral-400 dark:hover:bg-neutral-800"
                >
                  {t('common.cancel')}
                </button>
                {sourceTab === 'photos' ? (
                  <button
                    type="button"
                    disabled={scanning || photos.length === 0}
                    onClick={handleScanPhotos}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-neutral-800 disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
                  >
                    {scanning ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    {t('scan.run')}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!pastedText.trim()}
                    onClick={handleProcessPastedText}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-neutral-800 disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {isCleanImportMode ? t('scan.runPasteClean') : t('scan.runPaste')}
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
