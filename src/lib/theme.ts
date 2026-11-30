/**
 * Light / dark appearance. "auto" follows the system setting.
 * The class is applied before React renders (see index.html) so there is no flash;
 * the dark look itself lives in src/dark.css.
 */

export type ThemePref = 'light' | 'dark' | 'auto';

const KEY = 'rushkit:theme';
const media = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null;

export function getThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'light' || v === 'dark' || v === 'auto') return v;
  } catch {
    /* storage unavailable */
  }
  return 'auto';
}

export const isDarkNow = (pref: ThemePref = getThemePref()) =>
  pref === 'dark' || (pref === 'auto' && !!media?.matches);

export function applyTheme(pref: ThemePref = getThemePref()): void {
  const dark = isDarkNow(pref);
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  root.style.colorScheme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#000000' : '#ffffff');
}

export function setThemePref(pref: ThemePref): void {
  try {
    localStorage.setItem(KEY, pref);
  } catch {
    /* ignore */
  }
  // Smooth cross-fade between the two looks, without animating every hover state
  const root = document.documentElement;
  root.classList.add('theme-switching');
  applyTheme(pref);
  window.setTimeout(() => root.classList.remove('theme-switching'), 350);
}

// Keep "auto" in sync when the system switches (e.g. at sunset on macOS)
media?.addEventListener('change', () => {
  if (getThemePref() === 'auto') applyTheme('auto');
});
