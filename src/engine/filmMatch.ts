import { L } from '../lib/i18n';
import type { EffectStack } from '../types/forge';
import { clampEffectStack } from '../lib/presets';

export interface CinemaReference {
  id: string;
  title: string;
  film: string;
  palette: [string, string, string, string];
  description: string;
  colorPatch: Partial<EffectStack['color']>;
  opticsPatch?: Partial<EffectStack['optics']>;
}

export interface FilmMatchAnalysis {
  dominantPalette: string[];
  shadowHex: string;
  highlightHex: string;
  avgLuma: number;
  contrastSpread: number;
  matchedStack: EffectStack;
  summary: string;
}

export const CINEMA_REFERENCES: CinemaReference[] = [
  {
    id: 'dune-arrakis',
    title: L('Désert doré', 'Golden desert'),
    film: L('Ocre, noirs poussiéreux', 'Ochre, dusty blacks'),
    palette: ['#241b14', '#6b4c30', '#c48d52', '#ebd0a2'],
    description:
      L('Hautes lumières ocre désertique, noirs poussiéreux relevés en matte, saturation contenue et halation chaude subtile.', 'Desert-ochre highlights, dusty matte blacks, restrained saturation and subtle warm halation.'),
    colorPatch: {
      enabled: true,
      exposure: 0.06,
      contrast: 0.22,
      saturation: -0.14,
      temperature: 0.36,
      tint: -0.02,
      highlights: 0.08,
      shadows: 0.04,
      fade: 0.14,
      shadowTintHex: '#2b1e16',
      highlightTintHex: '#e2a964',
      splitToneStrength: 0.48,
    },
    opticsPatch: {
      enabled: true,
      halation: 0.34,
      bloom: 0.26,
      chromaticAberration: 0.12,
      grain: 0.22,
      vignette: 0.38,
      blur: 0,
    },
  },
  {
    id: 'blade-runner',
    title: L('Néon futuriste', 'Futuristic neon'),
    film: L('Sarcelle et orange brûlé', 'Teal and burnt orange'),
    palette: ['#072630', '#125c6b', '#d96b27', '#ffb454'],
    description:
      L('Ombres sarcelle électrique, hautes lumières brume ambre et orange profond, contraste marqué et bloom atmosphérique.', 'Electric teal shadows, amber-haze and deep orange highlights, strong contrast and atmospheric bloom.'),
    colorPatch: {
      enabled: true,
      exposure: -0.04,
      contrast: 0.44,
      saturation: 0.24,
      temperature: 0.16,
      tint: -0.06,
      highlights: 0.18,
      shadows: -0.22,
      fade: 0.06,
      shadowTintHex: '#083c4a',
      highlightTintHex: '#ff8a36',
      splitToneStrength: 0.72,
    },
    opticsPatch: {
      enabled: true,
      halation: 0.46,
      bloom: 0.62,
      chromaticAberration: 0.24,
      grain: 0.2,
      vignette: 0.48,
      blur: 0.04,
    },
  },
  {
    id: 'matrix-cyber',
    title: L('Code vert', 'Green code'),
    film: L('Émeraude, contraste nerveux', 'Emerald, punchy contrast'),
    palette: ['#08170e', '#144225', '#348c4d', '#b8e0b4'],
    description:
      L('Ombres et tons moyens émeraude phosphore, contraste nerveux, noirs tendus et grain argentique discret.', 'Phosphor-emerald shadows and mids, punchy contrast, tight blacks and discreet film grain.'),
    colorPatch: {
      enabled: true,
      exposure: -0.06,
      contrast: 0.42,
      saturation: -0.08,
      temperature: -0.14,
      tint: -0.48,
      highlights: 0.1,
      shadows: -0.24,
      fade: 0.04,
      shadowTintHex: '#0b2e19',
      highlightTintHex: '#9be0a8',
      splitToneStrength: 0.56,
    },
    opticsPatch: {
      enabled: true,
      halation: 0.16,
      bloom: 0.28,
      chromaticAberration: 0.16,
      grain: 0.3,
      vignette: 0.44,
      blur: 0,
    },
  },
  {
    id: 'grand-budapest',
    title: L('Pastel symétrique', 'Symmetric pastel'),
    film: L('Rose pêche, lumière douce', 'Peach pink, soft light'),
    palette: ['#4d2c4a', '#c97b96', '#f4b6a6', '#fce7d2'],
    description:
      L('Hautes lumières rose pêche, exposition chaude et aérienne, ombres relevées et diffusion douce Pro-Mist.', 'Peach-pink highlights, warm airy exposure, lifted shadows and soft Pro-Mist diffusion.'),
    colorPatch: {
      enabled: true,
      exposure: 0.2,
      contrast: -0.08,
      saturation: 0.14,
      temperature: 0.2,
      tint: 0.18,
      highlights: 0.14,
      shadows: 0.24,
      fade: 0.16,
      shadowTintHex: '#432745',
      highlightTintHex: '#ffc4b8',
      splitToneStrength: 0.46,
    },
    opticsPatch: {
      enabled: true,
      halation: 0.32,
      bloom: 0.68,
      chromaticAberration: 0.08,
      grain: 0.16,
      vignette: 0.2,
      blur: 0.1,
    },
  },
];

const SAMPLE_WIDTH = 96;
const SAMPLE_HEIGHT = 54;
const PALETTE_SWATCH_COUNT = 5;

interface RgbSample {
  r: number;
  g: number;
  b: number;
  luma: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(edge1 - edge0, 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

function rec709Luma(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function rgbToHex(r: number, g: number, b: number): string {
  const toByte = (v: number): string =>
    Math.round(clamp(v, 0, 1) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

function cleanReferenceFileName(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '');
  const cleaned = withoutExt
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) {
    return 'Reference';
  }
  return cleaned.slice(0, 46).trim();
}

function percentileFromSorted(sorted: number[], p: number): number {
  if (sorted.length === 0) {
    return 0;
  }
  const idx = clamp(p, 0, 1) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) {
    return sorted[lo];
  }
  const t = idx - lo;
  return sorted[lo] * (1 - t) + sorted[hi] * t;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = 'async';

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Unable to decode reference image "${file.name}".`));
    };

    img.src = objectUrl;
  });
}

function extractDominantPalette(samples: RgbSample[], count: number): string[] {
  if (samples.length === 0) {
    return ['#14161b', '#3a424d', '#6e7987', '#a6b0bd', '#dde3ea'].slice(0, count);
  }

  // Sort a copy by luminance to seed deterministic, well-spaced initial centroids
  const byLuma = [...samples].sort((a, b) => a.luma - b.luma);
  const centroids: Array<{ r: number; g: number; b: number }> = [];

  for (let i = 0; i < count; i++) {
    const q = (i + 0.5) / count;
    const seed = byLuma[Math.min(byLuma.length - 1, Math.floor(q * byLuma.length))];
    centroids.push({ r: seed.r, g: seed.g, b: seed.b });
  }

  // Deterministic k-means refinement (8 iterations on <= 5,184 pixels is <2ms)
  const iterations = 8;
  for (let iter = 0; iter < iterations; iter++) {
    const sumR = new Float64Array(count);
    const sumG = new Float64Array(count);
    const sumB = new Float64Array(count);
    const counts = new Uint32Array(count);

    for (let i = 0; i < samples.length; i++) {
      const px = samples[i];
      let bestIdx = 0;
      let bestDist = Infinity;

      for (let c = 0; c < count; c++) {
        const dr = px.r - centroids[c].r;
        const dg = px.g - centroids[c].g;
        const db = px.b - centroids[c].b;
        const dist = dr * dr + dg * dg + db * db;
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = c;
        }
      }

      sumR[bestIdx] += px.r;
      sumG[bestIdx] += px.g;
      sumB[bestIdx] += px.b;
      counts[bestIdx] += 1;
    }

    for (let c = 0; c < count; c++) {
      if (counts[c] > 0) {
        centroids[c].r = sumR[c] / counts[c];
        centroids[c].g = sumG[c] / counts[c];
        centroids[c].b = sumB[c] / counts[c];
      }
    }
  }

  // Sort final swatches dark -> light by Rec.709 luminance
  centroids.sort(
    (a, b) => rec709Luma(a.r, a.g, a.b) - rec709Luma(b.r, b.g, b.b)
  );

  return centroids.map((c) => rgbToHex(c.r, c.g, c.b));
}

function buildSummary(params: {
  avgLuma: number;
  contrastSpread: number;
  temperature: number;
  tint: number;
  saturation: number;
  fade: number;
  shadowHex: string;
  highlightHex: string;
}): string {
  const keyLabel =
    params.avgLuma < 0.34
      ? L('Low-key sombre', 'Dark low-key')
      : params.avgLuma > 0.6
        ? L('High-key lumineux', 'Bright high-key')
        : L('Exposition équilibrée', 'Balanced exposure');

  const contrastLabel =
    params.contrastSpread > 0.68
      ? L('contraste ciné marqué', 'strong cinema contrast')
      : params.contrastSpread < 0.42
        ? L('contraste doux', 'soft contrast')
        : L('contraste modéré', 'moderate contrast');

  let wbLabel = L('balance neutre', 'neutral balance');
  if (params.temperature > 0.12) {
    wbLabel = L('dominante chaude', 'warm cast');
  } else if (params.temperature < -0.12) {
    wbLabel = L('dominante froide', 'cool cast');
  }

  if (params.tint < -0.14) {
    wbLabel += L('/ teinte verte', '/ green tint');
  } else if (params.tint > 0.14) {
    wbLabel += L('/ teinte magenta', '/ magenta tint');
  }

  const extras: string[] = [];
  if (params.saturation < -0.55) {
    extras.push(L('désaturé / monochrome', 'desaturated / monochrome'));
  } else if (params.saturation > 0.2) {
    extras.push(L('chroma riche', 'rich chroma'));
  }
  if (params.fade >= 0.08) {
    extras.push(L('noirs matte relevés', 'lifted matte blacks'));
  }

  const extraPart = extras.length > 0 ? `, ${extras.join(', ')}` : '';
  return `${keyLabel}, ${contrastLabel}, ${wbLabel}${extraPart} — split tone ${params.shadowHex} → ${params.highlightHex}.`;
}

export async function matchFilmReferenceImage(
  file: File,
  currentStack: EffectStack
): Promise<FilmMatchAnalysis> {
  const img = await loadImageFromFile(file);

  const canvas = document.createElement('canvas');
  canvas.width = SAMPLE_WIDTH;
  canvas.height = SAMPLE_HEIGHT;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context for Film Match analysis.');
  }

  ctx.drawImage(img, 0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);
  const { data } = ctx.getImageData(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);

  const samples: RgbSample[] = [];
  const lumas: number[] = [];

  let lumaSum = 0;
  let satWeightedSum = 0;
  let satWeightTotal = 0;
  let tempBiasSum = 0;
  let tintBiasSum = 0;
  let wbWeightTotal = 0;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 16) {
      continue;
    }

    const r = data[i] / 255;
    const g = data[i + 1] / 255;
    const b = data[i + 2] / 255;
    const luma = rec709Luma(r, g, b);

    samples.push({ r, g, b, luma });
    lumas.push(luma);
    lumaSum += luma;

    // Chroma / HSV saturation weighted away from near-black noise
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const delta = maxC - minC;
    const hsvSat = maxC > 1e-4 ? delta / maxC : 0;
    const satWeight = smoothstep(0.05, 0.24, maxC);
    satWeightedSum += hsvSat * satWeight;
    satWeightTotal += satWeight;

    // White balance bias weighted toward midtones so clipped blacks/whites don't skew WB
    const wbWeight =
      smoothstep(0.06, 0.22, luma) * (1 - smoothstep(0.84, 0.98, luma)) + 0.15;
    tempBiasSum += (r - b) * wbWeight;
    tintBiasSum += ((r + b) * 0.5 - g) * wbWeight;
    wbWeightTotal += wbWeight;
  }

  const pixelCount = samples.length;
  if (pixelCount === 0) {
    throw new Error('Reference image contains no visible pixels to analyze.');
  }

  lumas.sort((a, b) => a - b);

  const avgLuma = lumaSum / pixelCount;
  const p05 = percentileFromSorted(lumas, 0.05);
  const p10 = percentileFromSorted(lumas, 0.1);
  const p25 = percentileFromSorted(lumas, 0.25);
  const p75 = percentileFromSorted(lumas, 0.75);
  const p90 = percentileFromSorted(lumas, 0.9);
  const contrastSpread = clamp(p90 - p10, 0, 1);

  const avgSat = satWeightTotal > 1e-4 ? satWeightedSum / satWeightTotal : 0;
  const tempBias = wbWeightTotal > 1e-4 ? tempBiasSum / wbWeightTotal : 0;
  const tintBias = wbWeightTotal > 1e-4 ? tintBiasSum / wbWeightTotal : 0;

  // Average shadow RGB (bottom 25% luma) and average highlight RGB (top 25% luma)
  let shR = 0;
  let shG = 0;
  let shB = 0;
  let shCount = 0;

  let hiR = 0;
  let hiG = 0;
  let hiB = 0;
  let hiCount = 0;

  for (let i = 0; i < samples.length; i++) {
    const px = samples[i];
    if (px.luma <= p25) {
      shR += px.r;
      shG += px.g;
      shB += px.b;
      shCount += 1;
    }
    if (px.luma >= p75) {
      hiR += px.r;
      hiG += px.g;
      hiB += px.b;
      hiCount += 1;
    }
  }

  if (shCount > 0) {
    shR /= shCount;
    shG /= shCount;
    shB /= shCount;
  }
  if (hiCount > 0) {
    hiR /= hiCount;
    hiG /= hiCount;
    hiB /= hiCount;
  }

  const shadowHex = rgbToHex(shR, shG, shB);
  const highlightHex = rgbToHex(hiR, hiG, hiB);
  const dominantPalette = extractDominantPalette(samples, PALETTE_SWATCH_COUNT);

  // Calibrated mathematical mapping from measured still statistics -> EffectStack
  const exposure = clamp((avgLuma - 0.45) * 1.45, -0.85, 0.85);
  const contrast = clamp((contrastSpread - 0.56) * 1.35 + 0.08, -0.45, 0.72);

  let saturation: number;
  if (avgSat < 0.08) {
    // Near-monochrome / B&W film still
    saturation = clamp(-1 + (avgSat / 0.08) * 0.22, -1, -0.78);
  } else {
    saturation = clamp((avgSat - 0.36) * 1.45, -0.82, 0.55);
  }

  const temperature = clamp(tempBias * 1.85, -0.65, 0.65);
  const tint = clamp(tintBias * 2.1, -0.65, 0.65);
  const fade = clamp((p05 - 0.03) * 0.95, 0, 0.28);
  const shadows = clamp((p10 - 0.11) * 1.35, -0.35, 0.32);
  const highlights = clamp((p90 - 0.76) * 1.1, -0.28, 0.28);

  // Compute split-tone chromatic divergence between shadows & highlights
  const shLuma = rec709Luma(shR, shG, shB);
  const hiLuma = rec709Luma(hiR, hiG, hiB);
  const shChromaVec = [shR - shLuma, shG - shLuma, shB - shLuma];
  const hiChromaVec = [hiR - hiLuma, hiG - hiLuma, hiB - hiLuma];

  const shChromaMag = Math.hypot(shChromaVec[0], shChromaVec[1], shChromaVec[2]);
  const hiChromaMag = Math.hypot(hiChromaVec[0], hiChromaVec[1], hiChromaVec[2]);
  const splitDivergence = Math.hypot(
    hiChromaVec[0] - shChromaVec[0],
    hiChromaVec[1] - shChromaVec[1],
    hiChromaVec[2] - shChromaVec[2]
  );

  const splitToneStrength =
    avgSat < 0.08
      ? 0.1
      : clamp(0.16 + splitDivergence * 1.45 + (shChromaMag + hiChromaMag) * 0.8, 0.18, 0.72);

  // Subtle complementary film optics derived from tonal character
  const warmHighlights = clamp(hiR - hiB, 0, 0.45);
  const halation = clamp(0.16 + warmHighlights * 0.65 + smoothstep(0.68, 0.95, p90) * 0.16, 0.14, 0.52);
  const bloom = clamp(
    0.16 + smoothstep(0.66, 0.96, p90) * 0.22 + smoothstep(0.48, 0.78, avgLuma) * 0.18,
    0.14,
    0.56
  );
  const grain = clamp(0.16 + (1 - avgLuma) * 0.12 + fade * 0.25, 0.14, 0.34);
  const vignette = clamp(0.24 + (1 - avgLuma) * 0.18 + Math.max(0, contrast) * 0.12, 0.2, 0.48);

  const cleanName = cleanReferenceFileName(file.name);
  const matchedStack = clampEffectStack({
    name: `Film Match — ${cleanName}`,
    color: {
      ...currentStack.color,
      enabled: true,
      exposure,
      contrast,
      saturation,
      temperature,
      tint,
      highlights,
      shadows,
      fade,
      shadowTintHex: shadowHex,
      highlightTintHex: highlightHex,
      splitToneStrength,
    },
    optics: {
      ...currentStack.optics,
      enabled: true,
      halation,
      bloom,
      grain,
      vignette,
    },
    motion: {
      ...currentStack.motion,
    },
  });

  const summary = buildSummary({
    avgLuma,
    contrastSpread,
    temperature: matchedStack.color.temperature,
    tint: matchedStack.color.tint,
    saturation: matchedStack.color.saturation,
    fade: matchedStack.color.fade,
    shadowHex,
    highlightHex,
  });

  return {
    dominantPalette,
    shadowHex,
    highlightHex,
    avgLuma: round3(avgLuma),
    contrastSpread: round3(contrastSpread),
    matchedStack,
    summary,
  };
}

export function applyCinemaReference(
  ref: CinemaReference,
  currentStack: EffectStack
): EffectStack {
  const nextOptics = ref.opticsPatch
    ? {
        ...currentStack.optics,
        enabled: ref.opticsPatch.enabled ?? true,
        ...ref.opticsPatch,
      }
    : { ...currentStack.optics };

  return clampEffectStack({
    name: ref.title,
    color: {
      ...currentStack.color,
      enabled: ref.colorPatch.enabled ?? true,
      ...ref.colorPatch,
    },
    optics: nextOptics,
    motion: {
      ...currentStack.motion,
    },
  });
}
