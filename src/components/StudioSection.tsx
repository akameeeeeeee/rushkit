import { L } from '../lib/i18n';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { fr } from '../lib/formatFr';
import {
  Camera,
  ChevronDown,
  Columns2,
  Activity,
  Film,
  GripVertical,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Upload,
  X,
} from 'lucide-react';
import type {
  ColorParams,
  EffectStack,
  ForgePreset,
  OpticsParams,
} from '../types/forge';
import {
  WebGLPreviewEngine,
  type CustomMediaInfo,
} from '../engine/WebGLPreviewEngine';
import { drawHistogramScope } from '../engine/HistogramScope';
import { CAMERA_PROFILES, cameraProfileById, type CameraProfileId } from '../engine/cameraProfiles';
import { VideoScopes } from './VideoScopes';

const NEUTRAL_OPTICS: OpticsParams = {
  enabled: true,
  halation: 0,
  bloom: 0,
  chromaticAberration: 0,
  grain: 0,
  vignette: 0,
  blur: 0,
};

const PURE_OFF_MOTION = {
  enabled: false,
  shakeAmount: 0,
  shakeFrequency: 2.0,
  zoomPunch: 0,
  whipPan: 0,
  glitch: 0,
  crtScanlines: 0,
} as const;

export const NEUTRAL_COLOR_STACK: EffectStack = {
  name: L('Neutre Rec.709', 'Neutral Rec.709'),
  color: {
    enabled: true,
    exposure: 0,
    contrast: 0,
    saturation: 0,
    temperature: 0,
    tint: 0,
    highlights: 0,
    shadows: 0,
    fade: 0,
    shadowTintHex: '#0e2a47',
    highlightTintHex: '#ffb86c',
    splitToneStrength: 0,
  },
  optics: { ...NEUTRAL_OPTICS },
  motion: { ...PURE_OFF_MOTION },
};

export const CURATED_COLOR_PRESETS: ForgePreset[] = [
  {
    id: 'kodak-2383-cinema',
    name: L('Kodak 2383 Cinéma', 'Kodak 2383 Cinema'),
    category: 'Film & Look',
    badge: '35MM',
    accent: '#f59e0b',
    description:
      L('Densité pellicule 2383 : hautes lumières ambre chaleureuses, ombres bleu cobalt profondes, halation 35mm et grain organique.', '2383 print density: warm amber highlights, deep cobalt shadows, 35mm halation and organic grain.'),
    stack: {
      name: L('Kodak 2383 Cinéma', 'Kodak 2383 Cinema'),
      color: {
        enabled: true,
        exposure: 0.05,
        contrast: 0.24,
        saturation: 0.12,
        temperature: 0.14,
        tint: -0.04,
        highlights: -0.1,
        shadows: -0.1,
        fade: 0.06,
        shadowTintHex: '#0b2540',
        highlightTintHex: '#ffb464',
        splitToneStrength: 0.34,
      },
      optics: {
        enabled: true,
        halation: 0.34,
        bloom: 0.16,
        chromaticAberration: 0.08,
        grain: 0.22,
        vignette: 0.28,
        blur: 0,
      },
      motion: { ...PURE_OFF_MOTION },
    },
  },
  {
    id: 'teal-orange-blockbuster',
    name: 'Teal & Orange',
    category: 'Film & Look',
    badge: L('CINÉMA', 'CINEMA'),
    accent: '#06b6d4',
    description:
      L('Séparation blockbuster : carnations ambre lumineuses face à des ombres sarcelle profondes et optique anamorphique subtile.', 'Blockbuster separation: glowing amber skin against deep teal shadows, with subtle anamorphic optics.'),
    stack: {
      name: 'Teal & Orange',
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
        splitToneStrength: 0.56,
      },
      optics: {
        enabled: true,
        halation: 0.22,
        bloom: 0.24,
        chromaticAberration: 0.14,
        grain: 0.14,
        vignette: 0.32,
        blur: 0,
      },
      motion: { ...PURE_OFF_MOTION },
    },
  },
  {
    id: 'golden-hour-warm',
    name: 'Golden Hour',
    category: 'Film & Look',
    badge: L('CHAUD', 'WARM'),
    accent: '#fb923c',
    description:
      L('Lumière dorée de fin de journée avec diffusion Pro-Mist, ombres douces relevées et éclats solaires enveloppants.', 'Late-day golden light with Pro-Mist diffusion, soft lifted shadows and enveloping sun flares.'),
    stack: {
      name: 'Golden Hour',
      color: {
        enabled: true,
        exposure: 0.1,
        contrast: 0.16,
        saturation: 0.14,
        temperature: 0.32,
        tint: 0.04,
        highlights: 0.12,
        shadows: 0.08,
        fade: 0.08,
        shadowTintHex: '#2b1e16',
        highlightTintHex: '#ffd084',
        splitToneStrength: 0.42,
      },
      optics: {
        enabled: true,
        halation: 0.28,
        bloom: 0.38,
        chromaticAberration: 0.06,
        grain: 0.12,
        vignette: 0.22,
        blur: 0.04,
      },
      motion: { ...PURE_OFF_MOTION },
    },
  },
  {
    id: 'bleach-bypass-silver',
    name: 'Bleach Bypass',
    category: 'Editorial',
    badge: L('ARGENT', 'SILVER'),
    accent: '#94a3b8',
    description:
      L('Contraste argentique nerveux, saturation retenue, grain prononcé et noirs tendus façon laboratoire 35mm.', 'Punchy silver contrast, restrained saturation, strong grain and tight blacks, 35mm lab style.'),
    stack: {
      name: 'Bleach Bypass',
      color: {
        enabled: true,
        exposure: -0.04,
        contrast: 0.42,
        saturation: -0.44,
        temperature: -0.06,
        tint: -0.04,
        highlights: 0.16,
        shadows: -0.22,
        fade: 0.04,
        shadowTintHex: '#141d26',
        highlightTintHex: '#dce4ec',
        splitToneStrength: 0.24,
      },
      optics: {
        enabled: true,
        halation: 0.18,
        bloom: 0.1,
        chromaticAberration: 0.12,
        grain: 0.32,
        vignette: 0.38,
        blur: 0,
      },
      motion: { ...PURE_OFF_MOTION },
    },
  },
  {
    id: 'noir-blanc-cinema',
    name: L('Noir & Blanc', 'Black & White'),
    category: 'Editorial',
    badge: 'MONO',
    accent: '#1d1d1f',
    description:
      L('Monochrome cinéma contrasté aux ombres sculptées, grain pellicule fin et hautes lumières cristallines.', 'Contrasty cinema monochrome with sculpted shadows, fine film grain and crystal-clear highlights.'),
    stack: {
      name: L('Noir & Blanc', 'Black & White'),
      color: {
        enabled: true,
        exposure: -0.02,
        contrast: 0.54,
        saturation: -1,
        temperature: -0.04,
        tint: 0,
        highlights: 0.18,
        shadows: -0.3,
        fade: 0.04,
        shadowTintHex: '#10141c',
        highlightTintHex: '#f4f4f5',
        splitToneStrength: 0.12,
      },
      optics: {
        enabled: true,
        halation: 0.12,
        bloom: 0.14,
        chromaticAberration: 0,
        grain: 0.34,
        vignette: 0.36,
        blur: 0,
      },
      motion: { ...PURE_OFF_MOTION },
    },
  },
  {
    id: 'nordic-editorial',
    name: L('Nordic Froid', 'Nordic Cold'),
    category: 'Editorial',
    badge: L('FROID', 'COLD'),
    accent: '#38bdf8',
    description:
      L('Palette éditoriale nordique aux bleus ardoise maîtrisés, diffusion douce et blancs porcelaine très propres.', 'Nordic editorial palette with controlled slate blues, soft diffusion and very clean porcelain whites.'),
    stack: {
      name: L('Nordic Froid', 'Nordic Cold'),
      color: {
        enabled: true,
        exposure: 0.04,
        contrast: 0.2,
        saturation: -0.16,
        temperature: -0.24,
        tint: -0.05,
        highlights: 0.06,
        shadows: -0.08,
        fade: 0.09,
        shadowTintHex: '#0c2638',
        highlightTintHex: '#d9ecff',
        splitToneStrength: 0.36,
      },
      optics: {
        enabled: true,
        halation: 0.08,
        bloom: 0.22,
        chromaticAberration: 0.06,
        grain: 0.14,
        vignette: 0.2,
        blur: 0.02,
      },
      motion: { ...PURE_OFF_MOTION },
    },
  },
];

interface StudioSectionProps {
  stack: EffectStack;
  activePresetId: string | null;
  customMedia: CustomMediaInfo | null;
  logMode: boolean;
  inputProfile: CameraProfileId;
  onChangeInputProfile: (id: CameraProfileId) => void;
  isPlaying: boolean;
  splitCompare: boolean;
  splitPosition: number;
  onToggleLogMode: () => void;
  onResetToDefaultClip: () => void;
  onTriggerUpload: () => void;
  onDropFile: (file: File) => void;
  onPresetNameChange: (name: string) => void;
  onTogglePlay: () => void;
  onToggleSplitCompare: () => void;
  onSplitPositionChange: (pos: number) => void;
  onCaptureSnapshot: () => void;
  onSelectPreset: (preset: ForgePreset) => void;
  onUpdateColor: (patch: Partial<ColorParams>) => void;
  onUpdateOptics: (patch: Partial<OpticsParams>) => void;
  onResetColor: () => void;
  onResetOptics: () => void;
  onEngineReady: (engine: WebGLPreviewEngine | null) => void;
}

interface AppleSliderRowProps {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue: number;
  disabled?: boolean;
  formatValue?: (v: number) => string;
  onChange: (v: number) => void;
  /** What moving the slider left / right does, shown under the track. */
  minLabel?: string;
  maxLabel?: string;
}

const AppleSliderRow: React.FC<AppleSliderRowProps> = ({
  label,
  hint,
  value,
  min,
  max,
  step = 0.01,
  defaultValue,
  disabled = false,
  formatValue,
  onChange,
  minLabel,
  maxLabel,
}) => {
  const bipolar = min < 0 && max > 0;
  const pct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  const formatted = formatValue
    ? formatValue(value)
    : `${Math.round(value * 100)}`;

  return (
    <div className={disabled ? 'opacity-45 pointer-events-none' : ''}>
      <div className="flex items-baseline justify-between gap-3 mb-1.5">
        <div className="min-w-0">
          <button
            type="button"
            onDoubleClick={() => onChange(defaultValue)}
            title={L('Double-cliquez pour réinitialiser', 'Double-click to reset')}
            className="text-[13.5px] font-medium text-[#1d1d1f] tracking-[-0.01em] cursor-default select-none block text-left"
          >
            {label}
          </button>
          {hint && (
            <p className="text-[11.5px] text-[#86868b] leading-snug mt-0.5">
              {hint}
            </p>
          )}
        </div>
        <button
          type="button"
          onDoubleClick={() => onChange(defaultValue)}
          title={L('Double-cliquez pour réinitialiser', 'Double-click to reset')}
          className="text-[13px] apple-num text-[#6e6e73] hover:text-[#1d1d1f] transition-colors cursor-pointer shrink-0"
        >
          {formatted}
        </button>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{ '--range-progress': `${pct}%` } as React.CSSProperties}
        className="apple-slider w-full"
        aria-label={label}
      />
      {(minLabel || maxLabel) && (
        <div className="relative mt-1 flex justify-between text-[11px] text-[#86868b] select-none">
          <span>{minLabel}</span>
          {bipolar && (
            <span
              className="absolute top-0 -translate-x-1/2 h-1.5 w-px bg-black/20"
              style={{ left: `${((0 - min) / (max - min)) * 100}%` }}
              aria-hidden="true"
            />
          )}
          <span>{maxLabel}</span>
        </div>
      )}
    </div>
  );
};

const formatSignedPct = (v: number): string => {
  const n = Math.round(v * 100);
  return n > 0 ? `+${n}` : `${n}`;
};

const formatEv = (v: number): string => {
  const fixed = fr(v, 2);
  return v > 0 ? `+${fixed} EV` : `${fixed} EV`;
};

const formatPct = (v: number): string => `${Math.round(v * 100)} %`;

const fmtClock = (s: number): string => {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
};

type StudioControlTab = 'color' | 'cinema';

export const StudioSection: React.FC<StudioSectionProps> = ({
  stack,
  activePresetId,
  customMedia,
  logMode,
  inputProfile,
  onChangeInputProfile,
  isPlaying,
  splitCompare,
  splitPosition,
  onToggleLogMode,
  onResetToDefaultClip,
  onTriggerUpload,
  onDropFile,
  onPresetNameChange,
  onTogglePlay,
  onToggleSplitCompare,
  onSplitPositionChange,
  onCaptureSnapshot,
  onSelectPreset,
  onUpdateColor,
  onUpdateOptics,
  onResetColor,
  onResetOptics,
  onEngineReady,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scopeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<WebGLPreviewEngine | null>(null);
  const draggingSplitRef = useRef(false);
  const [showScopes, setShowScopes] = useState(false);
  const sampleScopes = useCallback(
    (w: number, h: number) => engineRef.current?.samplePixels(w, h) ?? null,
    []
  );

  // Video position (null for still images): polled from the engine for the timeline
  const [playback, setPlayback] = useState<{ time: number; duration: number } | null>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const pb = engineRef.current?.getPlayback() ?? null;
      setPlayback((prev) => {
        if (!pb) return prev === null ? prev : null;
        if (prev && Math.abs(prev.time - pb.time) < 0.04 && prev.duration === pb.duration) return prev;
        return pb;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const seekTo = useCallback((t: number) => {
    const engine = engineRef.current;
    const pb = engine?.getPlayback();
    if (!engine || !pb) return;
    engine.setTime(Math.min(Math.max(0, t), Math.max(0, pb.duration - 0.05)));
  }, []);

  const seekBy = useCallback(
    (delta: number) => {
      const pb = engineRef.current?.getPlayback();
      if (pb) seekTo(pb.time + delta);
    },
    [seekTo]
  );

  // ← / → : seek 5 s (Shift: 1 s)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const step = e.shiftKey ? 1 : 5;
        seekBy(e.key === 'ArrowLeft' ? -step : step);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [seekBy]);

  const [controlTab, setControlTab] = useState<StudioControlTab>('color');
  const [showAdvancedColor, setShowAdvancedColor] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Initialize WebGLPreviewEngine once on mount (automatically loads /cinema-log.mp4)
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = stageRef.current;
    if (!canvas || !container) return;

    let engine: WebGLPreviewEngine | null = null;
    try {
      engine = new WebGLPreviewEngine(canvas, stack);
      engineRef.current = engine;
      onEngineReady(engine);
      setWebglError(null);
    } catch (err) {
      setWebglError(
        err instanceof Error
          ? err.message
          : L('WebGL2 est requis pour l’aperçu en temps réel.', 'WebGL2 is required for the live preview.')
      );
      onEngineReady(null);
      return;
    }

    const updateSize = () => {
      if (!engine || !container) return;
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.round(rect.width * dpr));
      const h = Math.max(180, Math.round(rect.height * dpr));
      engine.resize(w, h);
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);

    return () => {
      ro.disconnect();
      engine?.dispose();
      engineRef.current = null;
      onEngineReady(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync stack, LOG mode, playback, and split compare to WebGL engine
  useEffect(() => {
    engineRef.current?.setStack(stack);
  }, [stack]);

  useEffect(() => {
    engineRef.current?.setLogMode(logMode);
  }, [logMode]);

  useEffect(() => {
    engineRef.current?.setPlaying(isPlaying);
  }, [isPlaying]);

  useEffect(() => {
    engineRef.current?.setSplitCompare(splitCompare, splitPosition);
  }, [splitCompare, splitPosition]);

  // Subtle live RGB scope updater
  useEffect(() => {
    const timer = window.setInterval(() => {
      const engine = engineRef.current;
      const scopeCanvas = scopeCanvasRef.current;
      if (!engine || !scopeCanvas) return;
      const data = engine.sampleHistogram(48);
      drawHistogramScope(scopeCanvas, data);
    }, 180);
    return () => window.clearInterval(timer);
  }, []);

  // Split compare pointer scrubbing
  const updateSplitFromClientX = useCallback(
    (clientX: number) => {
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const norm = (clientX - rect.left) / rect.width;
      onSplitPositionChange(Math.min(0.96, Math.max(0.04, norm)));
    },
    [onSplitPositionChange]
  );

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!splitCompare) return;
    draggingSplitRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSplitFromClientX(e.clientX);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!splitCompare || !draggingSplitRef.current) return;
    updateSplitFromClientX(e.clientX);
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingSplitRef.current) return;
    draggingSplitRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  // Drag-and-drop media handlers
  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onDropFile(file);
    }
  };

  const hasActiveCinemaOptics =
    stack.optics.enabled &&
    (stack.optics.halation > 0 ||
      stack.optics.bloom > 0 ||
      stack.optics.grain > 0 ||
      stack.optics.vignette > 0 ||
      stack.optics.chromaticAberration > 0 ||
      stack.optics.blur > 0);

  const activeToggleEnabled =
    controlTab === 'color' ? stack.color.enabled : stack.optics.enabled;

  const handleToggleActiveTabEnabled = () => {
    if (controlTab === 'color') {
      onUpdateColor({ enabled: !stack.color.enabled });
    } else {
      onUpdateOptics({ enabled: !stack.optics.enabled });
    }
  };

  return (
    <section
      id="studio"
      className="max-w-[1280px] mx-auto px-6 pb-24 scroll-mt-16 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_420px] gap-x-8 gap-y-8 items-start"
    >
      {/* LEFT: large sticky preview (stays in view while adjusting the controls on the right) */}
      <div className="lg:sticky lg:top-[76px] min-w-0">
      {/* 1. Pure Cinema LOG Video Stage */}
      <div
        ref={stageRef}
        data-tour="grade-preview"
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative aspect-video w-full rounded-[28px] overflow-hidden bg-black border border-black/10 shadow-[0_24px_80px_-20px_rgba(0,0,0,0.22)] select-none ${
          splitCompare ? 'cursor-ew-resize' : ''
        }`}
      >
        <canvas ref={canvasRef} className="w-full h-full block" />

        {webglError && (
          <div className="absolute inset-0 flex items-center justify-center p-6 bg-[#1d1d1f] text-center">
            <p className="text-[14px] text-white/80 max-w-md">{webglError}</p>
          </div>
        )}

        {/* LOG / Graded split divider & clean corner pills */}
        {splitCompare && !webglError && (
          <>
            <div
              className="pointer-events-none absolute top-0 bottom-0 w-[1.5px] bg-white/95 shadow-[0_0_12px_rgba(0,0,0,0.45)]"
              style={{ left: `${splitPosition * 100}%` }}
            >
              <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-white/90 backdrop-blur-md text-[#1d1d1f] shadow-[0_4px_16px_rgba(0,0,0,0.3)] flex items-center justify-center">
                <GripVertical className="w-4 h-4" />
              </div>
            </div>

            <span className="pointer-events-none absolute bottom-4 left-4 rounded-full bg-black/55 backdrop-blur-md border border-white/15 px-3 py-1 text-[11.5px] font-semibold tracking-[0.02em] text-white/95">
              {logMode ? 'LOG' : L('Avant', 'Before')}
            </span>
            <span className="pointer-events-none absolute bottom-4 right-4 rounded-full bg-black/55 backdrop-blur-md border border-white/15 px-3 py-1 text-[11.5px] font-semibold tracking-[0.02em] text-white/95">
              {logMode ? L('Étalonné', 'Graded') : L('Après', 'After')}
            </span>
          </>
        )}

        {/* Drag & drop overlay */}
        {isDragOver && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-white/80 backdrop-blur-xl transition-opacity">
            <div className="w-12 h-12 rounded-2xl bg-[#0071e3] text-white flex items-center justify-center shadow-lg">
              <Upload className="w-6 h-6" />
            </div>
            <p className="text-[17px] font-semibold tracking-[-0.02em] text-[#1d1d1f]">
              {L('Déposez votre vidéo ou image', 'Drop your video or image')}
            </p>
            <p className="text-[13px] text-[#6e6e73]">
              {L('MP4, WebM, MOV, PNG ou JPG · Traitement 100 % local', 'MP4, WebM, MOV, PNG or JPG · 100% local processing')}
            </p>
          </div>
        )}
      </div>

      {/* 2a. Timeline: seek back / play / seek forward + scrubber */}
      {playback && (
        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => seekBy(-5)}
            title={L('Reculer de 5 s (←)', 'Back 5 s (←)')}
            aria-label={L('Reculer de 5 secondes', 'Back 5 seconds')}
            className="h-9 w-9 rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] border border-black/[0.05] flex items-center justify-center text-[#1d1d1f] shrink-0 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            title={isPlaying ? L('Pause (Espace)', 'Pause (Space)') : L('Lecture (Espace)', 'Play (Space)')}
            aria-label={isPlaying ? 'Pause' : 'Lecture'}
            className="h-9 w-9 rounded-full bg-[#1d1d1f] hover:bg-black text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={() => seekBy(5)}
            title={L('Avancer de 5 s (→)', 'Forward 5 s (→)')}
            aria-label={L('Avancer de 5 secondes', 'Forward 5 seconds')}
            className="h-9 w-9 rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] border border-black/[0.05] flex items-center justify-center text-[#1d1d1f] shrink-0 transition-colors cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <div className="flex-1 flex items-center gap-2.5 bg-[#f5f5f7] border border-black/[0.05] rounded-full px-3.5 h-9 min-w-0">
            <input
              type="range"
              min={0}
              max={playback.duration}
              step={0.01}
              value={Math.min(playback.time, playback.duration)}
              onChange={(e) => seekTo(parseFloat(e.target.value))}
              style={{ '--range-progress': `${(playback.time / playback.duration) * 100}%` } as React.CSSProperties}
              className="apple-slider flex-1 min-w-0"
              aria-label={L('Position dans la vidéo', 'Position in the video')}
            />
            <span className="text-[12px] apple-num text-[#6e6e73] shrink-0">
              {fmtClock(playback.time)} / {fmtClock(playback.duration)}
            </span>
          </div>
        </div>
      )}

      {/* 2b. Clip & view options */}
      <div data-tour="grade-clip" className="mt-3 flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center gap-1.5 h-9 rounded-full bg-[#f5f5f7] border border-black/[0.06] pl-3.5 pr-2 text-[12.5px] font-medium text-[#1d1d1f]">
          <Film className="w-3.5 h-3.5 text-[#6e6e73] shrink-0" />
          <span
            className="max-w-[160px] truncate pr-1"
            title={customMedia ? customMedia.name : L('Plan Cinéma LOG', 'Cinema LOG clip')}
          >
            {customMedia ? customMedia.name : L('Plan Cinéma LOG', 'Cinema LOG clip')}
          </span>
          {customMedia && (
            <button
              type="button"
              onClick={onResetToDefaultClip}
              title={L('Revenir au plan cinéma LOG par défaut', 'Back to the default cinema LOG clip')}
              aria-label={L('Revenir au plan cinéma LOG par défaut', 'Back to the default cinema LOG clip')}
              className="h-6 w-6 rounded-full bg-white hover:bg-[#e8e8ed] border border-black/[0.06] flex items-center justify-center text-[#6e6e73] hover:text-[#1d1d1f] transition-colors cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onTriggerUpload}
          className="h-9 inline-flex items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium text-[#0071e3] hover:bg-[#0071e3]/[0.08] transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{L('Importer ma vidéo', 'Import my video')}</span>
        </button>

        {customMedia ? (
          <label
            className="h-9 inline-flex items-center gap-2 rounded-full bg-[#f5f5f7] border border-black/[0.06] pl-3.5 pr-1.5 select-none"
            title={L('Profil d’enregistrement de la caméra : converti en Rec.709 avant l’étalonnage', 'Camera recording profile: converted to Rec.709 before grading')}
          >
            <span className="text-[12.5px] font-medium text-[#6e6e73]">{L('Caméra', 'Camera')}</span>
            <select
              value={inputProfile}
              onChange={(e) => onChangeInputProfile(e.target.value as CameraProfileId)}
              className="h-7 max-w-[170px] rounded-full bg-white border border-black/[0.06] px-2.5 text-[12.5px] font-medium text-[#1d1d1f] cursor-pointer"
            >
              {CAMERA_PROFILES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        ) : (
        <label
          className="h-9 inline-flex items-center gap-2 rounded-full bg-[#f5f5f7] border border-black/[0.06] pl-3.5 pr-2 cursor-pointer select-none"
          title={L('Simuler un profil caméra plat ARRI LogC3 sur le côté Avant / LOG', 'Simulate a flat ARRI LogC3 camera profile on the Before / LOG side')}
        >
          <span className="text-[12.5px] font-medium text-[#1d1d1f]">{L('Aperçu LOG', 'LOG preview')}</span>
          <button
            type="button"
            role="switch"
            aria-checked={logMode}
            onClick={onToggleLogMode}
            className={`relative inline-flex h-[22px] w-[38px] items-center rounded-full transition-colors cursor-pointer ${
              logMode ? 'bg-[#34c759]' : 'bg-black/15'
            }`}
          >
            <span
              className={`inline-block h-[18px] w-[18px] rounded-full bg-white shadow-sm transform transition-transform ${
                logMode ? 'translate-x-[18px]' : 'translate-x-[2px]'
              }`}
            />
          </button>
        </label>
        )}

        {!playback && (
          <button
            type="button"
            onClick={onTogglePlay}
            title={isPlaying ? L('Pause (Espace)', 'Pause (Space)') : L('Lecture (Espace)', 'Play (Space)')}
            aria-label={isPlaying ? 'Pause' : 'Lecture'}
            className="h-9 w-9 rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] border border-black/[0.05] flex items-center justify-center text-[#1d1d1f] transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
          </button>
        )}

        <button
          type="button"
          onClick={onToggleSplitCompare}
          title={L('Comparer Avant / Après (B)', 'Compare Before / After (B)')}
          className={`h-9 inline-flex items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium border transition-all cursor-pointer ${
            splitCompare
              ? 'bg-[#1d1d1f] text-white border-[#1d1d1f]'
              : 'bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.05]'
          }`}
        >
          <Columns2 className="w-3.5 h-3.5" />
          <span>{L('Avant / Après', 'Before / After')}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowScopes((s) => !s)}
          aria-pressed={showScopes}
          title={L('Forme d’onde, parade RVB et vectorscope', 'Waveform, RGB parade and vectorscope')}
          className={`h-9 inline-flex items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium border transition-all cursor-pointer ${
            showScopes
              ? 'bg-[#1d1d1f] text-white border-[#1d1d1f]'
              : 'bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.05]'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Scopes</span>
        </button>

        <button
          type="button"
          onClick={onCaptureSnapshot}
          title={L('Capturer une image PNG', 'Capture a PNG frame')}
          aria-label={L('Capturer une image PNG', 'Capture a PNG frame')}
          className="h-9 w-9 rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] border border-black/[0.05] flex items-center justify-center text-[#1d1d1f] transition-colors cursor-pointer"
        >
          <Camera className="w-3.5 h-3.5" />
        </button>

        <input
          type="text"
          value={stack.name}
          onChange={(e) => onPresetNameChange(e.target.value)}
          maxLength={48}
          aria-label={L('Nom du preset', 'Preset name')}
          placeholder={L('Nom du preset', 'Preset name')}
          title={L('Nom du preset (utilisé pour les fichiers exportés)', 'Preset name (used for exported files)')}
          className="h-9 w-40 rounded-full bg-[#f5f5f7] border border-black/[0.06] px-4 text-[12.5px] font-medium text-[#1d1d1f] placeholder:text-[#86868b] focus:bg-white focus:border-[#0071e3]/50 focus:outline-none transition-all"
        />
      </div>

      <p className="mt-2.5 text-[12px] leading-relaxed text-[#86868b]">
        {customMedia
          ? inputProfile === 'rec709'
            ? L('Image plate et délavée ? Choisissez le profil LOG de votre caméra : il est converti en Rec.709 avant l’étalonnage, et inclus dans la LUT .cube.', 'Flat, washed-out image? Pick your camera’s LOG profile: it is converted to Rec.709 before grading, and included in the .cube LUT.')
            : `${cameraProfileById(inputProfile).label} (${cameraProfileById(inputProfile).cameras}) → Rec.709. ${L('Appliquez la LUT .cube directement sur vos plans bruts : elle contient la conversion.', 'Apply the .cube LUT straight onto your raw clips: it contains the conversion.')}`
          : L('Formats lus : MP4 et MOV en H.264, WebM, images. ProRes, BRAW, R3D ou HEVC 10 bits ? Exportez un proxy H.264 depuis votre logiciel.', 'Supported: H.264 MP4 and MOV, WebM, images. ProRes, BRAW, R3D or 10-bit HEVC? Export an H.264 proxy from your editor.')}
      </p>

      {showScopes && (
        <div className="mt-3 apple-fade-in">
          <VideoScopes sample={sampleScopes} />
        </div>
      )}

      </div>

      {/* RIGHT: presets + controls column */}
      <div className="min-w-0">
      {/* 3. 6 Curated Cinema Presets */}
      <div data-tour="grade-presets">
        <div className="flex items-center justify-between mb-3 px-1">
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.04em] text-[#86868b]">
            {L('Étalonnages cinéma', 'Cinema grades')}
          </h2>
          <span className="text-[12px] text-[#86868b]">
            {CURATED_COLOR_PRESETS.length} {L('profils cinéma', 'cinema looks')}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5">
          {CURATED_COLOR_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className={`group rounded-2xl px-3.5 py-3 text-left transition-all border cursor-pointer ${
                  active
                    ? 'bg-[#1d1d1f] text-white border-[#1d1d1f] shadow-[0_10px_28px_-10px_rgba(0,0,0,0.4)]'
                    : 'bg-[#f5f5f7] hover:bg-[#ebebf0] hover:-translate-y-0.5 text-[#1d1d1f] border-transparent'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  {/* Subtle cinema split-tone gradient bar */}
                  <span
                    className="h-2 w-8 rounded-full shrink-0 border border-black/10"
                    style={{
                      background: `linear-gradient(90deg, ${preset.stack.color.shadowTintHex}, ${preset.stack.color.highlightTintHex})`,
                    }}
                  />
                  <span
                    className={`text-[10px] font-semibold uppercase tracking-[0.06em] ${
                      active ? 'text-white/60' : 'text-[#86868b]'
                    }`}
                  >
                    {preset.badge}
                  </span>
                </div>
                <div className="mt-2.5 text-[13px] font-semibold tracking-[-0.015em] truncate">
                  {preset.name}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Single Calm, Ultra-Clean Apple Controls Card (Couleur & Rendu Cinéma) */}
      <div
        data-tour="grade-controls"
        className="mt-6 bg-[#f5f5f7] rounded-[28px] p-6 border border-black/[0.05]"
      >
        {/* Header: full-width Segmented Switcher, then Scope + A/B switch + Reset */}
        <div className="pb-5 border-b border-black/[0.06] space-y-4">
          {/* Crisp Apple Segmented Switcher */}
          <div
            role="tablist"
            aria-label={L('Réglages du studio', 'Studio settings')}
            className="flex w-full items-center p-1 rounded-full bg-black/[0.055] border border-black/[0.04]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={controlTab === 'color'}
              onClick={() => setControlTab('color')}
              className={`flex-1 px-4 py-1.5 rounded-full text-[13px] font-medium tracking-[-0.01em] transition-all cursor-pointer ${
                controlTab === 'color'
                  ? 'bg-white text-[#1d1d1f] shadow-[0_1px_4px_rgba(0,0,0,0.09)]'
                  : 'text-[#6e6e73] hover:text-[#1d1d1f]'
              }`}
            >
              {L('Couleur', 'Color')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={controlTab === 'cinema'}
              onClick={() => setControlTab('cinema')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-full text-[13px] font-medium tracking-[-0.01em] transition-all cursor-pointer ${
                controlTab === 'cinema'
                  ? 'bg-white text-[#1d1d1f] shadow-[0_1px_4px_rgba(0,0,0,0.09)]'
                  : 'text-[#6e6e73] hover:text-[#1d1d1f]'
              }`}
            >
              <span>{L('Rendu Cinéma', 'Cinema look')}</span>
              <span
                className={`w-1.5 h-1.5 rounded-full transition-colors ${
                  hasActiveCinemaOptics
                    ? 'bg-[#34c759]'
                    : stack.optics.enabled
                      ? 'bg-[#86868b]/50'
                      : 'bg-black/15'
                }`}
                aria-hidden="true"
              />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Live Subtle RGB Scope Pill */}
            <div
              className="inline-flex items-center gap-2.5 rounded-full bg-white/85 border border-black/[0.06] pl-3 pr-1.5 py-1"
              title={L('Scope RVB en temps réel', 'Live RGB scope')}
            >
              <span className="text-[11px] font-medium text-[#86868b]">
                {L('Scope RVB', 'RGB scope')}
              </span>
              <canvas
                ref={scopeCanvasRef}
                width={104}
                height={24}
                className="w-[104px] h-[24px] rounded-full overflow-hidden block"
              />
            </div>

            <div className="flex items-center gap-3">
            {/* iOS Green Toggle Switch (Color or Cinema Rendering A/B) */}
            <label
              className="inline-flex items-center gap-2.5 cursor-pointer select-none"
              title={
                controlTab === 'color'
                  ? L('Activer ou désactiver la colorimétrie', 'Turn color on or off')
                  : L('Activer ou désactiver le rendu cinéma (A/B)', 'Turn the cinema look on or off (A/B)')
              }
            >
              <span className="text-[13px] font-medium text-[#6e6e73]">
                {activeToggleEnabled ? L('Actif', 'On') : L('Désactivé', 'Off')}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={activeToggleEnabled}
                aria-label={
                  controlTab === 'color'
                    ? L('Activer la colorimétrie', 'Turn color on')
                    : L('Activer le rendu cinéma', 'Turn the cinema look on')
                }
                onClick={handleToggleActiveTabEnabled}
                className={`relative inline-flex h-[26px] w-[44px] items-center rounded-full transition-colors cursor-pointer ${
                  activeToggleEnabled ? 'bg-[#34c759]' : 'bg-black/15'
                }`}
              >
                <span
                  className={`inline-block h-[22px] w-[22px] rounded-full bg-white shadow-sm transform transition-transform ${
                    activeToggleEnabled ? 'translate-x-[20px]' : 'translate-x-[2px]'
                  }`}
                />
              </button>
            </label>

            <button
              type="button"
              onClick={controlTab === 'color' ? onResetColor : onResetOptics}
              title={
                controlTab === 'color'
                  ? L('Réinitialiser la couleur', 'Reset color')
                  : L('Remettre le rendu cinéma à zéro', 'Reset the cinema look')
              }
              aria-label={
                controlTab === 'color'
                  ? L('Réinitialiser la couleur', 'Reset color')
                  : L('Remettre le rendu cinéma à zéro', 'Reset the cinema look')
              }
              className="apple-press h-8 w-8 rounded-full bg-white hover:bg-[#fafafa] border border-black/[0.06] inline-flex items-center justify-center text-[#0071e3] cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-rotate-180" />
            </button>
            </div>
          </div>
        </div>

        <p className="pt-4 text-[12px] text-[#86868b] leading-relaxed">
          {controlTab === 'color'
            ? L('Partez d’un étalonnage cinéma, puis affinez. Double-cliquez sur une valeur pour la remettre à zéro.', 'Start from a cinema grade, then refine. Double-click a value to reset it.')
            : L('Les effets de pellicule et d’objectif s’ajoutent par-dessus la couleur. Commencez doucement : 20 à 40 % suffisent souvent.', 'Film and lens effects stack on top of the color. Go easy: 20 to 40% is often enough.')}
        </p>

        {/* Tab 1: Couleur */}
        {controlTab === 'color' && (
          <div className="pt-6 apple-fade-in">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-x-10 gap-y-6">
              <AppleSliderRow
                label={L('Exposition', 'Exposure')}
                hint={L('Luminosité générale de l’image', 'Overall image brightness')}
                minLabel={L('Plus sombre', 'Darker')}
                maxLabel={L('Plus clair', 'Brighter')}
                value={stack.color.exposure}
                min={-2}
                max={2}
                step={0.02}
                defaultValue={0}
                disabled={!stack.color.enabled}
                formatValue={formatEv}
                onChange={(exposure) => onUpdateColor({ exposure })}
              />
              <AppleSliderRow
                label={L('Contraste', 'Contrast')}
                hint={L('Écart entre les zones sombres et claires', 'Gap between dark and bright areas')}
                minLabel={L('Plus doux', 'Softer')}
                maxLabel={L('Plus marqué', 'Stronger')}
                value={stack.color.contrast}
                min={-1}
                max={1}
                step={0.01}
                defaultValue={0}
                disabled={!stack.color.enabled}
                formatValue={formatSignedPct}
                onChange={(contrast) => onUpdateColor({ contrast })}
              />
              <AppleSliderRow
                label={L('Saturation', 'Saturation')}
                hint={L('Intensité des couleurs', 'Color intensity')}
                minLabel={L('Noir et blanc', 'Black & white')}
                maxLabel={L('Plus vif', 'More vivid')}
                value={stack.color.saturation}
                min={-1}
                max={1}
                step={0.01}
                defaultValue={0}
                disabled={!stack.color.enabled}
                formatValue={formatSignedPct}
                onChange={(saturation) => onUpdateColor({ saturation })}
              />
              <AppleSliderRow
                label={L('Température', 'Temperature')}
                hint={L('Balance des blancs de la scène', 'Scene white balance')}
                minLabel={L('Plus froid', 'Cooler')}
                maxLabel={L('Plus chaud', 'Warmer')}
                value={stack.color.temperature}
                min={-1}
                max={1}
                step={0.01}
                defaultValue={0}
                disabled={!stack.color.enabled}
                formatValue={formatSignedPct}
                onChange={(temperature) => onUpdateColor({ temperature })}
              />
            </div>

            {/* Subtle disclosure row */}
            <div className="mt-7 pt-5 border-t border-black/[0.06] flex flex-wrap items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setShowAdvancedColor((v) => !v)}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0071e3] hover:underline underline-offset-4 cursor-pointer"
              >
                <span>{L('Affiner les teintes', 'Fine-tune tones')}</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${
                    showAdvancedColor ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <span className="text-[12px] text-[#86868b]">
                {L('Teinte · Hautes lumières · Ombres · Noir mat · Split-Toning', 'Tint · Highlights · Shadows · Matte black · Split toning')}
              </span>
            </div>

            {/* Collapsible secondary color controls */}
            {showAdvancedColor && (
              <div className="mt-6 pt-6 border-t border-black/[0.06] space-y-6 apple-fade-in">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-x-10 gap-y-6">
                  <AppleSliderRow
                    label={L('Teinte', 'Tint')}
                    hint={L('Corrige une dominante verte ou rose', 'Fixes a green or pink cast')}
                    minLabel={L('Vert', 'Green')}
                    maxLabel="Magenta"
                    value={stack.color.tint}
                    min={-1}
                    max={1}
                    step={0.01}
                    defaultValue={0}
                    disabled={!stack.color.enabled}
                    formatValue={formatSignedPct}
                    onChange={(tint) => onUpdateColor({ tint })}
                  />
                  <AppleSliderRow
                    label={L('Hautes lumières', 'Highlights')}
                    hint={L('Zones les plus claires : ciel, reflets, peau éclairée', 'Brightest areas: sky, reflections, lit skin')}
                    minLabel={L('Récupérer', 'Recover')}
                    maxLabel={L('Éclaircir', 'Brighten')}
                    value={stack.color.highlights}
                    min={-1}
                    max={1}
                    step={0.01}
                    defaultValue={0}
                    disabled={!stack.color.enabled}
                    formatValue={formatSignedPct}
                    onChange={(highlights) => onUpdateColor({ highlights })}
                  />
                  <AppleSliderRow
                    label={L('Ombres', 'Shadows')}
                    hint={L('Zones les plus sombres de l’image', 'Darkest areas of the image')}
                    minLabel={L('Plus denses', 'Denser')}
                    maxLabel={L('Déboucher', 'Open up')}
                    value={stack.color.shadows}
                    min={-1}
                    max={1}
                    step={0.01}
                    defaultValue={0}
                    disabled={!stack.color.enabled}
                    formatValue={formatSignedPct}
                    onChange={(shadows) => onUpdateColor({ shadows })}
                  />
                  <AppleSliderRow
                    label={L('Noir mat', 'Matte black')}
                    hint={L('Délave les noirs pour un rendu pellicule', 'Lifts the blacks for a film look')}
                    minLabel={L('Noirs purs', 'Pure blacks')}
                    maxLabel={L('Noirs délavés', 'Faded blacks')}
                    value={stack.color.fade}
                    min={0}
                    max={0.5}
                    step={0.01}
                    defaultValue={0}
                    disabled={!stack.color.enabled}
                    formatValue={(v) => `${Math.round((v / 0.5) * 100)} %`}
                    onChange={(fade) => onUpdateColor({ fade })}
                  />
                </div>

                {/* Split toning row */}
                <div
                  className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-x-10 gap-y-5 items-center pt-2 ${
                    !stack.color.enabled ? 'opacity-45 pointer-events-none' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-2.5 rounded-full bg-white border border-black/[0.08] pl-2 pr-3.5 py-1.5 cursor-pointer">
                      <input
                        type="color"
                        value={stack.color.shadowTintHex}
                        onChange={(e) =>
                          onUpdateColor({ shadowTintHex: e.target.value })
                        }
                        className="w-5 h-5 rounded-full overflow-hidden border-0 bg-transparent cursor-pointer"
                      />
                      <span className="text-[12.5px] font-medium text-[#1d1d1f]">
                        {L('Ombres', 'Shadows')}
                      </span>
                    </label>

                    <label className="inline-flex items-center gap-2.5 rounded-full bg-white border border-black/[0.08] pl-2 pr-3.5 py-1.5 cursor-pointer">
                      <input
                        type="color"
                        value={stack.color.highlightTintHex}
                        onChange={(e) =>
                          onUpdateColor({ highlightTintHex: e.target.value })
                        }
                        className="w-5 h-5 rounded-full overflow-hidden border-0 bg-transparent cursor-pointer"
                      />
                      <span className="text-[12.5px] font-medium text-[#1d1d1f]">
                        {L('Hautes lumières', 'Highlights')}
                      </span>
                    </label>
                  </div>

                  <AppleSliderRow
                    label="Split-Toning"
                    hint={L('Mélange vos deux couleurs dans les ombres et les lumières', 'Blends your two colors into shadows and highlights')}
                    minLabel={L('Aucun', 'None')}
                    maxLabel={L('Prononcé', 'Strong')}
                    value={stack.color.splitToneStrength}
                    min={0}
                    max={1}
                    step={0.01}
                    defaultValue={0}
                    disabled={!stack.color.enabled}
                    formatValue={formatPct}
                    onChange={(splitToneStrength) =>
                      onUpdateColor({ splitToneStrength })
                    }
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Rendu Cinéma (Manual Halation, Bloom, Film Grain & Optical Controls) */}
        {controlTab === 'cinema' && (
          <div className="pt-6 apple-fade-in">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-x-10 gap-y-7">
              <AppleSliderRow
                label="Halation 35mm"
                minLabel={L('Aucune', 'None')}
                maxLabel={L('Intense', 'Intense')}
                hint={L('Halo rouge-ambré sur les hautes lumières', 'Red-amber glow on highlights')}
                value={stack.optics.halation}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0}
                disabled={!stack.optics.enabled}
                formatValue={formatPct}
                onChange={(halation) => onUpdateOptics({ halation })}
              />
              <AppleSliderRow
                label="Bloom / Pro-Mist"
                minLabel={L('Net', 'Sharp')}
                maxLabel={L('Diffus', 'Diffused')}
                hint={L('Diffusion douce des zones lumineuses', 'Soft diffusion of bright areas')}
                value={stack.optics.bloom}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0}
                disabled={!stack.optics.enabled}
                formatValue={formatPct}
                onChange={(bloom) => onUpdateOptics({ bloom })}
              />
              <AppleSliderRow
                label={L('Grain pellicule', 'Film grain')}
                minLabel={L('Numérique', 'Digital')}
                maxLabel={L('Argentique', 'Film')}
                hint={L('Texture organique 35mm', 'Organic 35mm texture')}
                value={stack.optics.grain}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0}
                disabled={!stack.optics.enabled}
                formatValue={formatPct}
                onChange={(grain) => onUpdateOptics({ grain })}
              />
              <AppleSliderRow
                label={L('Vignettage optique', 'Lens vignette')}
                minLabel={L('Aucun', 'None')}
                maxLabel={L('Prononcé', 'Strong')}
                hint={L('Assombrissement naturel des bords', 'Natural edge darkening')}
                value={stack.optics.vignette}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0}
                disabled={!stack.optics.enabled}
                formatValue={formatPct}
                onChange={(vignette) => onUpdateOptics({ vignette })}
              />
              <AppleSliderRow
                label={L('Aberration chromatique', 'Chromatic aberration')}
                minLabel={L('Aucune', 'None')}
                maxLabel={L('Visible', 'Visible')}
                hint={L('Franges RVB d’objectif anamorphique', 'RGB fringing of an anamorphic lens')}
                value={stack.optics.chromaticAberration}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0}
                disabled={!stack.optics.enabled}
                formatValue={formatPct}
                onChange={(chromaticAberration) =>
                  onUpdateOptics({ chromaticAberration })
                }
              />
              <AppleSliderRow
                label={L('Douceur optique', 'Lens softness')}
                minLabel={L('Piqué', 'Crisp')}
                maxLabel={L('Doux', 'Soft')}
                hint={L('Micro-adoucissement cinéma', 'Cinema micro-softening')}
                value={stack.optics.blur}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0}
                disabled={!stack.optics.enabled}
                formatValue={formatPct}
                onChange={(blur) => onUpdateOptics({ blur })}
              />
            </div>

            <div className="mt-7 pt-5 border-t border-black/[0.06] flex flex-wrap items-center justify-between gap-4">
              <span className="text-[12px] text-[#86868b]">
                {L('Compilé nativement en .dctl · .setting · .jsx · .prfpset', 'Compiled natively to .dctl · .setting · .jsx · .prfpset')}
              </span>
            </div>
          </div>
        )}
      </div>
      </div>
    </section>
  );
};
