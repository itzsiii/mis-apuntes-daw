import { useRef } from 'react';
import { useLanguage } from '../../hooks/useLanguage';

export default function MarkdownEditor({ value, onChange, onScroll }) {
  const textareaRef = useRef(null);
  const { t } = useLanguage();

  const handleKeyDown = (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const textarea = textareaRef.current;
      if (!textarea) return;

      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const updated = `${value.substring(0, start)}  ${value.substring(end)}`;
      onChange(updated);

      requestAnimationFrame(() => {
        textarea.selectionStart = start + 2;
        textarea.selectionEnd = start + 2;
      });
    }
  };

  return (
    <textarea
      ref={textareaRef}
      id="markdown-editor-textarea"
      name="noteContent"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={handleKeyDown}
      onScroll={onScroll}
      placeholder={t('editor.placeholder')}
      aria-label="Markdown"
      className="h-full w-full resize-none bg-transparent font-mono text-[13.5px] leading-relaxed text-neutral-800 placeholder-neutral-400 focus:outline-none dark:text-neutral-200 dark:placeholder-neutral-600"
    />
  );
}
