import { L } from '../lib/i18n';
/**
 * "Match" LUT generator: statistical colour transfer (Reinhard et al.) in CIELAB,
 * baked into a 33³ 3D LUT (.cube, Iridas/Resolve format).
 */

export interface LabStats {
  mean: [number, number, number];
  std: [number, number, number];
}

export interface MatchSettings {
  strength: number; // 0..1 overall mix
  luminance: number; // 0..1 how much of the lightness transfer to apply
  color: number; // 0..1 how much of the a/b (chroma) transfer to apply
}

export const LUT_SIZE = 33;

const srgbToLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const linearToSrgb = (c: number) =>
  c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(Math.max(0, c), 1 / 2.4) - 0.055;

const Xn = 0.95047;
const Yn = 1.0;
const Zn = 1.08883;
const fLab = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
const fLabInv = (t: number) => (t > 0.206893 ? t * t * t : (t - 16 / 116) / 7.787);

export function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const R = srgbToLinear(r);
  const G = srgbToLinear(g);
  const B = srgbToLinear(b);
  const X = (0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / Xn;
  const Y = (0.2126729 * R + 0.7151522 * G + 0.072175 * B) / Yn;
  const Z = (0.0193339 * R + 0.119192 * G + 0.9503041 * B) / Zn;
  const fx = fLab(X);
  const fy = fLab(Y);
  const fz = fLab(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function labToRgb(L: number, a: number, b: number): [number, number, number] {
  const fy = (L + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  const X = fLabInv(fx) * Xn;
  const Y = fLabInv(fy) * Yn;
  const Z = fLabInv(fz) * Zn;
  const R = 3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z;
  const G = -0.969266 * X + 1.8760108 * Y + 0.041556 * Z;
  const B = 0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z;
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
  return [clamp01(linearToSrgb(R)), clamp01(linearToSrgb(G)), clamp01(linearToSrgb(B))];
}

/** Lab mean / std of an image (pixels sampled with a stride, extremes ignored). */
export function computeLabStats(data: Uint8ClampedArray): LabStats {
  const sum = [0, 0, 0];
  const sq = [0, 0, 0];
  let n = 0;
  const stride = Math.max(1, Math.floor(data.length / 4 / 120_000)) * 4;
  for (let i = 0; i < data.length; i += stride) {
    if (data[i + 3] < 128) continue;
    const lab = rgbToLab(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255);
    if (lab[0] < 1 || lab[0] > 99.5) continue; // clipped blacks/whites skew the stats
    for (let c = 0; c < 3; c++) {
      sum[c] += lab[c];
      sq[c] += lab[c] * lab[c];
    }
    n++;
  }
  if (n === 0) return { mean: [50, 0, 0], std: [20, 10, 10] };
  const mean = sum.map((s) => s / n) as [number, number, number];
  const std = sq.map((s, c) => Math.sqrt(Math.max(1e-6, s / n - mean[c] * mean[c]))) as [
    number,
    number,
    number,
  ];
  return { mean, std };
}

/** Build the transfer function source → reference. */
export function makeTransfer(src: LabStats, ref: LabStats, s: MatchSettings) {
  const ratio = (c: number) => Math.min(2.5, Math.max(0.4, ref.std[c] / Math.max(1e-3, src.std[c])));
  const k = [ratio(0), ratio(1), ratio(2)];
  return (r: number, g: number, b: number): [number, number, number] => {
    const lab = rgbToLab(r, g, b);
    const out: [number, number, number] = [0, 0, 0];
    for (let c = 0; c < 3; c++) {
      const matched = (lab[c] - src.mean[c]) * k[c] + ref.mean[c];
      const amount = c === 0 ? s.luminance : s.color;
      out[c] = lab[c] + (matched - lab[c]) * amount;
    }
    const rgb = labToRgb(out[0], out[1], out[2]);
    return [
      r + (rgb[0] - r) * s.strength,
      g + (rgb[1] - g) * s.strength,
      b + (rgb[2] - b) * s.strength,
    ];
  };
}

/** Bake a transfer into a flat RGB LUT (R fastest, like the .cube spec). */
export function bakeLut(transfer: (r: number, g: number, b: number) => [number, number, number]): Float32Array {
  const N = LUT_SIZE;
  const lut = new Float32Array(N * N * N * 3);
  let o = 0;
  for (let b = 0; b < N; b++) {
    for (let g = 0; g < N; g++) {
      for (let r = 0; r < N; r++) {
        const out = transfer(r / (N - 1), g / (N - 1), b / (N - 1));
        lut[o++] = out[0];
        lut[o++] = out[1];
        lut[o++] = out[2];
      }
    }
  }
  return lut;
}

/** Apply a baked LUT to RGBA pixels with trilinear interpolation (preview = exact export). */
export function applyLut(src: Uint8ClampedArray, dst: Uint8ClampedArray, lut: Float32Array): void {
  const N = LUT_SIZE;
  const max = N - 1;
  const idx = (r: number, g: number, b: number) => ((b * N + g) * N + r) * 3;
  for (let i = 0; i < src.length; i += 4) {
    const fr = (src[i] / 255) * max;
    const fg = (src[i + 1] / 255) * max;
    const fb = (src[i + 2] / 255) * max;
    const r0 = Math.floor(fr), g0 = Math.floor(fg), b0 = Math.floor(fb);
    const r1 = Math.min(max, r0 + 1), g1 = Math.min(max, g0 + 1), b1 = Math.min(max, b0 + 1);
    const dr = fr - r0, dg = fg - g0, db = fb - b0;
    for (let c = 0; c < 3; c++) {
      const c000 = lut[idx(r0, g0, b0) + c], c100 = lut[idx(r1, g0, b0) + c];
      const c010 = lut[idx(r0, g1, b0) + c], c110 = lut[idx(r1, g1, b0) + c];
      const c001 = lut[idx(r0, g0, b1) + c], c101 = lut[idx(r1, g0, b1) + c];
      const c011 = lut[idx(r0, g1, b1) + c], c111 = lut[idx(r1, g1, b1) + c];
      const c00 = c000 + (c100 - c000) * dr;
      const c10 = c010 + (c110 - c010) * dr;
      const c01 = c001 + (c101 - c001) * dr;
      const c11 = c011 + (c111 - c011) * dr;
      const c0 = c00 + (c10 - c00) * dg;
      const c1 = c01 + (c11 - c01) * dg;
      dst[i + c] = Math.round((c0 + (c1 - c0) * db) * 255);
    }
    dst[i + 3] = src[i + 3];
  }
}

export function lutToCube(lut: Float32Array, title: string): string {
  const lines = [
    `# Created with RushKit — LUT creator (color transfer)`,
    `TITLE "${title.replace(/"/g, "'")}"`,
    `LUT_3D_SIZE ${LUT_SIZE}`,
    'DOMAIN_MIN 0.0 0.0 0.0',
    'DOMAIN_MAX 1.0 1.0 1.0',
    '',
  ];
  for (let i = 0; i < lut.length; i += 3) {
    lines.push(`${lut[i].toFixed(6)} ${lut[i + 1].toFixed(6)} ${lut[i + 2].toFixed(6)}`);
  }
  return lines.join('\n') + '\n';
}

/** Decode an image file into pixels, downscaled so its longest side ≤ maxSide. */
export async function loadImagePixels(
  file: File,
  maxSide: number
): Promise<{ data: ImageData; url: string }> {
  const fileUrl = URL.createObjectURL(file);
  let source: CanvasImageSource;
  let sw: number;
  let sh: number;
  if (file.type.startsWith('video')) {
    // Grab a representative frame (1 s in, or the middle of very short clips)
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.src = fileUrl;
    await new Promise<void>((res, rej) => {
      video.onloadedmetadata = () => res();
      video.onerror = () => rej(new Error(L('Vidéo illisible', 'Unreadable video')));
    });
    video.currentTime = Math.min(1, (video.duration || 2) / 2);
    await new Promise<void>((res) => {
      video.onseeked = () => res();
    });
    source = video;
    sw = video.videoWidth;
    sh = video.videoHeight;
  } else {
    const img = new Image();
    img.src = fileUrl;
    await img.decode();
    source = img;
    sw = img.naturalWidth;
    sh = img.naturalHeight;
  }
  const s = Math.min(1, maxSide / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * s));
  const h = Math.max(1, Math.round(sh * s));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error(L('Canvas indisponible', 'Canvas unavailable'));
  ctx.drawImage(source, 0, 0, w, h);
  URL.revokeObjectURL(fileUrl);
  // Return a still-image URL for thumbnails (works for both images and video frames)
  const url = c.toDataURL('image/jpeg', 0.85);
  return { data: ctx.getImageData(0, 0, w, h), url };
}
