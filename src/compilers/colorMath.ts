import type { ColorParams } from '../types/forge';

/**
 * Clamp a number to [0, 1].
 */
export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

/**
 * Standard Hermite smoothstep interpolation matching GLSL/DCTL smoothstep(edge0, edge1, x).
 */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Convert a CSS hex string (#rrggbb, rrggbb, or #rgb) into normalized [0..1] RGB components.
 */
export function hexToRgb01(hex: string): [number, number, number] {
  const cleaned = (hex || '').trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    const r = parseInt(cleaned.slice(0, 2), 16) / 255;
    const g = parseInt(cleaned.slice(2, 4), 16) / 255;
    const b = parseInt(cleaned.slice(4, 6), 16) / 255;
    return [r, g, b];
  }
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = parseInt(cleaned[0] + cleaned[0], 16) / 255;
    const g = parseInt(cleaned[1] + cleaned[1], 16) / 255;
    const b = parseInt(cleaned[2] + cleaned[2], 16) / 255;
    return [r, g, b];
  }
  return [0.5, 0.5, 0.5];
}

/**
 * Slugify a preset name safely for cross-platform filenames (Windows/macOS/Linux).
 */
export function sanitizeFilename(name: string): string {
  const normalized = (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56);

  return normalized.length > 0 ? normalized : 'rushkit-preset';
}

/**
 * Convert a preset name into a safe PascalCase identifier for Lua/C/ExtendScript symbols.
 */
export function sanitizeIdentifier(name: string, prefix = 'FF_'): string {
  const tokens = (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length === 0) {
    return `${prefix}Preset`;
  }

  const body = tokens
    .map((token) => token.charAt(0).toUpperCase() + token.slice(1).toLowerCase())
    .join('')
    .slice(0, 42);

  return `${prefix}${body}`;
}

/**
 * Escape XML special characters for Premiere Pro .prfpset output.
 */
export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Escape a double-quoted string for JS/ExtendScript/Lua/C literals.
 */
export function escapeQuotedString(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, ' ');
}

/**
 * Format a floating-point number with fixed precision and no "-0.000".
 */
export function fmtFloat(value: number, digits = 4): string {
  const safe = Number.isFinite(value) ? value : 0;
  const fixed = safe.toFixed(digits);
  return fixed === `-${(0).toFixed(digits)}` ? (0).toFixed(digits) : fixed;
}

/**
 * Deterministic CPU color grading pipeline matching the WebGL & DCTL color stage.
 * Evaluates Exposure (EV), White Balance (Temp/Tint), Highlights/Shadows,
 * Contrast, Saturation, Split Toning, and Matte Black Fade.
 */
export function evaluateColorGrade(
  rIn: number,
  gIn: number,
  bIn: number,
  color: ColorParams
): [number, number, number] {
  let r = clamp01(rIn);
  let g = clamp01(gIn);
  let b = clamp01(bIn);

  if (!color.enabled) {
    return [r, g, b];
  }

  // 1. Exposure (EV stops)
  const expMult = Math.pow(2, color.exposure);
  r *= expMult;
  g *= expMult;
  b *= expMult;

  // 2. Temperature (warm amber <-> cool blue) & Tint (green <-> magenta)
  const temp = color.temperature;
  const tint = color.tint;
  r *= Math.max(0.05, 1 + temp * 0.22 + tint * 0.08);
  g *= Math.max(0.05, 1 - tint * 0.16);
  b *= Math.max(0.05, 1 - temp * 0.22 + tint * 0.08);

  // 3. Highlights & Shadows tonal shaping (Rec.709 luma masks)
  const lumaPre = clamp01(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const shadowMask = (1 - lumaPre) * (1 - lumaPre);
  const highlightMask = lumaPre * lumaPre;
  const toneShift = color.shadows * 0.32 * shadowMask + color.highlights * 0.32 * highlightMask;
  r = Math.max(0, r + toneShift);
  g = Math.max(0, g + toneShift);
  b = Math.max(0, b + toneShift);

  // 4. Filmic contrast around 0.5 mid-grey pivot
  const contrastSlope = 1 + color.contrast * 0.85;
  r = clamp01((r - 0.5) * contrastSlope + 0.5);
  g = clamp01((g - 0.5) * contrastSlope + 0.5);
  b = clamp01((b - 0.5) * contrastSlope + 0.5);

  // 5. Chromatic saturation around Rec.709 luminance
  const satMult = Math.max(0, 1 + color.saturation);
  const lumaSat = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  r = clamp01(lumaSat + (r - lumaSat) * satMult);
  g = clamp01(lumaSat + (g - lumaSat) * satMult);
  b = clamp01(lumaSat + (b - lumaSat) * satMult);

  // 6. Split Toning (shadows -> shadowTintHex, highlights -> highlightTintHex)
  if (color.splitToneStrength > 0.0001) {
    const [sr, sg, sb] = hexToRgb01(color.shadowTintHex);
    const [hr, hg, hb] = hexToRgb01(color.highlightTintHex);
    const lumaSplit = clamp01(0.2126 * r + 0.7152 * g + 0.0722 * b);
    const sWeight = (1 - smoothstep(0.05, 0.65, lumaSplit)) * color.splitToneStrength * 0.42;
    const hWeight = smoothstep(0.35, 0.95, lumaSplit) * color.splitToneStrength * 0.42;

    r = clamp01(r + (sr - r) * sWeight + (hr - r) * hWeight);
    g = clamp01(g + (sg - g) * sWeight + (hg - g) * hWeight);
    b = clamp01(b + (sb - b) * sWeight + (hb - b) * hWeight);
  }

  // 7. Matte lifted black floor (fade)
  const fade = Math.max(0, Math.min(0.5, color.fade));
  if (fade > 0.0001) {
    const lift = fade * 0.45;
    const scale = 1 - lift;
    r = clamp01(lift + r * scale);
    g = clamp01(lift + g * scale);
    b = clamp01(lift + b * scale);
  }

  return [clamp01(r), clamp01(g), clamp01(b)];
}
