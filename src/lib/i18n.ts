export type AppLang = 'en' | 'pt';

export const LANG_STORAGE_KEY = 'prism_lang_v1';
export const DEFAULT_LANG: AppLang = 'en';

let activeLangCache: AppLang = readStoredLang();

export function readStoredLang(): AppLang {
  if (typeof window === 'undefined') return DEFAULT_LANG;
  try {
    const val = localStorage.getItem(LANG_STORAGE_KEY);
    if (val === 'pt' || val === 'en') return val;
  } catch {
    // ignore storage errors
  }
  return DEFAULT_LANG;
}

export function getCurrentLang(): AppLang {
  return activeLangCache;
}

export function applyLanguagePreference(lang: AppLang): void {
  activeLangCache = lang;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang === 'pt' ? 'pt-PT' : 'en';
  }
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

/**
 * Bilingual inline translator (English default, European Portuguese PT-PT).
 * Keeps Euro (€) and Portuguese context across both languages.
 */
export function translate(lang: AppLang, en: string, pt: string): string {
  return lang === 'pt' ? pt : en;
}

export function txCurrent(en: string, pt: string): string {
  return activeLangCache === 'pt' ? pt : en;
}
