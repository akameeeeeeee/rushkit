/**
 * Two-language UI (French by default, English).
 * Strings are written in place as L('français', 'English'), so each text stays next to its
 * translation. The language is read once at startup; switching reloads the page, which also
 * re-evaluates the static data tables (asset names, presets…).
 */

export type Lang = 'fr' | 'en';

const KEY = 'rushkit:lang';

function detect(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'fr' || saved === 'en') return saved;
  } catch {
    /* storage unavailable */
  }
  const nav = typeof navigator !== 'undefined' ? navigator.language || '' : '';
  return nav && !nav.toLowerCase().startsWith('fr') ? 'en' : 'fr';
}

export const LANG: Lang = detect();
export const isEn = LANG === 'en';

/** Pick the text for the current language. */
export const L = (fr: string, en: string): string => (isEn ? en : fr);

/** Number formatting locale (decimal comma in French). */
export const NUM_LOCALE = isEn ? 'en-US' : 'fr-FR';

export function setLang(next: Lang): void {
  if (next === LANG) return;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* ignore */
  }
  document.documentElement.lang = next;
  window.location.reload();
}

if (typeof document !== 'undefined') document.documentElement.lang = LANG;

if (typeof document !== 'undefined' && isEn) {
  document.title = 'RushKit — The video editor’s toolkit, in your browser';
}
