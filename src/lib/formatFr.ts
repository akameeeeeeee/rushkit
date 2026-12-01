import { decimalComma } from './i18n';

/** Format a number with fixed decimals: decimal comma in French, Spanish and German, dot in English. */
export function fr(value: number, decimals = 1): string {
  const s = value.toFixed(decimals);
  return decimalComma ? s.replace('.', ',') : s;
}
