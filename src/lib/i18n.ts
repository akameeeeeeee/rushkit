/**
 * Four-language UI: English by default, French, Spanish and German on request from the ••• menu.
 * Strings are written in place as L('français', 'English'), so each text stays next to its
 * French and English versions. Spanish and German come from tables keyed by the English text
 * (src/lib/locales/*.json); a missing entry falls back to English.
 * Run `node scripts/extract-strings.mjs` to list the English strings the tables must cover.
 * The language is read once at startup; switching reloads the page, which also re-evaluates
 * the static data tables (asset names, presets…).
 */
import es from './locales/es.json';
import de from './locales/de.json';

export type Lang = 'en' | 'fr' | 'es' | 'de';

const KEY = 'rushkit:lang';
const LANGS: Lang[] = ['en', 'fr', 'es', 'de'];

function detect(): Lang {
  try {
    const saved = localStorage.getItem(KEY) as Lang | null;
    if (saved && LANGS.includes(saved)) return saved;
  } catch {
    /* storage unavailable */
  }
  // English for every first visit; other languages only once chosen in the ••• menu
  return 'en';
}

export const LANG: Lang = detect();
export const isEn = LANG === 'en';
export const isFr = LANG === 'fr';

const TABLE: Record<string, string> | null = LANG === 'es' ? es : LANG === 'de' ? de : null;

/** Pick the text for the current language. */
export const L = (fr: string, en: string): string => (isFr ? fr : TABLE ? (TABLE[en] ?? en) : en);

/** Same as L, with {0}, {1}… placeholders filled from the extra arguments. */
export const Lf = (fr: string, en: string, ...args: unknown[]): string =>
  L(fr, en).replace(/\{(\d+)\}/g, (_, i: string) => String(args[Number(i)]));

/** Number formatting locale. */
export const NUM_LOCALE = { en: 'en-US', fr: 'fr-FR', es: 'es-ES', de: 'de-DE' }[LANG];

/** French, Spanish and German write decimals with a comma. */
export const decimalComma = LANG !== 'en';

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

if (typeof document !== 'undefined') {
  document.documentElement.lang = LANG;
  const title = {
    en: null,
    fr: 'RushKit — La boîte à outils du monteur, dans votre navigateur',
    es: 'RushKit — La caja de herramientas del editor de vídeo, en tu navegador',
    de: 'RushKit — Der Werkzeugkasten für Videoeditoren, im Browser',
  }[LANG];
  if (title) document.title = title;
}
