import { useState } from 'react';
import { Check, Copy, Layers } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';

function extractText(node) {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractText).join('');
  }
  if (node && typeof node === 'object' && node.props?.children !== undefined) {
    return extractText(node.props.children);
  }
  return '';
}

const LANGUAGE_LABELS = {
  csharp: 'csharp',
  cs: 'csharp',
  sql: 'sql',
  bash: 'bash',
  sh: 'bash',
  shell: 'bash',
  xml: 'xml',
  html: 'html',
  csv: 'csv',
  javascript: 'javascript',
  js: 'javascript',
  json: 'json',
  css: 'css',
  python: 'python',
  py: 'python',
};

export default function CodeBlock({
  node: _node,
  className,
  children,
  onStudyCsv,
  ...props
}) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);

  const rawCode = extractText(children);
  const langMatch = /language-([\w-]+)/.exec(className || '');
  const isBlock = Boolean(langMatch) || rawCode.includes('\n');

  if (!isBlock) {
    return (
      <code
        className={`rounded-[0.35rem] border border-indigo-200/70 bg-indigo-50 px-[0.38em] py-[0.12em] text-[0.86em] font-medium text-indigo-700 dark:border-indigo-400/15 dark:bg-indigo-500/10 dark:text-indigo-300 ${
          className || ''
        }`}
        {...props}
      >
        {children}
      </code>
    );
  }

  const rawLang = langMatch ? langMatch[1].toLowerCase() : '';
  const displayLang = rawLang
    ? LANGUAGE_LABELS[rawLang] || rawLang
    : t('code.plainText');
  const codeToCopy = rawCode.replace(/\n$/, '');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = codeToCopy;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="my-4 overflow-hidden rounded-xl border border-neutral-200 bg-[#f7f7f5] dark:border-[#272B36] dark:bg-[#181B22]">
      <div className="flex items-center justify-between border-b border-neutral-200/80 bg-neutral-100/80 px-3.5 py-1.5 dark:border-[#272B36] dark:bg-[#1E222B]">
        <span className="font-mono text-[11px] font-medium tracking-wide text-neutral-500 uppercase dark:text-neutral-400">
          {displayLang}
        </span>

        <div className="flex items-center gap-1.5">
          {rawLang === 'csv' && onStudyCsv && (
            <button
              type="button"
              onClick={() => onStudyCsv(codeToCopy)}
              aria-label={t('code.studyAria')}
              className="inline-flex items-center gap-1 rounded-md bg-neutral-900 px-2 py-0.5 text-[11px] font-medium text-white transition-colors hover:bg-neutral-700 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-300"
            >
              <Layers className="h-3 w-3" />
              <span>{t('code.study')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopy}
            aria-label={t('code.copyAria')}
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-neutral-600 transition-colors hover:bg-neutral-200/80 hover:text-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-700 dark:hover:text-white"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                <span className="text-emerald-600 dark:text-emerald-400">
                  {t('code.copied')}
                </span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>{t('code.copy')}</span>
              </>
            )}
          </button>
        </div>
      </div>

      <pre className="overflow-x-auto p-4 text-[13px] leading-relaxed">
        <code className={className} {...props}>
          {children}
        </code>
      </pre>
    </div>
  );
}
