import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import es from '../i18n/es';
import en from '../i18n/en';

export const LanguageContext = createContext(null);

const STORAGE_KEY = 'daw-notes-lang';
const DICTIONARIES = { es, en };
const LOCALES = { es: 'es-ES', en: 'en-US' };

function detectInitialLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'es' || saved === 'en') return saved;
  } catch {
    // Ignorar errores de almacenamiento
  }
  const candidates =
    typeof navigator !== 'undefined'
      ? navigator.languages?.length
        ? navigator.languages
        : [navigator.language]
      : [];
  const first = (candidates[0] || 'en').toLowerCase();
  return first.startsWith('es') ? 'es' : 'en';
}

function lookup(dict, key) {
  return key.split('.').reduce((acc, part) => (acc == null ? undefined : acc[part]), dict);
}

function interpolate(template, params) {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    params[name] !== undefined && params[name] !== null ? String(params[name]) : match
  );
}

/**
 * Convierte "YYYY-MM-DD" en una fecha local (evita el desfase de zona horaria de new Date('YYYY-MM-DD')).
 */
export function parseDateValue(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const str = String(value);
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (dateOnly) {
    return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

const DATE_PRESETS = {
  short: { day: '2-digit', month: 'short', year: 'numeric' },
  long: { day: 'numeric', month: 'long', year: 'numeric' },
  datetime: { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' },
};

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(detectInitialLanguage);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, [lang]);

  const setLang = useCallback((next) => {
    if (next === 'es' || next === 'en') setLangState(next);
  }, []);

  const locale = LOCALES[lang];

  const t = useCallback(
    (key, params) => {
      let entry = lookup(DICTIONARIES[lang], key);
      if (entry === undefined) entry = lookup(DICTIONARIES.es, key);
      if (entry === undefined) return key;

      // Plurales: { one, other } según Intl.PluralRules y params.count
      if (entry && typeof entry === 'object') {
        const count = Number(params?.count ?? 0);
        const category = new Intl.PluralRules(locale).select(count);
        entry = entry[category] ?? entry.other ?? '';
      }
      return interpolate(String(entry), params);
    },
    [lang, locale]
  );

  const formatDate = useCallback(
    (value, preset = 'short') => {
      const date = parseDateValue(value);
      if (!date) return '';
      const options = typeof preset === 'string' ? DATE_PRESETS[preset] : preset;
      return new Intl.DateTimeFormat(locale, options).format(date);
    },
    [locale]
  );

  const value = useMemo(
    () => ({ lang, setLang, t, formatDate, locale }),
    [lang, setLang, t, formatDate, locale]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
