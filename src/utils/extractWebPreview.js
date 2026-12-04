const FENCE_RE = /^\s{0,3}(`{3,}|~{3,})\s*([^\s`~]*)/;

const EXTERNAL_REF_RE = /^(?:https?:|\/\/|data:|blob:|mailto:|tel:|#)/i;
const FULL_HTML_RE = /<!doctype\s+html\b|<html[\s>]/i;

const LINK_TAG_RE = /<link\b[^>]*>/gi;
const LOCAL_SCRIPT_TAG_RE =
  /<script\b([^>]*)\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>(?:\s*<\/script>)?/gi;
const INLINE_SCRIPT_RE = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
const STYLE_ATTR_HREF_RE = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;
const STYLE_ATTR_REL_RE = /\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;

function isExternalUrl(url) {
  return EXTERNAL_REF_RE.test(String(url ?? '').trim());
}

function escapeCloseTag(code, tagName) {
  const re = new RegExp(`</${tagName}`, 'gi');
  return String(code ?? '').replace(re, `<\\/${tagName}`);
}

/**
 * Elimina etiquetas locales que darían error 404 dentro de `srcDoc`
 * (como `<link rel="stylesheet" href="estilos.css">` o `<script src="app.js">`).
 * Mantiene referencias externas (http/https/data/blob).
 */
export function stripLocalAssetReferences(html = '') {
  let result = String(html ?? '');

  result = result.replace(LINK_TAG_RE, (tag) => {
    const relMatch = STYLE_ATTR_REL_RE.exec(tag);
    const relValue = (relMatch?.[1] || relMatch?.[2] || relMatch?.[3] || '').toLowerCase();
    if (!/\bstylesheet\b/.test(relValue)) return tag;

    const hrefMatch = STYLE_ATTR_HREF_RE.exec(tag);
    const hrefValue = hrefMatch?.[1] || hrefMatch?.[2] || hrefMatch?.[3] || '';
    if (!hrefValue || !isExternalUrl(hrefValue)) {
      return '';
    }
    return tag;
  });

  result = result.replace(LOCAL_SCRIPT_TAG_RE, (tag, _attrs, d, s, u) => {
    const src = d || s || u || '';
    if (!src || !isExternalUrl(src)) {
      return '';
    }
    return tag;
  });

  return result;
}

function removeAllScriptTags(html = '') {
  return String(html ?? '').replace(INLINE_SCRIPT_RE, '');
}

function extractBodyAndHeadExtras(fullHtml = '') {
  const cleaned = stripLocalAssetReferences(fullHtml);
  const styleTags = [];
  const headMatch = /<head\b[^>]*>([\s\S]*?)<\/head>/i.exec(cleaned);
  if (headMatch) {
    const styleMatches = headMatch[1].match(/<style\b[\s\S]*?<\/style>/gi) || [];
    styleTags.push(...styleMatches);
  }
  const bodyMatch = /<body\b[^>]*>([\s\S]*?)<\/body>/i.exec(cleaned);
  if (bodyMatch) {
    return {
      headStyles: styleTags.join('\n'),
      bodyHtml: bodyMatch[1].trim(),
    };
  }
  const withoutWrapper = cleaned
    .replace(/<!doctype\s+html[^>]*>/gi, '')
    .replace(/<\/?(?:html|head|body)\b[^>]*>/gi, '')
    .trim();
  return {
    headStyles: styleTags.join('\n'),
    bodyHtml: withoutWrapper,
  };
}

/**
 * Analiza el Markdown de un apunte y extrae bloques `html`, `css` y `js` / `javascript`.
 */
export function extractWebPreview(markdownContent = '') {
  const safeContent = String(markdownContent ?? '').replace(/\r\n/g, '\n');
  const lines = safeContent.split('\n');

  const htmlBlocks = [];
  const cssBlocks = [];
  const jsBlocks = [];

  let activeFence = null;

  for (const line of lines) {
    const match = FENCE_RE.exec(line);

    if (!activeFence) {
      if (match) {
        const marker = match[1];
        const lang = (match[2] || '').toLowerCase();
        activeFence = {
          char: marker[0],
          len: marker.length,
          lang,
          lines: [],
        };
      }
      continue;
    }

    if (
      match &&
      match[1][0] === activeFence.char &&
      match[1].length >= activeFence.len &&
      line.trim().length === match[1].length
    ) {
      const code = activeFence.lines.join('\n').trim();
      const lang = activeFence.lang;

      if (code) {
        if (lang === 'html' || lang === 'htm') {
          htmlBlocks.push({
            index: htmlBlocks.length,
            raw: code,
            isFullDocument: FULL_HTML_RE.test(code),
          });
        } else if (lang === 'css') {
          cssBlocks.push(code);
        } else if (lang === 'js' || lang === 'javascript') {
          jsBlocks.push(code);
        }
      }

      activeFence = null;
      continue;
    }

    activeFence.lines.push(line);
  }

  const hasInlineScript = htmlBlocks.some((b) => {
    const cleaned = stripLocalAssetReferences(b.raw);
    return /<script\b[^>]*>[\s\S]*?<\/script>/i.test(cleaned);
  });

  return {
    hasPreview: htmlBlocks.length > 0,
    hasCss: cssBlocks.length > 0,
    hasJs: jsBlocks.length > 0 || hasInlineScript,
    htmlBlocks,
    cssBlocks,
    jsBlocks,
  };
}

/**
 * Construye el documento HTML final para renderizar dentro de `<iframe srcDoc={...} />`.
 */
export function buildWebPreviewDocument(
  previewData,
  {
    mode = 'combined', // 'combined' | 'single'
    selectedIndex = 0,
    includeJs = false,
  } = {}
) {
  if (!previewData?.hasPreview || !previewData.htmlBlocks?.length) {
    return '';
  }

  const { htmlBlocks, cssBlocks = [], jsBlocks = [] } = previewData;
  const combinedCss = cssBlocks.join('\n\n').trim();
  const combinedJs = includeJs ? jsBlocks.join('\n\n').trim() : '';

  const styleBlock = combinedCss
    ? `<style data-studynotes-css>\n${escapeCloseTag(combinedCss, 'style')}\n</style>`
    : '';
  const scriptBlock = combinedJs
    ? `<script data-studynotes-js>\n${escapeCloseTag(combinedJs, 'script')}\n</script>`
    : '';

  const chosenBlocks =
    mode === 'single' && htmlBlocks.length > 1
      ? [htmlBlocks[selectedIndex] || htmlBlocks[0]]
      : htmlBlocks;

  // Caso 1: un único documento HTML completo (<!DOCTYPE html> o <html>)
  if (chosenBlocks.length === 1 && chosenBlocks[0].isFullDocument) {
    let doc = stripLocalAssetReferences(chosenBlocks[0].raw);
    if (!includeJs) {
      doc = removeAllScriptTags(doc);
    }

    const baseCanvasStyle =
      '<style data-studynotes-base>html{background:#ffffff;color:#111827;}</style>';

    if (/<head\b[^>]*>/i.test(doc)) {
      doc = doc.replace(/<head\b[^>]*>/i, (m) => `${m}\n${baseCanvasStyle}`);
    } else if (/<html\b[^>]*>/i.test(doc)) {
      doc = doc.replace(/<html\b[^>]*>/i, (m) => `${m}\n<head>${baseCanvasStyle}</head>`);
    } else {
      doc = `${baseCanvasStyle}\n${doc}`;
    }

    if (styleBlock) {
      if (/<\/head>/i.test(doc)) {
        doc = doc.replace(/<\/head>/i, `${styleBlock}\n</head>`);
      } else if (/<body\b[^>]*>/i.test(doc)) {
        doc = doc.replace(/<body\b[^>]*>/i, (m) => `${styleBlock}\n${m}`);
      } else {
        doc = `${styleBlock}\n${doc}`;
      }
    }

    if (scriptBlock) {
      if (/<\/body>/i.test(doc)) {
        doc = doc.replace(/<\/body>/i, `${scriptBlock}\n</body>`);
      } else if (/<\/html>/i.test(doc)) {
        doc = doc.replace(/<\/html>/i, `${scriptBlock}\n</html>`);
      } else {
        doc = `${doc}\n${scriptBlock}`;
      }
    }

    return doc;
  }

  // Caso 2: uno o varios fragmentos, o varios documentos combinados
  const extraHeadStyles = [];
  const bodyParts = chosenBlocks.map((block) => {
    let html = stripLocalAssetReferences(block.raw);
    if (!includeJs) {
      html = removeAllScriptTags(html);
    }
    if (block.isFullDocument) {
      const parts = extractBodyAndHeadExtras(html);
      if (parts.headStyles) extraHeadStyles.push(parts.headStyles);
      return parts.bodyHtml;
    }
    return html;
  });

  const bodyContent =
    bodyParts.length > 1
      ? bodyParts
          .map(
            (part, idx) =>
              `<div data-example="${idx + 1}" style="margin-bottom:20px;">\n${part}\n</div>`
          )
          .join('\n')
      : bodyParts[0] || '';

  return [
    '<!DOCTYPE html>',
    '<html lang="es">',
    '<head>',
    '  <meta charset="UTF-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    '  <style data-studynotes-base>',
    '    html, body { background: #ffffff; color: #111827; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }',
    '    body { margin: 0; padding: 16px; }',
    '  </style>',
    extraHeadStyles.join('\n'),
    styleBlock,
    '</head>',
    '<body>',
    bodyContent,
    scriptBlock,
    '</body>',
    '</html>',
  ]
    .filter(Boolean)
    .join('\n');
}
