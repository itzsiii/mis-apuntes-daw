import { isValidElement, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeHighlight from 'rehype-highlight';
import csharp from 'highlight.js/lib/languages/csharp';
import sql from 'highlight.js/lib/languages/sql';
import bash from 'highlight.js/lib/languages/bash';
import xml from 'highlight.js/lib/languages/xml';
import javascript from 'highlight.js/lib/languages/javascript';
import css from 'highlight.js/lib/languages/css';
import json from 'highlight.js/lib/languages/json';
import python from 'highlight.js/lib/languages/python';
import 'katex/dist/katex.min.css';
import CodeBlock from './CodeBlock';

function csvLanguage() {
  return {
    name: 'csv',
    contains: [
      { className: 'string', begin: /"/, end: /"/ },
      { className: 'number', begin: /\b\d+(?:[.,]\d+)?\b/ },
      { className: 'symbol', begin: /[,;]/ },
    ],
  };
}

const highlightLanguages = {
  csharp,
  sql,
  bash,
  xml,
  csv: csvLanguage,
  javascript,
  css,
  json,
  python,
};

const highlightAliases = {
  csharp: ['cs'],
  bash: ['sh', 'shell', 'zsh'],
  xml: ['html', 'svg'],
  javascript: ['js'],
  python: ['py'],
};

export default function MarkdownPreview({ content, onStudyCsvBlock }) {
  const markdownComponents = useMemo(
    () => ({
      pre({ children }) {
        if (isValidElement(children)) {
          return children;
        }
        return <pre>{children}</pre>;
      },
      code: (codeProps) => <CodeBlock {...codeProps} onStudyCsv={onStudyCsvBlock} />,
      table({ node: _node, children, ...props }) {
        return (
          <div className="notion-table-wrap">
            <table {...props}>{children}</table>
          </div>
        );
      },
      a({ node: _node, href, children, ...props }) {
        return (
          <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
            {children}
          </a>
        );
      },
    }),
    [onStudyCsvBlock]
  );

  if (!content || !content.trim()) {
    return (
      <p className="text-sm italic text-neutral-400 dark:text-neutral-500">
        Este apunte está vacío. Empieza a escribir Markdown para ver la vista previa aquí...
      </p>
    );
  }

  return (
    <div className="notion-markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[
          rehypeKatex,
          [
            rehypeHighlight,
            {
              languages: highlightLanguages,
              aliases: highlightAliases,
              detect: false,
            },
          ],
        ]}
        components={markdownComponents}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
