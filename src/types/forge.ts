import type { CameraProfileId } from '../engine/cameraProfiles';
export type ExportTarget =
  | 'premiere'
  | 'afterEffects'
  | 'resolveDctl'
  | 'resolveFusion'
  | 'lutCube';

export type FootageSourceId =
  | 'neon-drive'
  | 'cinema-portrait'
  | 'kinetic-grid'
  | 'custom';

export type PresetCategory =
  | 'Film & Look'
  | 'Glitch & Retro'
  | 'Motion & Transition'
  | 'Editorial';

export type CompiledLanguage = 'xml' | 'javascript' | 'lua' | 'c' | 'text';


export interface ColorParams {
  enabled: boolean;
  /** Exposure offset in EV stops (-2 to 2, default 0) */
  exposure: number;
  /** Contrast curve adjustment (-1 to 1, default 0.12) */
  contrast: number;
  /** Chromatic saturation adjustment (-1 to 1, default 0.08) */
  saturation: number;
  /** Warm/cool color temperature balance (-1 to 1, default 0.05) */
  temperature: number;
  /** Green/magenta tint shift (-1 to 1, default 0) */
  tint: number;
  /** Highlight recovery / boost (-1 to 1, default 0) */
  highlights: number;
  /** Shadow lift / crush (-1 to 1, default 0) */
  shadows: number;
  /** Matte lifted black floor (0 to 0.5, default 0.04) */
  fade: number;
  /** Hex color for shadow split toning (default '#0e2a47') */
  shadowTintHex: string;
  /** Hex color for highlight split toning (default '#ffb86c') */
  highlightTintHex: string;
  /** Blend strength for shadow/highlight split toning (0 to 1, default 0.18) */
  splitToneStrength: number;
}

export interface OpticsParams {
  enabled: boolean;
  /** Film red-orange highlight halation scatter (0 to 1, default 0.35) */
  halation: number;
  /** Soft highlight bloom glow (0 to 1, default 0.25) */
  bloom: number;
  /** Lateral RGB lens dispersion (0 to 1, default 0.18) */
  chromaticAberration: number;
  /** Organic celluloid film grain intensity (0 to 1, default 0.16) */
  grain: number;
  /** Optical corner falloff vignette (0 to 1, default 0.32) */
  vignette: number;
  /** Soft optical Gaussian blur (0 to 1, default 0) */
  blur: number;
}

export interface MotionParams {
  enabled: boolean;
  /** Procedural handheld camera shake amplitude (0 to 1, default 0.08) */
  shakeAmount: number;
  /** Handheld shake frequency in Hz (0.5 to 12, default 3.5) */
  shakeFrequency: number;
  /** Beat-synced / rhythmic punch-in zoom energy (0 to 1, default 0) */
  zoomPunch: number;
  /** Directional whip-pan motion smear & offset (0 to 1, default 0) */
  whipPan: number;
  /** Digital RGB slice / VHS tracking glitch intensity (0 to 1, default 0) */
  glitch: number;
  /** Phosphor CRT scanlines & micro-curvature (0 to 1, default 0) */
  crtScanlines: number;
}

export interface EffectStack {
  name: string;
  color: ColorParams;
  optics: OpticsParams;
  motion: MotionParams;
  /** Camera LOG profile of the source, converted to Rec.709 before the creative grade. */
  inputProfile?: CameraProfileId;
}

export interface ForgePreset {
  id: string;
  name: string;
  category: PresetCategory;
  badge: string;
  accent: string;
  description: string;
  stack: EffectStack;
}

export interface CompiledOutput {
  target: ExportTarget;
  label: string;
  software: string;
  filename: string;
  extension: string;
  language: CompiledLanguage;
  content: string;
  installSteps: string[];
  notes: string[];
}



export interface TargetMeta {
  target: ExportTarget;
  label: string;
  shortLabel: string;
  software: string;
  extension: string;
  language: CompiledLanguage;
  badge: string;
  accent: string;
  description: string;
}

