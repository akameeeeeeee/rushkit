import type {
  ColorParams,
  EffectStack,
  ExportTarget,
  ForgePreset,
  MotionParams,
  OpticsParams,
  TargetMeta,
} from '../types/forge';

export const DEFAULT_COLOR_PARAMS: ColorParams = {
  enabled: true,
  exposure: 0,
  contrast: 0.12,
  saturation: 0.08,
  temperature: 0.05,
  tint: 0,
  highlights: 0,
  shadows: 0,
  fade: 0.04,
  shadowTintHex: '#0e2a47',
  highlightTintHex: '#ffb86c',
  splitToneStrength: 0.18,
};

export const DEFAULT_OPTICS_PARAMS: OpticsParams = {
  enabled: true,
  halation: 0.35,
  bloom: 0.25,
  chromaticAberration: 0.18,
  grain: 0.16,
  vignette: 0.32,
  blur: 0,
};

export const DEFAULT_MOTION_PARAMS: MotionParams = {
  enabled: true,
  shakeAmount: 0.08,
  shakeFrequency: 3.5,
  zoomPunch: 0,
  whipPan: 0,
  glitch: 0,
  crtScanlines: 0,
};

export const DEFAULT_EFFECT_STACK: EffectStack = {
  name: 'Kodak 2383 Halation',
  color: { ...DEFAULT_COLOR_PARAMS },
  optics: { ...DEFAULT_OPTICS_PARAMS },
  motion: { ...DEFAULT_MOTION_PARAMS },
};

export const FORGE_PRESETS: ForgePreset[] = [
  {
    id: 'kodak-2383-halation',
    name: 'Kodak 2383 Halation',
    category: 'Film & Look',
    badge: '35MM',
    accent: '#f59e0b',
    description:
      'Classic 2383 print film density with warm amber highlights, deep cobalt shadows, organic halation bloom, and fine celluloid grain.',
    stack: {
      name: 'Kodak 2383 Halation',
      color: {
        enabled: true,
        exposure: 0.05,
        contrast: 0.24,
        saturation: 0.12,
        temperature: 0.14,
        tint: -0.04,
        highlights: -0.12,
        shadows: -0.1,
        fade: 0.07,
        shadowTintHex: '#0b2540',
        highlightTintHex: '#ffb464',
        splitToneStrength: 0.34,
      },
      optics: {
        enabled: true,
        halation: 0.62,
        bloom: 0.3,
        chromaticAberration: 0.14,
        grain: 0.28,
        vignette: 0.38,
        blur: 0,
      },
      motion: {
        enabled: true,
        shakeAmount: 0.05,
        shakeFrequency: 2.2,
        zoomPunch: 0,
        whipPan: 0,
        glitch: 0,
        crtScanlines: 0,
      },
    },
  },
  {
    id: 'cyberpunk-vhs-glitch',
    name: 'Cyberpunk VHS Glitch',
    category: 'Glitch & Retro',
    badge: 'VHS',
    accent: '#ec4899',
    description:
      'Neon magenta-cyan split grade with heavy chromatic dispersion, analog tape tracking glitches, phosphor scanlines, and jitter.',
    stack: {
      name: 'Cyberpunk VHS Glitch',
      color: {
        enabled: true,
        exposure: 0.08,
        contrast: 0.34,
        saturation: 0.36,
        temperature: -0.22,
        tint: 0.28,
        highlights: 0.18,
        shadows: -0.16,
        fade: 0.09,
        shadowTintHex: '#15083a',
        highlightTintHex: '#ff4fd8',
        splitToneStrength: 0.56,
      },
      optics: {
        enabled: true,
        halation: 0.44,
        bloom: 0.48,
        chromaticAberration: 0.72,
        grain: 0.42,
        vignette: 0.44,
        blur: 0.06,
      },
      motion: {
        enabled: true,
        shakeAmount: 0.18,
        shakeFrequency: 8.5,
        zoomPunch: 0.12,
        whipPan: 0.08,
        glitch: 0.78,
        crtScanlines: 0.58,
      },
    },
  },
  {
    id: 'teal-orange-cinema',
    name: 'Teal & Orange Cinema',
    category: 'Film & Look',
    badge: 'ANAMORPHIC',
    accent: '#06b6d4',
    description:
      'Blockbuster theatrical color separation pushing skin tones warm amber against cool cyan shadow depth with clean lens falloff.',
    stack: {
      name: 'Teal & Orange Cinema',
      color: {
        enabled: true,
        exposure: 0.02,
        contrast: 0.3,
        saturation: 0.18,
        temperature: 0.12,
        tint: -0.08,
        highlights: 0.1,
        shadows: -0.18,
        fade: 0.03,
        shadowTintHex: '#073b4c',
        highlightTintHex: '#ff9248',
        splitToneStrength: 0.58,
      },
      optics: {
        enabled: true,
        halation: 0.26,
        bloom: 0.22,
        chromaticAberration: 0.2,
        grain: 0.14,
        vignette: 0.42,
        blur: 0,
      },
      motion: {
        enabled: false,
        shakeAmount: 0,
        shakeFrequency: 2.0,
        zoomPunch: 0,
        whipPan: 0,
        glitch: 0,
        crtScanlines: 0,
      },
    },
  },
  {
    id: 'hype-zoom-whip',
    name: 'Hype Zoom Whip',
    category: 'Motion & Transition',
    badge: 'KINETIC',
    accent: '#a855f7',
    description:
      'High-impact music video and short-form edit energy combining punch-in zoom, directional whip pan, edge chromatic flare, and punchy contrast.',
    stack: {
      name: 'Hype Zoom Whip',
      color: {
        enabled: true,
        exposure: 0.12,
        contrast: 0.36,
        saturation: 0.24,
        temperature: -0.06,
        tint: 0.06,
        highlights: 0.22,
        shadows: -0.12,
        fade: 0.02,
        shadowTintHex: '#12132e',
        highlightTintHex: '#ffe299',
        splitToneStrength: 0.24,
      },
      optics: {
        enabled: true,
        halation: 0.22,
        bloom: 0.36,
        chromaticAberration: 0.55,
        grain: 0.12,
        vignette: 0.36,
        blur: 0.04,
      },
      motion: {
        enabled: true,
        shakeAmount: 0.34,
        shakeFrequency: 7.4,
        zoomPunch: 0.82,
        whipPan: 0.68,
        glitch: 0.14,
        crtScanlines: 0,
      },
    },
  },
  {
    id: '16mm-handheld-doc',
    name: '16mm Handheld Doc',
    category: 'Film & Look',
    badge: '16MM',
    accent: '#84cc16',
    description:
      'Raw documentary 16mm stock with earthy green-gold undertones, lifted blacks, prominent silver grain, and natural shoulder-rig drift.',
    stack: {
      name: '16mm Handheld Doc',
      color: {
        enabled: true,
        exposure: -0.06,
        contrast: 0.16,
        saturation: -0.14,
        temperature: 0.1,
        tint: -0.12,
        highlights: -0.16,
        shadows: 0.08,
        fade: 0.14,
        shadowTintHex: '#1b2b22',
        highlightTintHex: '#e9d3a1',
        splitToneStrength: 0.32,
      },
      optics: {
        enabled: true,
        halation: 0.38,
        bloom: 0.16,
        chromaticAberration: 0.22,
        grain: 0.64,
        vignette: 0.48,
        blur: 0.05,
      },
      motion: {
        enabled: true,
        shakeAmount: 0.42,
        shakeFrequency: 3.1,
        zoomPunch: 0,
        whipPan: 0,
        glitch: 0,
        crtScanlines: 0,
      },
    },
  },
  {
    id: 'crt-arcade-scan',
    name: 'CRT Arcade Scan',
    category: 'Glitch & Retro',
    badge: 'CRT',
    accent: '#22d3ee',
    description:
      'Phosphor monitor emulation with crisp scanline grille, blooming neon highlights, subtle color fringe, and occasional signal sync drift.',
    stack: {
      name: 'CRT Arcade Scan',
      color: {
        enabled: true,
        exposure: 0.1,
        contrast: 0.28,
        saturation: 0.3,
        temperature: -0.18,
        tint: -0.05,
        highlights: 0.24,
        shadows: -0.14,
        fade: 0.06,
        shadowTintHex: '#041f2b',
        highlightTintHex: '#67e8f9',
        splitToneStrength: 0.4,
      },
      optics: {
        enabled: true,
        halation: 0.28,
        bloom: 0.56,
        chromaticAberration: 0.48,
        grain: 0.22,
        vignette: 0.58,
        blur: 0.08,
      },
      motion: {
        enabled: true,
        shakeAmount: 0.04,
        shakeFrequency: 11.0,
        zoomPunch: 0,
        whipPan: 0,
        glitch: 0.24,
        crtScanlines: 0.92,
      },
    },
  },
  {
    id: 'brutalist-noir',
    name: 'Brutalist Noir',
    category: 'Editorial',
    badge: 'MONO',
    accent: '#e4e4e7',
    description:
      'Stark architectural monochrome with sculpted contrast, crushed silver shadows, crisp specular bloom, and heavy optical vignette.',
    stack: {
      name: 'Brutalist Noir',
      color: {
        enabled: true,
        exposure: -0.04,
        contrast: 0.58,
        saturation: -1,
        temperature: -0.08,
        tint: 0,
        highlights: 0.2,
        shadows: -0.34,
        fade: 0.05,
        shadowTintHex: '#10141c',
        highlightTintHex: '#f4f4f5',
        splitToneStrength: 0.15,
      },
      optics: {
        enabled: true,
        halation: 0.18,
        bloom: 0.26,
        chromaticAberration: 0.06,
        grain: 0.46,
        vignette: 0.62,
        blur: 0,
      },
      motion: {
        enabled: false,
        shakeAmount: 0,
        shakeFrequency: 2.0,
        zoomPunch: 0,
        whipPan: 0,
        glitch: 0,
        crtScanlines: 0,
      },
    },
  },
  {
    id: 'ethereal-dream-bloom',
    name: 'Ethereal Dream Bloom',
    category: 'Editorial',
    badge: 'PRO-MIST',
    accent: '#f472b6',
    description:
      'Heavy 1/2 Pro-Mist diffusion with pastel highlight bloom, soft matte shadows, delicate rose-gold split toning, and dreamy micro-softness.',
    stack: {
      name: 'Ethereal Dream Bloom',
      color: {
        enabled: true,
        exposure: 0.16,
        contrast: -0.1,
        saturation: -0.06,
        temperature: 0.16,
        tint: 0.14,
        highlights: 0.26,
        shadows: 0.22,
        fade: 0.18,
        shadowTintHex: '#2c1e3d',
        highlightTintHex: '#ffd1dc',
        splitToneStrength: 0.42,
      },
      optics: {
        enabled: true,
        halation: 0.54,
        bloom: 0.84,
        chromaticAberration: 0.12,
        grain: 0.14,
        vignette: 0.24,
        blur: 0.22,
      },
      motion: {
        enabled: true,
        shakeAmount: 0.06,
        shakeFrequency: 1.4,
        zoomPunch: 0,
        whipPan: 0,
        glitch: 0,
        crtScanlines: 0,
      },
    },
  },
];

export const EXPORT_TARGET_ORDER: ExportTarget[] = [
  'premiere',
  'afterEffects',
  'resolveDctl',
  'resolveFusion',
  'lutCube',
];

export const TARGET_META: Record<ExportTarget, TargetMeta> = {
  premiere: {
    target: 'premiere',
    label: 'Premiere Pro Preset',
    shortLabel: 'Premiere',
    software: 'Adobe Premiere Pro',
    extension: '.prfpset',
    language: 'xml',
    badge: 'PR',
    accent: '#9999ff',
    description: 'Importable Premiere Pro Effect Preset XML mapping Lumetri, Optics & Transform keyframes.',
  },
  afterEffects: {
    target: 'afterEffects',
    label: 'After Effects Script',
    shortLabel: 'After Effects',
    software: 'Adobe After Effects',
    extension: '.jsx',
    language: 'javascript',
    badge: 'AE',
    accent: '#c084fc',
    description: 'Executable ExtendScript creating an Adjustment Layer with effects and live expressions.',
  },
  resolveDctl: {
    target: 'resolveDctl',
    label: 'DaVinci Resolve DCTL',
    shortLabel: 'Resolve DCTL',
    software: 'DaVinci Resolve Color',
    extension: '.dctl',
    language: 'c',
    badge: 'DCTL',
    accent: '#38bdf8',
    description: 'GPU-accelerated C-like DaVinci Color Transform Language shader with interactive UI sliders.',
  },
  resolveFusion: {
    target: 'resolveFusion',
    label: 'Resolve Fusion Macro',
    shortLabel: 'Fusion',
    software: 'DaVinci Resolve Fusion',
    extension: '.setting',
    language: 'lua',
    badge: 'FUS',
    accent: '#f59e0b',
    description: 'Node-graph MacroOperator tree (ColorCorrector, SoftGlow, FilmGrain, CameraShake) for Fusion.',
  },
  lutCube: {
    target: 'lutCube',
    label: 'Universal 3D LUT',
    shortLabel: '3D LUT',
    software: 'Universal (.cube)',
    extension: '.cube',
    language: 'text',
    badge: 'LUT',
    accent: '#34d399',
    description: 'Industry-standard 33x33x33 Iridas 3D LUT compatible with Premiere, Resolve, FCPX & cameras.',
  },
};

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  const clamped = Math.min(max, Math.max(min, value));
  return Math.round(clamped * 1000) / 1000;
}

function sanitizeHex(value: unknown, fallback: string): string {
  if (typeof value !== 'string') {
    return fallback;
  }
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) {
    return `#${trimmed.toLowerCase()}`;
  }
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
}

function sanitizeBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function cloneEffectStack(stack: EffectStack): EffectStack {
  return {
    name: stack.name,
    color: { ...stack.color },
    optics: { ...stack.optics },
    motion: { ...stack.motion },
    inputProfile: stack.inputProfile,
  };
}

export type PartialEffectStack = {
  name?: string;
  color?: Partial<ColorParams>;
  optics?: Partial<OpticsParams>;
  motion?: Partial<MotionParams>;
};

export function clampEffectStack(input: PartialEffectStack | EffectStack): EffectStack {
  const c = input.color ?? {};
  const o = input.optics ?? {};
  const m = input.motion ?? {};

  const rawName = typeof input.name === 'string' ? input.name.trim() : '';
  const name = rawName.length > 0 ? rawName.slice(0, 64) : DEFAULT_EFFECT_STACK.name;

  return {
    name,
    color: {
      enabled: sanitizeBool(c.enabled, DEFAULT_COLOR_PARAMS.enabled),
      exposure: clampNumber(c.exposure, -2, 2, DEFAULT_COLOR_PARAMS.exposure),
      contrast: clampNumber(c.contrast, -1, 1, DEFAULT_COLOR_PARAMS.contrast),
      saturation: clampNumber(c.saturation, -1, 1, DEFAULT_COLOR_PARAMS.saturation),
      temperature: clampNumber(c.temperature, -1, 1, DEFAULT_COLOR_PARAMS.temperature),
      tint: clampNumber(c.tint, -1, 1, DEFAULT_COLOR_PARAMS.tint),
      highlights: clampNumber(c.highlights, -1, 1, DEFAULT_COLOR_PARAMS.highlights),
      shadows: clampNumber(c.shadows, -1, 1, DEFAULT_COLOR_PARAMS.shadows),
      fade: clampNumber(c.fade, 0, 0.5, DEFAULT_COLOR_PARAMS.fade),
      shadowTintHex: sanitizeHex(c.shadowTintHex, DEFAULT_COLOR_PARAMS.shadowTintHex),
      highlightTintHex: sanitizeHex(c.highlightTintHex, DEFAULT_COLOR_PARAMS.highlightTintHex),
      splitToneStrength: clampNumber(c.splitToneStrength, 0, 1, DEFAULT_COLOR_PARAMS.splitToneStrength),
    },
    optics: {
      enabled: sanitizeBool(o.enabled, DEFAULT_OPTICS_PARAMS.enabled),
      halation: clampNumber(o.halation, 0, 1, DEFAULT_OPTICS_PARAMS.halation),
      bloom: clampNumber(o.bloom, 0, 1, DEFAULT_OPTICS_PARAMS.bloom),
      chromaticAberration: clampNumber(
        o.chromaticAberration,
        0,
        1,
        DEFAULT_OPTICS_PARAMS.chromaticAberration
      ),
      grain: clampNumber(o.grain, 0, 1, DEFAULT_OPTICS_PARAMS.grain),
      vignette: clampNumber(o.vignette, 0, 1, DEFAULT_OPTICS_PARAMS.vignette),
      blur: clampNumber(o.blur, 0, 1, DEFAULT_OPTICS_PARAMS.blur),
    },
    motion: {
      enabled: sanitizeBool(m.enabled, DEFAULT_MOTION_PARAMS.enabled),
      shakeAmount: clampNumber(m.shakeAmount, 0, 1, DEFAULT_MOTION_PARAMS.shakeAmount),
      shakeFrequency: clampNumber(m.shakeFrequency, 0.5, 12, DEFAULT_MOTION_PARAMS.shakeFrequency),
      zoomPunch: clampNumber(m.zoomPunch, 0, 1, DEFAULT_MOTION_PARAMS.zoomPunch),
      whipPan: clampNumber(m.whipPan, 0, 1, DEFAULT_MOTION_PARAMS.whipPan),
      glitch: clampNumber(m.glitch, 0, 1, DEFAULT_MOTION_PARAMS.glitch),
      crtScanlines: clampNumber(m.crtScanlines, 0, 1, DEFAULT_MOTION_PARAMS.crtScanlines),
    },
  };
}
