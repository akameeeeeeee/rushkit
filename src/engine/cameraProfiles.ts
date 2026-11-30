import { L } from '../lib/i18n';
/**
 * Camera LOG profiles → Rec.709 display, the "technical" conversion done before any creative
 * grade. Each profile = the manufacturer's published log-to-linear curve + its colour gamut.
 * The same maths runs in the WebGL shader (live preview) and on the CPU (baked into the .cube),
 * so the exported LUT matches the preview.
 */

export type CameraProfileId = 'rec709' | 'slog3' | 'vlog' | 'logc3' | 'clog3' | 'applelog' | 'nlog';

type XY = [number, number];

interface CameraProfile {
  id: CameraProfileId;
  label: string;
  cameras: string;
  /** Index used by the shader's curve switch. */
  curve: number;
  primaries: [XY, XY, XY] | null;
}

const REC2020: [XY, XY, XY] = [
  [0.708, 0.292],
  [0.17, 0.797],
  [0.131, 0.046],
];

export const CAMERA_PROFILES: CameraProfile[] = [
  { id: 'rec709', label: L('Pas de LOG (Rec.709)', 'No LOG (Rec.709)'), cameras: L('Téléphone, caméra en mode standard', 'Phone, camera in standard mode'), curve: 0, primaries: null },
  {
    id: 'slog3',
    label: 'Sony S-Log3',
    cameras: 'FX3, FX30, A7S III, A7 IV, FX6…',
    curve: 1,
    primaries: [
      [0.766, 0.275],
      [0.225, 0.8],
      [0.089, -0.087],
    ],
  },
  {
    id: 'vlog',
    label: 'Panasonic V-Log',
    cameras: 'GH5, GH6, GH7, S5 II, S1H…',
    curve: 2,
    primaries: [
      [0.73, 0.28],
      [0.165, 0.84],
      [0.1, -0.03],
    ],
  },
  {
    id: 'logc3',
    label: 'ARRI LogC3',
    cameras: 'Alexa Mini, Amira, Alexa LF…',
    curve: 3,
    primaries: [
      [0.684, 0.313],
      [0.221, 0.848],
      [0.0861, -0.102],
    ],
  },
  {
    id: 'clog3',
    label: 'Canon C-Log3',
    cameras: 'R5 C, C70, C300 III, R6 II…',
    curve: 4,
    primaries: [
      [0.74, 0.27],
      [0.17, 1.14],
      [0.08, -0.1],
    ],
  },
  { id: 'applelog', label: 'Apple Log', cameras: 'iPhone 15 Pro, 16 Pro, 17 Pro', curve: 5, primaries: REC2020 },
  { id: 'nlog', label: 'Nikon N-Log', cameras: 'Z6 III, Z8, Z9, Zf…', curve: 6, primaries: REC2020 },
];

export const cameraProfileById = (id: CameraProfileId | undefined) =>
  CAMERA_PROFILES.find((p) => p.id === id) ?? CAMERA_PROFILES[0];

// ── Gamut maths ──────────────────────────────────────────────

type M3 = number[]; // row-major 3×3

const D65: XY = [0.3127, 0.329];
const REC709: [XY, XY, XY] = [
  [0.64, 0.33],
  [0.3, 0.6],
  [0.15, 0.06],
];

function inv3(m: M3): M3 {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h;
  const B = -(d * i - f * g);
  const C = d * h - e * g;
  const det = a * A + b * B + c * C;
  return [
    A / det,
    -(b * i - c * h) / det,
    (b * f - c * e) / det,
    B / det,
    (a * i - c * g) / det,
    -(a * f - c * d) / det,
    C / det,
    -(a * h - b * g) / det,
    (a * e - b * d) / det,
  ];
}

function mul3(a: M3, b: M3): M3 {
  const out = new Array(9).fill(0);
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) out[r * 3 + c] += a[r * 3 + k] * b[k * 3 + c];
  return out;
}

/** RGB → XYZ matrix from xy primaries and a white point. */
function rgbToXyz(p: [XY, XY, XY], w: XY = D65): M3 {
  const col = ([x, y]: XY) => [x / y, 1, (1 - x - y) / y];
  const [r, g, b] = p.map(col);
  const m = [r[0], g[0], b[0], r[1], g[1], b[1], r[2], g[2], b[2]];
  const W = col(w);
  const mi = inv3(m);
  const s = [0, 1, 2].map((k) => mi[k * 3] * W[0] + mi[k * 3 + 1] * W[1] + mi[k * 3 + 2] * W[2]);
  return [m[0] * s[0], m[1] * s[1], m[2] * s[2], m[3] * s[0], m[4] * s[1], m[5] * s[2], m[6] * s[0], m[7] * s[1], m[8] * s[2]];
}

const IDENTITY: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const matrixCache = new Map<CameraProfileId, M3>();

/** Camera gamut (linear) → Rec.709 (linear), row-major. */
export function gamutToRec709(id: CameraProfileId): M3 {
  const cached = matrixCache.get(id);
  if (cached) return cached;
  const p = cameraProfileById(id).primaries;
  const m = p ? mul3(inv3(rgbToXyz(REC709)), rgbToXyz(p)) : IDENTITY;
  matrixCache.set(id, m);
  return m;
}

// ── Curves (code value 0–1 → scene-linear reflectance) ───────

export function logToLinear(curve: number, y: number): number {
  switch (curve) {
    case 1: // Sony S-Log3
      return y >= 171.2102946929 / 1023
        ? Math.pow(10, (y * 1023 - 420) / 261.5) * 0.19 - 0.01
        : ((y * 1023 - 95) * 0.01125) / (171.2102946929 - 95);
    case 2: // Panasonic V-Log
      return y < 0.181 ? (y - 0.125) / 5.6 : Math.pow(10, (y - 0.598206) / 0.241514) - 0.00873;
    case 3: // ARRI LogC3 EI 800
      return y > 5.367655 * 0.010591 + 0.092809
        ? (Math.pow(10, (y - 0.385537) / 0.24719) - 0.052272) / 5.555556
        : (y - 0.092809) / 5.367655;
    case 4: // Canon C-Log3
      if (y < 0.097465473) return (-(Math.pow(10, (0.12783901 - y) / 0.36726845) - 1) / 14.98325) * 0.9;
      if (y <= 0.15277891) return ((y - 0.12512219) / 1.9754798) * 0.9;
      return ((Math.pow(10, (y - 0.12240537) / 0.36726845) - 1) / 14.98325) * 0.9;
    case 5: {
      // Apple Log
      const R0 = -0.05641088;
      const c = 47.28711236;
      const Pt = c * Math.pow(0.01 - R0, 2);
      if (y >= Pt) return Math.pow(2, (y - 0.69336945) / 0.08550479) - 0.00964052;
      if (y >= 0) return Math.sqrt(y / c) + R0;
      return R0;
    }
    case 6: // Nikon N-Log
      return y < 452 / 1023 ? Math.pow(y / (650 / 1023), 3) - 0.0075 : Math.exp((y - 619 / 1023) / (150 / 1023));
    default:
      return y;
  }
}

/** Scene-linear → Rec.709 display: soft filmic shoulder (18 % grey ≈ 46 %) then 2.4 gamma. */
export function displayEncode(x: number): number {
  const v = Math.max(0, x);
  const t = (v * (1 + v / 64)) / (1 + v);
  return Math.pow(Math.min(1, t), 1 / 2.4);
}

/** Full input transform for one pixel (CPU path, used to bake the .cube). */
export function cameraToRec709(id: CameraProfileId | undefined, r: number, g: number, b: number): [number, number, number] {
  const prof = cameraProfileById(id);
  if (prof.curve === 0) return [r, g, b];
  const lr = logToLinear(prof.curve, r);
  const lg = logToLinear(prof.curve, g);
  const lb = logToLinear(prof.curve, b);
  const m = gamutToRec709(prof.id);
  return [
    displayEncode(m[0] * lr + m[1] * lg + m[2] * lb),
    displayEncode(m[3] * lr + m[4] * lg + m[5] * lb),
    displayEncode(m[6] * lr + m[7] * lg + m[8] * lb),
  ];
}

/** GLSL twin of logToLinear / displayEncode / cameraToRec709. */
export const CAMERA_PROFILE_GLSL = `
uniform float uInputCurve;
uniform mat3 uInputGamut;

float ff_logToLinear(float y) {
  if (uInputCurve < 0.5) return y;
  if (uInputCurve < 1.5) {
    return y >= 171.2102946929 / 1023.0
      ? pow(10.0, (y * 1023.0 - 420.0) / 261.5) * 0.19 - 0.01
      : ((y * 1023.0 - 95.0) * 0.01125) / (171.2102946929 - 95.0);
  }
  if (uInputCurve < 2.5) {
    return y < 0.181 ? (y - 0.125) / 5.6 : pow(10.0, (y - 0.598206) / 0.241514) - 0.00873;
  }
  if (uInputCurve < 3.5) {
    return y > 5.367655 * 0.010591 + 0.092809
      ? (pow(10.0, (y - 0.385537) / 0.24719) - 0.052272) / 5.555556
      : (y - 0.092809) / 5.367655;
  }
  if (uInputCurve < 4.5) {
    if (y < 0.097465473) return (-(pow(10.0, (0.12783901 - y) / 0.36726845) - 1.0) / 14.98325) * 0.9;
    if (y <= 0.15277891) return ((y - 0.12512219) / 1.9754798) * 0.9;
    return ((pow(10.0, (y - 0.12240537) / 0.36726845) - 1.0) / 14.98325) * 0.9;
  }
  if (uInputCurve < 5.5) {
    float R0 = -0.05641088;
    float c = 47.28711236;
    float Pt = c * (0.01 - R0) * (0.01 - R0);
    if (y >= Pt) return pow(2.0, (y - 0.69336945) / 0.08550479) - 0.00964052;
    if (y >= 0.0) return sqrt(y / c) + R0;
    return R0;
  }
  return y < 452.0 / 1023.0 ? pow(y / (650.0 / 1023.0), 3.0) - 0.0075 : exp((y - 619.0 / 1023.0) / (150.0 / 1023.0));
}

float ff_displayEncode(float x) {
  float v = max(0.0, x);
  float t = (v * (1.0 + v / 64.0)) / (1.0 + v);
  return pow(min(1.0, t), 1.0 / 2.4);
}

vec3 ff_cameraToRec709(vec3 c) {
  if (uInputCurve < 0.5) return c;
  vec3 lin = vec3(ff_logToLinear(c.r), ff_logToLinear(c.g), ff_logToLinear(c.b));
  vec3 g = uInputGamut * lin;
  return vec3(ff_displayEncode(g.r), ff_displayEncode(g.g), ff_displayEncode(g.b));
}
`;
