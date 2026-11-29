import { useRef } from 'react';
import {
  Bold,
  Code,
  Heading1,
  Heading2,
  Italic,
  List,
  Minus,
} from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';

function applyWrap(text, start, end, marker, placeholder) {
  const selected = text.slice(start, end);
  if (selected.length > 0) {
    const replacement = `${marker}${selected}${marker}`;
    const nextText = `${text.slice(0, start)}${replacement}${text.slice(end)}`;
    return {
      text: nextText,
      selStart: start + marker.length,
      selEnd: end + marker.length,
    };
  }
  const replacement = `${marker}${placeholder}${marker}`;
  const nextText = `${text.slice(0, start)}${replacement}${text.slice(end)}`;
  return {
    text: nextText,
    selStart: start + marker.length,
    selEnd: start + marker.length + placeholder.length,
  };
}

function applyHeading(text, start, end, prefix, placeholder) {
  const lineStart = text.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
  const nextNl = text.indexOf('\n', end);
  const lineEnd = nextNl === -1 ? text.length : nextNl;
  const line = text.slice(lineStart, lineEnd);

  if (!line.trim()) {
    const inserted = `${prefix}${placeholder}`;
    return {
      text: `${text.slice(0, lineStart)}${inserted}${text.slice(lineEnd)}`,
      selStart: lineStart + prefix.length,
      selEnd: lineStart + inserted.length,
    };
  }

  let updatedLine;
  if (line.startsWith(prefix)) {
    updatedLine = line.slice(prefix.length);
  } else if (/^#{1,6}\s+/.test(line)) {
    updatedLine = line.replace(/^#{1,6}\s+/, prefix);
  } else {
    updatedLine = `${prefix}${line}`;
  }

  const nextText = `${text.slice(0, lineStart)}${updatedLine}${text.slice(lineEnd)}`;
  const cursorPos = lineStart + updatedLine.length;
  return { text: nextText, selStart: cursorPos, selEnd: cursorPos };
}

function applyBulletList(text, start, end, placeholder) {
  const lineStart = text.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
  const nextNl = text.indexOf('\n', end);
  const lineEnd = nextNl === -1 ? text.length : nextNl;
  const block = text.slice(lineStart, lineEnd);

  if (!block.trim()) {
    const inserted = `- ${placeholder}`;
    return {
      text: `${text.slice(0, lineStart)}${inserted}${text.slice(lineEnd)}`,
      selStart: lineStart + 2,
      selEnd: lineStart + inserted.length,
    };
  }

  const lines = block.split('\n');
  const allBulleted = lines.every((l) => !l.trim() || /^\s*[-*+]\s+/.test(l));
  const updatedLines = lines.map((l) => {
    if (!l.trim()) return l;
    return allBulleted
      ? l.replace(/^(\s*)[-*+]\s+/, '$1')
      : /^\s*[-*+]\s+/.test(l)
        ? l
        : `- ${l}`;
  });
  const replacement = updatedLines.join('\n');
  return {
    text: `${text.slice(0, lineStart)}${replacement}${text.slice(lineEnd)}`,
    selStart: lineStart,
    selEnd: lineStart + replacement.length,
  };
}

function applyDivider(text, start, end) {
  const before = text.slice(0, start);
  const after = text.slice(end);
  const lead =
    before.length === 0 ? '' : before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
  const trail =
    after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n';
  const inserted = `${lead}---${trail}`;
  const cursor = start + inserted.length;
  return {
    text: `${before}${inserted}${after}`,
    selStart: cursor,
    selEnd: cursor,
  };
}

function applyCodeBlock(text, start, end, placeholder) {
  const selected = text.slice(start, end);
  const before = text.slice(0, start);
  const after = text.slice(end);
  const lead = before.length === 0 || before.endsWith('\n') ? '' : '\n';
  const trail = after.length === 0 || after.startsWith('\n') ? '' : '\n';
  const body = selected.length > 0 ? selected : placeholder;
  const prefix = `${lead}\`\`\`\n`;
  const suffix = `\n\`\`\`${trail}`;
  const nextText = `${before}${prefix}${body}${suffix}${after}`;
  return {
    text: nextText,
    selStart: start + prefix.length,
    selEnd: start + prefix.length + body.length,
  };
}

export default function MarkdownEditor({ value, onChange, onScroll }) {
  const textareaRef = useRef(null);
  const { t } = useLanguage();

  const runFormat = (action) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const text = value ?? '';
    const start = textarea.selectionStart ?? text.length;
    const end = textarea.selectionEnd ?? start;

    let result = null;
    if (action === 'h1') {
      result = applyHeading(text, start, end, '# ', t('editor.toolbarH1Placeholder'));
    } else if (action === 'h2') {
      result = applyHeading(text, start, end, '## ', t('editor.toolbarH2Placeholder'));
    } else if (action === 'bold') {
      result = applyWrap(text, start, end, '**', t('editor.toolbarBoldPlaceholder'));
    } else if (action === 'italic') {
      result = applyWrap(text, start, end, '*', t('editor.toolbarItalicPlaceholder'));
    } else if (action === 'list') {
      result = applyBulletList(text, start, end, t('editor.toolbarListPlaceholder'));
    } else if (action === 'divider') {
      result = applyDivider(text, start, end);
    } else if (action === 'code') {
      result = applyCodeBlock(text, start, end, t('editor.toolbarCodePlaceholder'));
    }

    if (!result) return;
    onChange(result.text);

    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(result.selStart, result.selEnd);
    });
  };

  const handleKeyDown = (e) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    if (e.key === 'Tab') {
      e.preventDefault();
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const updated = `${(value ?? '').substring(0, start)}  ${(value ?? '').substring(end)}`;
      onChange(updated);

      requestAnimationFrame(() => {
        textarea.selectionStart = start + 2;
        textarea.selectionEnd = start + 2;
      });
      return;
    }

    if ((e.ctrlKey || e.metaKey) && !e.shiftKey) {
      const key = e.key.toLowerCase();
      if (key === 'b') {
        e.preventDefault();
        runFormat('bold');
      } else if (key === 'i') {
        e.preventDefault();
        runFormat('italic');
      }
    }
  };

  const toolbarItems = [
    { id: 'h1', label: t('editor.toolbarH1'), Icon: Heading1 },
    { id: 'h2', label: t('editor.toolbarH2'), Icon: Heading2 },
    { id: 'bold', label: t('editor.toolbarBold'), Icon: Bold },
    { id: 'italic', label: t('editor.toolbarItalic'), Icon: Italic },
    { id: 'list', label: t('editor.toolbarList'), Icon: List },
    { id: 'divider', label: t('editor.toolbarDivider'), Icon: Minus },
    { id: 'code', label: t('editor.toolbarCode'), Icon: Code },
  ];

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Barra de formato limpia para usuarios no técnicos */}
      <div
        role="toolbar"
        aria-label="Formatting"
        className="mb-3 flex shrink-0 flex-wrap items-center gap-1 border-b border-neutral-200/80 pb-2 dark:border-[#262A35]"
      >
        {toolbarItems.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            title={label}
            aria-label={label}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runFormat(id)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-[#222733] dark:hover:text-[#E4E4E7]"
          >
            <Icon className="h-4 w-4" />
          </button>
        ))}
      </div>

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
        className="min-h-0 w-full flex-1 resize-none bg-transparent font-mono text-[13.5px] leading-relaxed text-neutral-800 placeholder-neutral-400 focus:outline-none dark:text-[#E4E4E7] dark:placeholder-neutral-600"
      />
    </div>
  );
}
