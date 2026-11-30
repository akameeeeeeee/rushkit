import { L } from '../lib/i18n';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { NotifyFn } from '../lib/toast';
import { fr } from '../lib/formatFr';
import {
  Camera,
  Download,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
} from 'lucide-react';
import type {
  AssetBackdrop,
  AssetCategory,
  AssetConfig,
  ChatMessage,
  MotionAssetId,
  TimelineMilestone,
  TwitchMessage,
} from '../assets/types';
import { ASSET_CATALOG, CATEGORY_LABEL, DEFAULT_ASSET_CONFIG } from '../assets/assetDefaults';
import { renderAssetFrame } from '../assets/assetRenderer';
import {
  downloadTextFile,
  exportAssetAfterEffectsJsx,
  exportAssetFusionSetting,
  exportAssetPng,
  exportAssetVideo,
} from '../assets/assetExporter';
import { EXPORT_TARGET_ORDER } from '../lib/presets';
import { AfterEffectsLogo, FusionLogo, SoftwareLogo } from './SoftwareLogos';
import { AssetIcon } from './AssetIcons';
import { Tour } from './Tour';
import { ProgressBar, SecondaryButton } from './ui';
import { loadPref, savePref } from '../lib/prefs';
import {
  ASPECTS,
  FRAME_RATES,
  VIDEO_FORMATS,
  aspectById,
  frameRateById,
  type AspectId,
  type ExportSignal,
  type VideoFormat,
} from '../lib/frameExport';

interface MotionAssetsTabProps {
  config: AssetConfig;
  onChangeConfig: React.Dispatch<React.SetStateAction<AssetConfig>>;
  onNotify: NotifyFn;
  exportAlphaRef?: React.MutableRefObject<(() => void) | null>;
  onExportBusyChange?: (busy: boolean) => void;
}

type CategoryFilter = 'Tous' | AssetCategory;

const CATEGORY_FILTERS: CategoryFilter[] = [
  'Tous',
  'Messageries',
  'Réseaux & Web',
  'Documentaire',
  'Data & Habillage',
  'Motion',
];

const BACKDROP_OPTIONS: Array<{ id: AssetBackdrop; label: string }> = [
  { id: 'transparent', label: 'Transparent' },
  { id: 'green', label: L('Fond vert', 'Green') },
  { id: 'dark', label: L('Sombre', 'Dark') },
  { id: 'light', label: L('Clair', 'Light') },
];

const HIGHLIGHT_SWATCHES = [
  { label: L('Jaune', 'Yellow'), color: '#FFE600' },
  { label: L('Rose', 'Pink'), color: '#FF6B9E' },
  { label: 'Cyan', color: '#38BDF8' },
  { label: L('Vert', 'Green'), color: '#4ADE80' },
];

const ACCENT_SWATCHES = [
  '#0071E3',
  '#FF3B30',
  '#34C759',
  '#FF9500',
  '#AF52DE',
  '#1D1D1F',
];

const NOTIFICATION_APPS: Array<AssetConfig['notification']['app']> = [
  'Messages',
  'X',
  'Mail',
  'YouTube',
  'Banque',
];

const TWITCH_BADGES: Array<NonNullable<TwitchMessage['badge']>> = [
  'none',
  'sub',
  'vip',
  'mod',
];

const INPUT_CLS =
  'w-full rounded-xl bg-white border border-black/[0.08] px-3 py-2 text-[13px] text-[#1d1d1f] placeholder:text-[#86868b] focus:border-[#0071e3] focus:outline-none transition-colors';

const LABEL_CLS =
  'block text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#6e6e73] mb-1.5';

function AppleToggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
      <span className="text-[13px] font-medium text-[#1d1d1f]">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-[24px] w-[42px] items-center rounded-full transition-colors cursor-pointer shrink-0 ${
          checked ? 'bg-[#34c759]' : 'bg-black/15'
        }`}
      >
        <span
          className={`inline-block h-[20px] w-[20px] rounded-full bg-white shadow-sm transform transition-transform ${
            checked ? 'translate-x-[20px]' : 'translate-x-[2px]'
          }`}
        />
      </button>
    </label>
  );
}

function StylePicker<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ id: T; label: string }>;
  onChange: (v: T) => void;
}) {
  return (
    <div>
      <label className={LABEL_CLS}>{label}</label>
      <div className="inline-flex flex-wrap items-center p-1 rounded-full bg-white border border-black/[0.06]">
        {options.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onChange(s.id)}
            className={`px-3 py-1 rounded-full text-[12px] font-medium transition-all cursor-pointer ${
              value === s.id ? 'bg-[#1d1d1f] text-white' : 'text-[#6e6e73] hover:text-[#1d1d1f]'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function AccentRow({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 pt-1">
      <span className="text-[13px] font-medium text-[#1d1d1f]">{L('Couleur d’accent', 'Accent color')}</span>
      <div className="flex items-center gap-2">
        {ACCENT_SWATCHES.map((color) => {
          const active = value.toLowerCase() === color.toLowerCase();
          return (
            <button
              key={color}
              type="button"
              onClick={() => onChange(color)}
              aria-label={`Couleur ${color}`}
              className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                active ? 'scale-115 ring-2 ring-[#0071e3] ring-offset-2' : 'hover:scale-105'
              }`}
              style={{ backgroundColor: color }}
            />
          );
        })}
      </div>
    </div>
  );
}

function MiniSlider({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[13px] font-medium text-[#1d1d1f]">{label}</span>
        <span className="text-[13px] apple-num text-[#6e6e73]">{format(value)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{ '--range-progress': `${pct}%` } as React.CSSProperties}
        className="apple-slider w-full"
        aria-label={label}
      />
    </div>
  );
}

export const MotionAssetsTab: React.FC<MotionAssetsTabProps> = ({
  config,
  onChangeConfig,
  onNotify,
  exportAlphaRef,
  onExportBusyChange,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('Tous');
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [exportMode, setExportMode] = useState<VideoFormat | null>(null);
  const [exportProgress, setExportProgress] = useState(0);
  const [aspect, setAspect] = useState<AspectId>(() => loadPref('rushkit:asset-aspect', '16:9') as AspectId);
  const [fpsId, setFpsId] = useState(() => loadPref('rushkit:asset-fps', '25'));
  const [videoFormat, setVideoFormat] = useState<VideoFormat>(
    () => loadPref('rushkit:asset-format', 'png') as VideoFormat
  );
  const exportSignal = useRef<ExportSignal>({ canceled: false });
  useEffect(() => {
    savePref('rushkit:asset-aspect', aspect);
    savePref('rushkit:asset-fps', fpsId);
    savePref('rushkit:asset-format', videoFormat);
  }, [aspect, fpsId, videoFormat]);
  const dims = aspectById(aspect);
  const vertical = dims.h > dims.w;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const configRef = useRef(config);
  const isPlayingRef = useRef(isPlaying);
  const timeRef = useRef(0);

  configRef.current = config;
  isPlayingRef.current = isPlaying;

  const filteredAssets = useMemo(() => {
    if (categoryFilter === 'Tous') return ASSET_CATALOG;
    return ASSET_CATALOG.filter((item) => item.category === categoryFilter);
  }, [categoryFilter]);

  const activeMeta = useMemo(
    () =>
      ASSET_CATALOG.find((item) => item.id === config.assetId) ?? ASSET_CATALOG[0],
    [config.assetId]
  );

  // Reset playhead cleanly when switching asset template
  const handleSelectAsset = useCallback(
    (id: MotionAssetId) => {
      const meta = ASSET_CATALOG.find((item) => item.id === id);
      timeRef.current = 0;
      setCurrentTime(0);
      setIsPlaying(true);
      onChangeConfig((prev) => ({
        ...prev,
        assetId: id,
        durationSec: meta?.defaultDurationSec ?? prev.durationSec,
      }));
    },
    [onChangeConfig]
  );

  // Live 60 FPS Canvas2D RAF Loop with DPR scaling
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = stageContainerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let uiSyncAccum = 0;

    const updateCanvasSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(160, Math.round(rect.width * dpr));
      const h = Math.max(160, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    updateCanvasSize();
    const ro = new ResizeObserver(updateCanvasSize);
    ro.observe(container);

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      const cfg = configRef.current;
      const dur = Math.max(1, cfg.durationSec);

      if (isPlayingRef.current) {
        timeRef.current = (timeRef.current + dt) % dur;
        uiSyncAccum += dt;
        if (uiSyncAccum >= 0.05) {
          uiSyncAccum = 0;
          setCurrentTime(timeRef.current);
        }
      }

      ctx.save();
      renderAssetFrame(ctx, canvas.width, canvas.height, cfg, timeRef.current);
      ctx.restore();

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  // Keep currentTime clamped if durationSec shrinks
  useEffect(() => {
    if (timeRef.current > config.durationSec) {
      timeRef.current = 0;
      setCurrentTime(0);
    }
  }, [config.durationSec]);

  const handleScrub = (val: number) => {
    timeRef.current = val;
    setCurrentTime(val);
    setIsPlaying(false);
  };

  const handleReplay = () => {
    timeRef.current = 0;
    setCurrentTime(0);
    setIsPlaying(true);
  };

  const handleExportVideo = useCallback(
    async (mode?: VideoFormat) => {
      if (exportMode !== null) return;
      const format = mode ?? videoFormat;
      setExportMode(format);
      setExportProgress(0);
      onExportBusyChange?.(true);
      exportSignal.current = { canceled: false };
      try {
        const res = await exportAssetVideo(
          configRef.current,
          { format, width: dims.w, height: dims.h, fps: frameRateById(fpsId).value, signal: exportSignal.current },
          (p) => {
            setExportProgress(Math.round(Math.min(1, Math.max(0, p)) * 100));
          }
        );
        onNotify(L(`Vidéo exportée : ${res.filename}`, `Video exported: ${res.filename}`));
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : L('Export vidéo indisponible dans ce navigateur.', 'Video export is not available in this browser.');
        onNotify(msg);
      } finally {
        setExportMode(null);
        setExportProgress(0);
        onExportBusyChange?.(false);
      }
    },
    [exportMode, onExportBusyChange, onNotify, videoFormat, dims.w, dims.h, fpsId]
  );

  // Wire Navbar primary CTA to Alpha WebM export
  useEffect(() => {
    if (!exportAlphaRef) return;
    exportAlphaRef.current = () => {
      void handleExportVideo();
    };
    return () => {
      exportAlphaRef.current = null;
    };
  }, [exportAlphaRef, handleExportVideo]);

  const handleExportPng = () => {
    try {
      exportAssetPng(config, isPlaying ? undefined : timeRef.current, dims.w, dims.h);
      onNotify(L(`Image PNG ${dims.w}×${dims.h} transparente exportée (${activeMeta.name})`, `Transparent ${dims.w}×${dims.h} PNG exported (${activeMeta.name})`));
    } catch {
      onNotify(L('Impossible de générer le PNG.', 'Could not create the PNG.'));
    }
  };

  const handleExportAe = () => {
    const out = exportAssetAfterEffectsJsx(config, { width: dims.w, height: dims.h, fps: frameRateById(fpsId).value });
    downloadTextFile(out.filename, out.content);
    onNotify(L(`Script After Effects exporté : ${out.filename}`, `After Effects script exported: ${out.filename}`));
  };

  const handleExportFusion = () => {
    const out = exportAssetFusionSetting(config, { width: dims.w, height: dims.h, fps: frameRateById(fpsId).value });
    downloadTextFile(out.filename, out.content);
    onNotify(L(`Macro DaVinci Fusion exportée : ${out.filename}`, `DaVinci Fusion macro exported: ${out.filename}`));
  };

  const handleResetActiveAsset = () => {
    const before = config;
    onChangeConfig((prev) => ({
      ...prev,
      scale: 1.0,
      durationSec: activeMeta.defaultDurationSec,
      imessage:
        prev.assetId === 'imessage'
          ? structuredClone(DEFAULT_ASSET_CONFIG.imessage)
          : prev.imessage,
      twitch:
        prev.assetId === 'twitch'
          ? structuredClone(DEFAULT_ASSET_CONFIG.twitch)
          : prev.twitch,
      discord:
        prev.assetId === 'discord'
          ? structuredClone(DEFAULT_ASSET_CONFIG.discord)
          : prev.discord,
      tweet:
        prev.assetId === 'tweet'
          ? structuredClone(DEFAULT_ASSET_CONFIG.tweet)
          : prev.tweet,
      notification:
        prev.assetId === 'notification'
          ? structuredClone(DEFAULT_ASSET_CONFIG.notification)
          : prev.notification,
      youtubeComment:
        prev.assetId === 'youtube-comment'
          ? structuredClone(DEFAULT_ASSET_CONFIG.youtubeComment)
          : prev.youtubeComment,
      googleSearch:
        prev.assetId === 'google-search'
          ? structuredClone(DEFAULT_ASSET_CONFIG.googleSearch)
          : prev.googleSearch,
      pressArticle:
        prev.assetId === 'press-article'
          ? structuredClone(DEFAULT_ASSET_CONFIG.pressArticle)
          : prev.pressArticle,
      redacted:
        prev.assetId === 'redacted'
          ? structuredClone(DEFAULT_ASSET_CONFIG.redacted)
          : prev.redacted,
      timeline:
        prev.assetId === 'timeline'
          ? structuredClone(DEFAULT_ASSET_CONFIG.timeline)
          : prev.timeline,
      counter:
        prev.assetId === 'counter'
          ? structuredClone(DEFAULT_ASSET_CONFIG.counter)
          : prev.counter,
      lowerThird:
        prev.assetId === 'lower-third'
          ? structuredClone(DEFAULT_ASSET_CONFIG.lowerThird)
          : prev.lowerThird,
      kineticTitle:
        prev.assetId === 'kinetic-title'
          ? structuredClone(DEFAULT_ASSET_CONFIG.kineticTitle)
          : prev.kineticTitle,
      chapterBar:
        prev.assetId === 'chapter-bar'
          ? structuredClone(DEFAULT_ASSET_CONFIG.chapterBar)
          : prev.chapterBar,
      countdown:
        prev.assetId === 'countdown'
          ? structuredClone(DEFAULT_ASSET_CONFIG.countdown)
          : prev.countdown,
      quote: prev.assetId === 'quote' ? structuredClone(DEFAULT_ASSET_CONFIG.quote) : prev.quote,
      lightLeak:
        prev.assetId === 'light-leak'
          ? structuredClone(DEFAULT_ASSET_CONFIG.lightLeak)
          : prev.lightLeak,
    }));
    handleReplay();
    onNotify(L(`Modèle « ${activeMeta.name} » réinitialisé`, `“${activeMeta.name}” template reset`), {
      label: L('Annuler', 'Undo'),
      onClick: () => onChangeConfig(before),
    });
  };

  const progressPct = Math.min(
    100,
    Math.max(0, (currentTime / Math.max(0.1, config.durationSec)) * 100)
  );
  const durationPct = ((config.durationSec - 3) / (10 - 3)) * 100;
  const scalePct = ((config.scale - 0.7) / (1.3 - 0.7)) * 100;

  return (
    <div className="pb-24 apple-fade-up">
      <Tour
        id="assets"
        steps={[
          {
            target: 'asset-picker',
            title: L('Choisissez un modèle', 'Pick a template'),
            text: L(
              'Messages, réseaux sociaux, documentaire, habillage : filtrez par catégorie puis cliquez sur un modèle.',
              'Messages, social, documentary, graphics: filter by category, then click a template.'
            ),
          },
          {
            target: 'asset-preview',
            title: L('Aperçu en direct', 'Live preview'),
            text: L(
              'L’animation tourne en boucle. Mettez en pause et faites glisser la barre pour vérifier une image précise.',
              'The animation loops. Pause and drag the bar to check a precise frame.'
            ),
          },
          {
            target: 'asset-editor',
            title: L('Personnalisez', 'Customize'),
            text: L(
              'Changez les textes, les couleurs, la durée et l’échelle. Le bouton Réinitialiser remet le modèle d’origine.',
              'Change the text, colors, duration and scale. Reset brings back the original template.'
            ),
          },
          {
            target: 'asset-export',
            title: L('Exportez pour votre timeline', 'Export for your timeline'),
            text: L(
              'Choisissez le format (16:9 ou 9:16) et la cadence de votre projet. La séquence PNG garde la transparence dans Premiere, Final Cut et Resolve.',
              'Pick your project’s size (16:9 or 9:16) and frame rate. The PNG sequence keeps transparency in Premiere, Final Cut and Resolve.'
            ),
          },
        ]}
      />
      {/* Compact Apple Editorial Hero */}
      <section className="pt-14 pb-8 text-center max-w-[820px] mx-auto px-6">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#f5f5f7] border border-black/[0.05] px-3.5 py-1 text-[12px] font-medium text-[#6e6e73]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#0071e3]" />
          <span>{ASSET_CATALOG.length} {L('assets animés · 16:9 ou vertical · Fond transparent', 'animated assets · 16:9 or vertical · Transparent')}</span>
        </div>

        <h1 className="mt-4 text-[40px] sm:text-[52px] font-semibold tracking-[-0.04em] leading-[1.06] text-[#1d1d1f]">
          {L('Vos overlays. Prêts en 10 secondes.', 'Your overlays. Ready in 10 seconds.')}
        </h1>

        <p className="mt-4 text-[16.5px] sm:text-[18px] text-[#6e6e73] leading-relaxed max-w-[660px] mx-auto">
          {L('iMessage, Chat Twitch, Article surligné, Post X, Notification iOS, Compteur… Personnalisez en direct, choisissez le format et la cadence de votre timeline, puis exportez une séquence PNG transparente ou un preset natif.', 'iMessage, Twitch chat, highlighted article, X post, iOS notification, counter… Customize live, pick your timeline’s size and frame rate, then export a transparent PNG sequence or a native preset.')}
        </p>

        {/* Compact 5 macOS Software Logos Row */}
        <div
          className="mt-6 flex items-center justify-center gap-3"
          aria-label={L('Compatible avec les logiciels de montage professionnels', 'Works with professional editing software')}
        >
          {EXPORT_TARGET_ORDER.map((target) => (
            <div
              key={target}
              className="rounded-[10px] shadow-[0_6px_16px_-6px_rgba(0,0,0,0.22)] transition-transform hover:-translate-y-0.5"
            >
              <SoftwareLogo target={target} size={34} />
            </div>
          ))}
        </div>
      </section>

      {/* Category Filter & Asset Picker Strip */}
      <section data-tour="asset-picker" className="max-w-[1280px] mx-auto px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="inline-flex flex-wrap items-center gap-1.5">
            {CATEGORY_FILTERS.map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-all cursor-pointer ${
                    active
                      ? 'bg-[#1d1d1f] text-white'
                      : 'bg-[#f5f5f7] text-[#6e6e73] hover:text-[#1d1d1f] hover:bg-[#ebebf0]'
                  }`}
                >
                  {cat === 'Tous' ? L('Tous', 'All') : CATEGORY_LABEL[cat]}
                </button>
              );
            })}
          </div>
          <span className="text-[12px] text-[#86868b]">
            {filteredAssets.length} {L('modèle', 'template')}{filteredAssets.length > 1 ? 's' : ''}
          </span>
        </div>

        {/* 12 ASSET_CATALOG Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {filteredAssets.map((item) => {
            const active = config.assetId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectAsset(item.id)}
                className={`group rounded-2xl px-3.5 py-3 text-left transition-all border cursor-pointer ${
                  active
                    ? 'bg-[#1d1d1f] text-white border-[#1d1d1f] shadow-[0_10px_28px_-12px_rgba(0,0,0,0.45)]'
                    : 'bg-[#f5f5f7] hover:bg-[#ebebf0] hover:-translate-y-0.5 text-[#1d1d1f] border-transparent'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <AssetIcon id={item.id} active={active} size={24} />
                  <span
                    className={`text-[11px] font-medium apple-num ${
                      active ? 'text-white/55' : 'text-[#86868b]'
                    }`}
                  >
                    {item.defaultDurationSec}s
                  </span>
                </div>
                <div className="mt-2.5 text-[13px] font-semibold tracking-[-0.015em] truncate">
                  {item.name}
                </div>
                <div
                  className={`mt-0.5 text-[11px] truncate ${
                    active ? 'text-white/65' : 'text-[#6e6e73]'
                  }`}
                >
                  {item.tagline}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2-Column Balanced Apple Studio Workspace */}
      <section className="max-w-[1280px] mx-auto px-6 mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (lg:col-span-7): Live 60 FPS Canvas + Playback + Export Bar */}
        <div className="lg:col-span-7 space-y-4 lg:sticky lg:top-[76px]">
          {/* Crisp 16:9 Live Canvas Stage */}
          <div
            ref={stageContainerRef}
            data-tour="asset-preview"
            className={`relative mx-auto rounded-[28px] overflow-hidden shadow-[0_24px_70px_-20px_rgba(0,0,0,0.18)] border border-black/[0.08] ${
              vertical ? 'h-[min(68vh,620px)] max-w-full' : 'w-full'
            }`}
            style={{
              aspectRatio: `${dims.w} / ${dims.h}`,
              // The checkerboard follows the template's theme (not the site's), so a light
              // template's dark text never sits on a dark background, and vice versa
              ...(config.backdrop === 'transparent'
                ? {
                    ['--checker-a' as string]: config.theme === 'dark' ? '#2c2c2e' : '#f0f0f3',
                    ['--checker-b' as string]: config.theme === 'dark' ? '#3a3a3c' : '#ffffff',
                    backgroundImage:
                      'conic-gradient(var(--checker-a) 90deg, var(--checker-b) 90deg 180deg, var(--checker-a) 180deg 270deg, var(--checker-b) 270deg)',
                    backgroundSize: '22px 22px',
                  }
                : {}),
            }}
          >
            <canvas ref={canvasRef} className="w-full h-full block" />
          </div>

          {/* Minimalist Playback & Backdrop Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Play/Pause, Replay, Scrubber */}
            <div className="flex items-center gap-2 flex-1 min-w-[230px]">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                title={isPlaying ? 'Pause' : 'Lecture'}
                aria-label={isPlaying ? 'Pause' : 'Lecture'}
                className="h-9 w-9 rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] border border-black/[0.05] flex items-center justify-center text-[#1d1d1f] shrink-0 transition-colors cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5 ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={handleReplay}
                title={L('Rejouer depuis 0s', 'Replay from 0s')}
                aria-label={L('Rejouer depuis 0 seconde', 'Replay from 0 seconds')}
                className="h-9 px-3 rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] border border-black/[0.05] inline-flex items-center gap-1.5 text-[12px] font-medium text-[#1d1d1f] shrink-0 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>0s</span>
              </button>

              <div className="flex-1 flex items-center gap-2.5 bg-[#f5f5f7] border border-black/[0.05] rounded-full px-3.5 h-9">
                <input
                  type="range"
                  min={0}
                  max={config.durationSec}
                  step={0.05}
                  value={Math.min(currentTime, config.durationSec)}
                  onChange={(e) => handleScrub(parseFloat(e.target.value))}
                  style={{ '--range-progress': `${progressPct}%` } as React.CSSProperties}
                  className="apple-slider flex-1"
                  aria-label={L('Timeline de l’animation', 'Animation timeline')}
                />
                <span className="text-[12px] apple-num text-[#6e6e73] shrink-0">
                  {fr(currentTime, 1)} s / {fr(config.durationSec, 0)} s
                </span>
              </div>
            </div>

            {/* Backdrop Segmented Pill + Theme Toggle */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center p-1 rounded-full bg-[#f5f5f7] border border-black/[0.05]">
                {BACKDROP_OPTIONS.map((opt) => {
                  const active = config.backdrop === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({ ...prev, backdrop: opt.id }))
                      }
                      className={`px-2.5 py-1 rounded-full text-[11.5px] font-medium transition-all cursor-pointer ${
                        active
                          ? 'bg-white text-[#1d1d1f] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                          : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex items-center p-1 rounded-full bg-[#f5f5f7] border border-black/[0.05]">
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig((prev) => ({ ...prev, theme: 'light' }))
                  }
                  title={L('Thème clair', 'Light theme')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-medium transition-all cursor-pointer ${
                    config.theme === 'light'
                      ? 'bg-white text-[#1d1d1f] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                      : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                  }`}
                >
                  <Sun className="w-3 h-3" />
                  <span>{L('Clair', 'Light')}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig((prev) => ({ ...prev, theme: 'dark' }))
                  }
                  title={L('Thème sombre', 'Dark theme')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-medium transition-all cursor-pointer ${
                    config.theme === 'dark'
                      ? 'bg-[#1d1d1f] text-white shadow-[0_1px_4px_rgba(0,0,0,0.18)]'
                      : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                  }`}
                >
                  <Moon className="w-3 h-3" />
                  <span>{L('Sombre', 'Dark')}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Export panel: format, frame rate, file type */}
          <div data-tour="asset-export" className="bg-[#f5f5f7] rounded-[22px] p-4 border border-black/[0.05] space-y-4">
            <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
              <div>
                <span className={LABEL_CLS}>Format</span>
                <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-white border border-black/[0.06]">
                  {ASPECTS.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      title={a.hint}
                      onClick={() => setAspect(a.id)}
                      className={`px-2.5 py-1 rounded-full text-[11.5px] font-medium apple-num transition-all cursor-pointer ${
                        aspect === a.id ? 'bg-[#1d1d1f] text-white' : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>
              <label className="block">
                <span className={LABEL_CLS}>{L('Cadence (im/s)', 'Frame rate (fps)')}</span>
                <select
                  value={fpsId}
                  onChange={(e) => setFpsId(e.target.value)}
                  className="rounded-full bg-white border border-black/[0.08] px-3 h-[30px] text-[12px] apple-num cursor-pointer"
                >
                  {FRAME_RATES.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>
              <span className="text-[11.5px] text-[#86868b] apple-num pb-1.5">
                {dims.w}×{dims.h} · {aspectById(aspect).hint}
              </span>
            </div>

            <div>
              <span className={LABEL_CLS}>{L('Fichier vidéo', 'Video file')}</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {VIDEO_FORMATS.map((f) => {
                  const active = videoFormat === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setVideoFormat(f.id)}
                      className={`text-left rounded-2xl px-3 py-2.5 border transition-all cursor-pointer ${
                        active
                          ? 'bg-white border-[#0071e3] shadow-[0_0_0_1px_#0071e3]'
                          : 'bg-white/60 border-black/[0.06] hover:border-[#0071e3]/40'
                      }`}
                    >
                      <div className="text-[12.5px] font-semibold text-[#1d1d1f] flex items-center gap-1.5">
                        {f.label}
                        {f.id === 'png' && (
                          <span className="rounded-full bg-[#0071e3]/10 text-[#0071e3] px-1.5 py-px text-[10px] font-semibold">
                            {L('Conseillé', 'Recommended')}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] leading-snug text-[#6e6e73]">{f.hint}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {exportMode !== null ? (
                <>
                  <div className="flex-1 min-w-[180px]">
                    <ProgressBar value={exportProgress / 100} label={L(`Rendu image par image · ${exportProgress} %`, `Rendering frame by frame · ${exportProgress}%`)} />
                  </div>
                  <SecondaryButton onClick={() => (exportSignal.current.canceled = true)}>{L('Annuler', 'Cancel')}</SecondaryButton>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void handleExportVideo()}
                    className="inline-flex items-center gap-2 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white px-5 py-2.5 text-[13px] font-medium shadow-[0_8px_20px_-8px_rgba(0,113,227,0.65)] transition-all cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{L('Exporter la vidéo', 'Export video')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportPng}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#fafafa] border border-black/[0.08] text-[#1d1d1f] px-3.5 py-2 text-[12.5px] font-medium transition-colors cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#6e6e73]" />
                    <span>{L('Image PNG', 'PNG image')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportAe}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#fafafa] border border-black/[0.08] text-[#1d1d1f] px-3.5 py-2 text-[12.5px] font-medium transition-colors cursor-pointer"
                  >
                    <AfterEffectsLogo size={16} />
                    <span>After Effects (.jsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportFusion}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#fafafa] border border-black/[0.08] text-[#1d1d1f] px-3.5 py-2 text-[12.5px] font-medium transition-colors cursor-pointer"
                  >
                    <FusionLogo size={16} />
                    <span>Fusion (.setting)</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right Column (lg:col-span-5): Serene Apple Editor Card */}
        <aside data-tour="asset-editor" className="lg:col-span-5 bg-[#f5f5f7] rounded-[28px] p-6 border border-black/[0.05] space-y-5">
          {/* Card Header */}
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-black/[0.06]">
            <div className="flex items-start gap-3 min-w-0">
              <AssetIcon id={activeMeta.id} size={28} className="mt-0.5" />
              <div className="min-w-0">
                <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#1d1d1f] truncate">
                  {activeMeta.name}
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#6e6e73]">
                  {activeMeta.tagline}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleResetActiveAsset}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0071e3] hover:underline underline-offset-4 shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{L('Réinitialiser', 'Reset')}</span>
            </button>
          </div>

          {/* Focused Per-Asset Controls (re-keyed so each template's fields fade in) */}
          <div key={config.assetId} className="space-y-4 apple-fade-in">
            {/* 1. iMESSAGE */}
            {config.assetId === 'imessage' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLS}>Contact</label>
                    <input
                      type="text"
                      value={config.imessage.contactName}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          imessage: { ...prev.imessage, contactName: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>{L('Statut', 'Status')}</label>
                    <input
                      type="text"
                      value={config.imessage.statusText}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          imessage: { ...prev.imessage, statusText: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                <AppleToggle
                  label={L('Indicateur de frappe (•••)', 'Typing indicator (•••)')}
                  checked={config.imessage.showTyping}
                  onChange={(showTyping) =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      imessage: { ...prev.imessage, showTyping },
                    }))
                  }
                />

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className={LABEL_CLS + ' mb-0'}>Messages</span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          imessage: {
                            ...prev.imessage,
                            messages: [
                              ...prev.imessage.messages,
                              { sender: 'me', text: L('Nouveau message…', 'New message…') },
                            ],
                          },
                        }))
                      }
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0071e3] hover:underline cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{L('Ajouter', 'Add')}</span>
                    </button>
                  </div>

                  <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                    {config.imessage.messages.map((msg: ChatMessage, idx: number) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 bg-white rounded-xl p-2 border border-black/[0.06]"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onChangeConfig((prev) => ({
                              ...prev,
                              imessage: {
                                ...prev.imessage,
                                messages: prev.imessage.messages.map((m, i) =>
                                  i === idx
                                    ? { ...m, sender: m.sender === 'me' ? 'other' : 'me' }
                                    : m
                                ),
                              },
                            }))
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 transition-colors cursor-pointer ${
                            msg.sender === 'me'
                              ? 'bg-[#0071e3] text-white'
                              : 'bg-[#f5f5f7] text-[#1d1d1f]'
                          }`}
                        >
                          {msg.sender === 'me' ? 'Moi' : 'Autre'}
                        </button>
                        <input
                          type="text"
                          value={msg.text}
                          onChange={(e) =>
                            onChangeConfig((prev) => ({
                              ...prev,
                              imessage: {
                                ...prev.imessage,
                                messages: prev.imessage.messages.map((m, i) =>
                                  i === idx ? { ...m, text: e.target.value } : m
                                ),
                              },
                            }))
                          }
                          className="flex-1 min-w-0 text-[12.5px] text-[#1d1d1f] bg-transparent focus:outline-none"
                        />
                        {config.imessage.messages.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              onChangeConfig((prev) => ({
                                ...prev,
                                imessage: {
                                  ...prev.imessage,
                                  messages: prev.imessage.messages.filter(
                                    (_, i) => i !== idx
                                  ),
                                },
                              }))
                            }
                            aria-label={L('Supprimer le message', 'Delete message')}
                            className="p-1 text-[#86868b] hover:text-[#ff3b30] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* 2. TWITCH */}
            {config.assetId === 'twitch' && (
              <>
                <div>
                  <label className={LABEL_CLS}>{L('Nom de la chaîne', 'Channel name')}</label>
                  <input
                    type="text"
                    value={config.twitch.channelName}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        twitch: { ...prev.twitch, channelName: e.target.value },
                      }))
                    }
                    className={INPUT_CLS}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className={LABEL_CLS + ' mb-0'}>{L('Messages du chat', 'Chat messages')}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          twitch: {
                            ...prev.twitch,
                            messages: [
                              ...prev.twitch.messages,
                              {
                                user: 'ViewerPro',
                                color: '#9146FF',
                                badge: 'sub',
                                text: L('INCROYABLE ce montage !!', 'This edit is INSANE!!'),
                              },
                            ],
                          },
                        }))
                      }
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0071e3] hover:underline cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{L('Ajouter', 'Add')}</span>
                    </button>
                  </div>

                  <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                    {config.twitch.messages.map((line, idx) => (
                      <div
                        key={idx}
                        className="bg-white rounded-xl p-2.5 border border-black/[0.06] space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={line.color}
                            onChange={(e) =>
                              onChangeConfig((prev) => ({
                                ...prev,
                                twitch: {
                                  ...prev.twitch,
                                  messages: prev.twitch.messages.map((m, i) =>
                                    i === idx ? { ...m, color: e.target.value } : m
                                  ),
                                },
                              }))
                            }
                            className="w-5 h-5 shrink-0"
                            title={L('Couleur pseudo', 'Username color')}
                          />
                          <input
                            type="text"
                            value={line.user}
                            onChange={(e) =>
                              onChangeConfig((prev) => ({
                                ...prev,
                                twitch: {
                                  ...prev.twitch,
                                  messages: prev.twitch.messages.map((m, i) =>
                                    i === idx ? { ...m, user: e.target.value } : m
                                  ),
                                },
                              }))
                            }
                            placeholder={L('Pseudo', 'Username')}
                            className="flex-1 min-w-0 text-[12.5px] font-semibold text-[#1d1d1f] bg-[#f5f5f7] rounded-lg px-2 py-1 focus:outline-none"
                          />
                          <select
                            value={line.badge ?? 'none'}
                            onChange={(e) =>
                              onChangeConfig((prev) => ({
                                ...prev,
                                twitch: {
                                  ...prev.twitch,
                                  messages: prev.twitch.messages.map((m, i) =>
                                    i === idx
                                      ? {
                                          ...m,
                                          badge: e.target
                                            .value as NonNullable<TwitchMessage['badge']>,
                                        }
                                      : m
                                  ),
                                },
                              }))
                            }
                            className="text-[11px] font-medium bg-[#f5f5f7] text-[#1d1d1f] rounded-lg px-2 py-1 focus:outline-none"
                          >
                            {TWITCH_BADGES.map((b) => (
                              <option key={b} value={b}>
                                {b === 'none' ? L('Sans', 'None') : b.toUpperCase()}
                              </option>
                            ))}
                          </select>
                          {config.twitch.messages.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                onChangeConfig((prev) => ({
                                  ...prev,
                                  twitch: {
                                    ...prev.twitch,
                                    messages: prev.twitch.messages.filter(
                                      (_, i) => i !== idx
                                    ),
                                  },
                                }))
                              }
                              className="p-1 text-[#86868b] hover:text-[#ff3b30] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          value={line.text}
                          onChange={(e) =>
                            onChangeConfig((prev) => ({
                              ...prev,
                              twitch: {
                                ...prev.twitch,
                                messages: prev.twitch.messages.map((m, i) =>
                                  i === idx ? { ...m, text: e.target.value } : m
                                ),
                              },
                            }))
                          }
                          placeholder="Message"
                          className="w-full text-[12.5px] text-[#1d1d1f] bg-transparent border-t border-black/[0.05] pt-1.5 focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* 3. DISCORD */}
            {config.assetId === 'discord' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLS}>{L('Salon', 'Channel')}</label>
                    <input
                      type="text"
                      value={config.discord.channel}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          discord: { ...prev.discord, channel: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>{L('Auteur', 'Author')}</label>
                    <input
                      type="text"
                      value={config.discord.author}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          discord: { ...prev.discord, author: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLS}>{L('Badge rôle', 'Role badge')}</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={config.discord.roleColor}
                        onChange={(e) =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            discord: { ...prev.discord, roleColor: e.target.value },
                          }))
                        }
                        className="w-7 h-7 shrink-0"
                      />
                      <input
                        type="text"
                        value={config.discord.roleBadge}
                        onChange={(e) =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            discord: { ...prev.discord, roleBadge: e.target.value },
                          }))
                        }
                        className={INPUT_CLS}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={LABEL_CLS}>{L('Horodatage', 'Timestamp')}</label>
                    <input
                      type="text"
                      value={config.discord.timestamp}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          discord: { ...prev.discord, timestamp: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLS}>Message</label>
                  <textarea
                    rows={3}
                    value={config.discord.text}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        discord: { ...prev.discord, text: e.target.value },
                      }))
                    }
                    className={INPUT_CLS + ' resize-none'}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className={LABEL_CLS + ' mb-0'}>{L('Réactions', 'Reactions')}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          discord: {
                            ...prev.discord,
                            reactions: [
                              ...prev.discord.reactions,
                              { emoji: '🔥', count: 12 },
                            ],
                          },
                        }))
                      }
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0071e3] hover:underline cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{L('Ajouter', 'Add')}</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {config.discord.reactions.map((rx, idx) => (
                      <div
                        key={idx}
                        className="inline-flex items-center gap-1.5 bg-white rounded-xl px-2.5 py-1 border border-black/[0.08]"
                      >
                        <input
                          type="text"
                          value={rx.emoji}
                          onChange={(e) =>
                            onChangeConfig((prev) => ({
                              ...prev,
                              discord: {
                                ...prev.discord,
                                reactions: prev.discord.reactions.map((r, i) =>
                                  i === idx ? { ...r, emoji: e.target.value } : r
                                ),
                              },
                            }))
                          }
                          className="w-6 text-center text-[13px] bg-transparent focus:outline-none"
                        />
                        <input
                          type="number"
                          min={1}
                          value={rx.count}
                          onChange={(e) =>
                            onChangeConfig((prev) => ({
                              ...prev,
                              discord: {
                                ...prev.discord,
                                reactions: prev.discord.reactions.map((r, i) =>
                                  i === idx
                                    ? { ...r, count: Math.max(1, Number(e.target.value) || 1) }
                                    : r
                                ),
                              },
                            }))
                          }
                          className="w-12 text-[12px] font-mono text-[#1d1d1f] bg-[#f5f5f7] rounded px-1.5 py-0.5 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onChangeConfig((prev) => ({
                              ...prev,
                              discord: {
                                ...prev.discord,
                                reactions: prev.discord.reactions.filter(
                                  (_, i) => i !== idx
                                ),
                              },
                            }))
                          }
                          className="text-[#86868b] hover:text-[#ff3b30] cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* 4. TWEET / POST X */}
            {config.assetId === 'tweet' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLS}>{L('Nom', 'Name')}</label>
                    <input
                      type="text"
                      value={config.tweet.name}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          tweet: { ...prev.tweet, name: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>@handle</label>
                    <input
                      type="text"
                      value={config.tweet.handle}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          tweet: { ...prev.tweet, handle: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLS}>{L('Badge vérifié', 'Verified badge')}</label>
                  <div className="inline-flex items-center p-1 rounded-full bg-white border border-black/[0.06]">
                    {(
                      [
                        { id: 'blue', label: L('Bleu', 'Blue') },
                        { id: 'gold', label: L('Or', 'Gold') },
                        { id: 'none', label: L('Aucun', 'None') },
                      ] as const
                    ).map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            tweet: { ...prev.tweet, verified: v.id },
                          }))
                        }
                        className={`px-3 py-1 rounded-full text-[12px] font-medium transition-all cursor-pointer ${
                          config.tweet.verified === v.id
                            ? 'bg-[#1d1d1f] text-white'
                            : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLS}>{L('Texte du post', 'Post text')}</label>
                  <textarea
                    rows={3}
                    value={config.tweet.text}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        tweet: { ...prev.tweet, text: e.target.value },
                      }))
                    }
                    className={INPUT_CLS + ' resize-none'}
                  />
                </div>

                <div>
                  <label className={LABEL_CLS}>{L('Phrase à surligner', 'Phrase to highlight')}</label>
                  <input
                    type="text"
                    value={config.tweet.highlightPhrase}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        tweet: { ...prev.tweet, highlightPhrase: e.target.value },
                      }))
                    }
                    placeholder={L('Extrait exact du texte ci-dessus…', 'Exact excerpt of the text above…')}
                    className={INPUT_CLS}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className={LABEL_CLS}>Likes</label>
                    <input
                      type="text"
                      value={config.tweet.likes}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          tweet: { ...prev.tweet, likes: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>{L('Republ.', 'Reposts')}</label>
                    <input
                      type="text"
                      value={config.tweet.retweets}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          tweet: { ...prev.tweet, retweets: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>{L('Vues', 'Views')}</label>
                    <input
                      type="text"
                      value={config.tweet.views}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          tweet: { ...prev.tweet, views: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                </div>
              </>
            )}

            {/* 5. NOTIFICATION iOS */}
            {config.assetId === 'notification' && (
              <>
                <div>
                  <label className={LABEL_CLS}>Application</label>
                  <div className="flex flex-wrap gap-1.5">
                    {NOTIFICATION_APPS.map((app) => (
                      <button
                        key={app}
                        type="button"
                        onClick={() =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            notification: { ...prev.notification, app },
                          }))
                        }
                        className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-all cursor-pointer ${
                          config.notification.app === app
                            ? 'bg-[#1d1d1f] text-white'
                            : 'bg-white text-[#6e6e73] border border-black/[0.06] hover:text-[#1d1d1f]'
                        }`}
                      >
                        {app === 'Banque' ? L('Banque', 'Bank') : app}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className={LABEL_CLS}>{L('Titre', 'Title')}</label>
                    <input
                      type="text"
                      value={config.notification.title}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          notification: {
                            ...prev.notification,
                            title: e.target.value,
                          },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>{L('Heure', 'Time')}</label>
                    <input
                      type="text"
                      value={config.notification.timeLabel}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          notification: {
                            ...prev.notification,
                            timeLabel: e.target.value,
                          },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLS}>{L('Contenu', 'Content')}</label>
                  <textarea
                    rows={3}
                    value={config.notification.body}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        notification: {
                          ...prev.notification,
                          body: e.target.value,
                        },
                      }))
                    }
                    className={INPUT_CLS + ' resize-none'}
                  />
                </div>
              </>
            )}

            {/* 6. YOUTUBE COMMENT */}
            {config.assetId === 'youtube-comment' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLS}>{L('Auteur', 'Author')}</label>
                    <input
                      type="text"
                      value={config.youtubeComment.author}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          youtubeComment: {
                            ...prev.youtubeComment,
                            author: e.target.value,
                          },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Date</label>
                    <input
                      type="text"
                      value={config.youtubeComment.timeAgo}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          youtubeComment: {
                            ...prev.youtubeComment,
                            timeAgo: e.target.value,
                          },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLS}>{L('Commentaire', 'Comment')}</label>
                  <textarea
                    rows={3}
                    value={config.youtubeComment.text}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        youtubeComment: {
                          ...prev.youtubeComment,
                          text: e.target.value,
                        },
                      }))
                    }
                    className={INPUT_CLS + ' resize-none'}
                  />
                </div>

                <div>
                  <label className={LABEL_CLS}>Likes</label>
                  <input
                    type="text"
                    value={config.youtubeComment.likes}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        youtubeComment: {
                          ...prev.youtubeComment,
                          likes: e.target.value,
                        },
                      }))
                    }
                    className={INPUT_CLS}
                  />
                </div>

                <div className="space-y-1">
                  <AppleToggle
                    label={L('Commentaire épinglé', 'Pinned comment')}
                    checked={config.youtubeComment.pinned}
                    onChange={(pinned) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        youtubeComment: { ...prev.youtubeComment, pinned },
                      }))
                    }
                  />
                  <AppleToggle
                    label={L('Cœur du créateur', 'Creator heart')}
                    checked={config.youtubeComment.hearted}
                    onChange={(hearted) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        youtubeComment: { ...prev.youtubeComment, hearted },
                      }))
                    }
                  />
                </div>
              </>
            )}

            {/* 7. GOOGLE SEARCH */}
            {config.assetId === 'google-search' && (
              <>
                <div>
                  <label className={LABEL_CLS}>{L('Requête tapée en direct', 'Live-typed query')}</label>
                  <input
                    type="text"
                    value={config.googleSearch.query}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        googleSearch: {
                          ...prev.googleSearch,
                          query: e.target.value,
                        },
                      }))
                    }
                    className={INPUT_CLS}
                  />
                </div>

                <div className="space-y-2">
                  <label className={LABEL_CLS}>{L('Suggestions automatiques', 'Autocomplete suggestions')}</label>
                  {[0, 1, 2].map((idx) => (
                    <input
                      key={idx}
                      type="text"
                      value={config.googleSearch.suggestions[idx] ?? ''}
                      onChange={(e) =>
                        onChangeConfig((prev) => {
                          const next = [...prev.googleSearch.suggestions];
                          next[idx] = e.target.value;
                          return {
                            ...prev,
                            googleSearch: {
                              ...prev.googleSearch,
                              suggestions: next,
                            },
                          };
                        })
                      }
                      placeholder={`Suggestion ${idx + 1}`}
                      className={INPUT_CLS}
                    />
                  ))}
                </div>
              </>
            )}

            {/* 8. PRESS ARTICLE */}
            {config.assetId === 'press-article' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLS}>{L('Journal / Source', 'Newspaper / Source')}</label>
                    <input
                      type="text"
                      value={config.pressArticle.publication}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          pressArticle: {
                            ...prev.pressArticle,
                            publication: e.target.value,
                          },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Date</label>
                    <input
                      type="text"
                      value={config.pressArticle.date}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          pressArticle: {
                            ...prev.pressArticle,
                            date: e.target.value,
                          },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLS}>{L('Gros titre', 'Headline')}</label>
                  <input
                    type="text"
                    value={config.pressArticle.headline}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        pressArticle: {
                          ...prev.pressArticle,
                          headline: e.target.value,
                        },
                      }))
                    }
                    className={INPUT_CLS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLS}>{L('Paragraphe', 'Paragraph')}</label>
                  <textarea
                    rows={3}
                    value={config.pressArticle.body}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        pressArticle: {
                          ...prev.pressArticle,
                          body: e.target.value,
                        },
                      }))
                    }
                    className={INPUT_CLS + ' resize-none'}
                  />
                </div>

                <div>
                  <label className={LABEL_CLS}>{L('Phrase à surligner au stabilo', 'Phrase to highlight')}</label>
                  <input
                    type="text"
                    value={config.pressArticle.highlightPhrase}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        pressArticle: {
                          ...prev.pressArticle,
                          highlightPhrase: e.target.value,
                        },
                      }))
                    }
                    className={INPUT_CLS}
                  />
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-[13px] font-medium text-[#1d1d1f]">
                    {L('Couleur du stabilo', 'Highlighter color')}
                  </span>
                  <div className="flex items-center gap-2">
                    {HIGHLIGHT_SWATCHES.map((sw) => {
                      const active =
                        config.pressArticle.highlightColor.toLowerCase() ===
                        sw.color.toLowerCase();
                      return (
                        <button
                          key={sw.color}
                          type="button"
                          onClick={() =>
                            onChangeConfig((prev) => ({
                              ...prev,
                              pressArticle: {
                                ...prev.pressArticle,
                                highlightColor: sw.color,
                              },
                            }))
                          }
                          title={sw.label}
                          aria-label={sw.label}
                          className={`w-6 h-6 rounded-full border transition-transform cursor-pointer ${
                            active
                              ? 'scale-110 ring-2 ring-[#1d1d1f] ring-offset-2 border-black/20'
                              : 'border-black/15 hover:scale-105'
                          }`}
                          style={{ backgroundColor: sw.color }}
                        />
                      );
                    })}
                  </div>
                </div>

                <AppleToggle
                  label={L('Zoom caméra documentaire', 'Documentary camera zoom')}
                  checked={config.pressArticle.cameraZoom}
                  onChange={(cameraZoom) =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      pressArticle: { ...prev.pressArticle, cameraZoom },
                    }))
                  }
                />
              </>
            )}

            {/* 9. REDACTED DOSSIER */}
            {config.assetId === 'redacted' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLS}>{L('Code dossier', 'File code')}</label>
                    <input
                      type="text"
                      value={config.redacted.docCode}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          redacted: { ...prev.redacted, docCode: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>{L('Tampon rouge', 'Red stamp')}</label>
                    <input
                      type="text"
                      value={config.redacted.stampText}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          redacted: { ...prev.redacted, stampText: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLS}>{L('Titre du document', 'Document title')}</label>
                  <input
                    type="text"
                    value={config.redacted.title}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        redacted: { ...prev.redacted, title: e.target.value },
                      }))
                    }
                    className={INPUT_CLS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLS}>{L('Lignes du rapport (1 par ligne)', 'Report lines (one per line)')}</label>
                  <textarea
                    rows={4}
                    value={config.redacted.lines.join('\n')}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        redacted: {
                          ...prev.redacted,
                          lines: e.target.value.split('\n'),
                        },
                      }))
                    }
                    className={INPUT_CLS + ' font-mono text-[12px] resize-none'}
                  />
                </div>

                <AppleToggle
                  label={L('Mode Révélation (dévoiler le texte)', 'Reveal mode (uncover the text)')}
                  checked={config.redacted.revealMode}
                  onChange={(revealMode) =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      redacted: { ...prev.redacted, revealMode },
                    }))
                  }
                />
              </>
            )}

            {/* 10. TIMELINE */}
            {config.assetId === 'timeline' && (
              <>
                <div>
                  <label className={LABEL_CLS}>{L('Titre de la frise', 'Timeline title')}</label>
                  <input
                    type="text"
                    value={config.timeline.heading}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        timeline: { ...prev.timeline, heading: e.target.value },
                      }))
                    }
                    className={INPUT_CLS}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className={LABEL_CLS + ' mb-0'}>{L('Étapes clés', 'Milestones')}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          timeline: {
                            ...prev.timeline,
                            milestones: [
                              ...prev.timeline.milestones,
                              {
                                year: '2026',
                                title: L('Nouvelle étape', 'New milestone'),
                                subtitle: L('Point décisif', 'Turning point'),
                              },
                            ],
                          },
                        }))
                      }
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0071e3] hover:underline cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{L('Ajouter', 'Add')}</span>
                    </button>
                  </div>

                  <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                    {config.timeline.milestones.map(
                      (ms: TimelineMilestone, idx: number) => (
                        <div
                          key={idx}
                          className="bg-white rounded-xl p-2.5 border border-black/[0.06] space-y-1.5"
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={ms.year}
                              onChange={(e) =>
                                onChangeConfig((prev) => ({
                                  ...prev,
                                  timeline: {
                                    ...prev.timeline,
                                    milestones: prev.timeline.milestones.map(
                                      (item, i) =>
                                        i === idx
                                          ? { ...item, year: e.target.value }
                                          : item
                                    ),
                                  },
                                }))
                              }
                              placeholder={L('Année', 'Year')}
                              className="w-20 text-[12px] font-mono font-semibold bg-[#f5f5f7] rounded-lg px-2 py-1 focus:outline-none"
                            />
                            <input
                              type="text"
                              value={ms.title}
                              onChange={(e) =>
                                onChangeConfig((prev) => ({
                                  ...prev,
                                  timeline: {
                                    ...prev.timeline,
                                    milestones: prev.timeline.milestones.map(
                                      (item, i) =>
                                        i === idx
                                          ? { ...item, title: e.target.value }
                                          : item
                                    ),
                                  },
                                }))
                              }
                              placeholder={L('Titre', 'Title')}
                              className="flex-1 min-w-0 text-[12.5px] font-medium text-[#1d1d1f] bg-transparent focus:outline-none"
                            />
                            {config.timeline.milestones.length > 2 && (
                              <button
                                type="button"
                                onClick={() =>
                                  onChangeConfig((prev) => ({
                                    ...prev,
                                    timeline: {
                                      ...prev.timeline,
                                      milestones: prev.timeline.milestones.filter(
                                        (_, i) => i !== idx
                                      ),
                                    },
                                  }))
                                }
                                className="p-1 text-[#86868b] hover:text-[#ff3b30] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <input
                            type="text"
                            value={ms.subtitle}
                            onChange={(e) =>
                              onChangeConfig((prev) => ({
                                ...prev,
                                timeline: {
                                  ...prev.timeline,
                                  milestones: prev.timeline.milestones.map(
                                    (item, i) =>
                                      i === idx
                                        ? { ...item, subtitle: e.target.value }
                                        : item
                                  ),
                                },
                              }))
                            }
                            placeholder={L('Sous-titre', 'Subtitle')}
                            className="w-full text-[12px] text-[#6e6e73] bg-transparent border-t border-black/[0.05] pt-1 focus:outline-none"
                          />
                        </div>
                      )
                    )}
                  </div>
                </div>
              </>
            )}

            {/* 11. COUNTER & DATA */}
            {config.assetId === 'counter' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLS}>{L('Libellé', 'Label')}</label>
                    <input
                      type="text"
                      value={config.counter.label}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          counter: { ...prev.counter, label: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>{L('Badge variation', 'Change badge')}</label>
                    <input
                      type="text"
                      value={config.counter.deltaText}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          counter: { ...prev.counter, deltaText: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLS}>{L('Valeur départ', 'Start value')}</label>
                    <input
                      type="number"
                      value={config.counter.startValue}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          counter: {
                            ...prev.counter,
                            startValue: Number(e.target.value) || 0,
                          },
                        }))
                      }
                      className={INPUT_CLS + ' font-mono'}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>{L('Valeur finale', 'End value')}</label>
                    <input
                      type="number"
                      value={config.counter.endValue}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          counter: {
                            ...prev.counter,
                            endValue: Number(e.target.value) || 0,
                          },
                        }))
                      }
                      className={INPUT_CLS + ' font-mono'}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLS}>{L('Préfixe', 'Prefix')}</label>
                    <input
                      type="text"
                      value={config.counter.prefix}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          counter: { ...prev.counter, prefix: e.target.value },
                        }))
                      }
                      placeholder={L('ex. $', 'e.g. $')}
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>{L('Suffixe', 'Suffix')}</label>
                    <input
                      type="text"
                      value={config.counter.suffix}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          counter: { ...prev.counter, suffix: e.target.value },
                        }))
                      }
                      placeholder={L('ex. €', 'e.g. €')}
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <AppleToggle
                    label={L('Afficher la courbe boursière', 'Show the stock chart')}
                    checked={config.counter.showChart}
                    onChange={(showChart) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        counter: { ...prev.counter, showChart },
                      }))
                    }
                  />
                  <AppleToggle
                    label={L('Tendance haussière (vert)', 'Upward trend (green)')}
                    checked={config.counter.chartPositive}
                    onChange={(chartPositive) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        counter: { ...prev.counter, chartPositive },
                      }))
                    }
                  />
                </div>
              </>
            )}

            {/* 12. LOWER THIRD */}
            {config.assetId === 'lower-third' && (
              <>
                <div>
                  <label className={LABEL_CLS}>{L('Style d’habillage', 'Style')}</label>
                  <div className="inline-flex items-center p-1 rounded-full bg-white border border-black/[0.06]">
                    {(
                      [
                        { id: 'apple', label: 'Apple' },
                        { id: 'documentary', label: L('Documentaire', 'Documentary') },
                        { id: 'podcast', label: 'Podcast' },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            lowerThird: { ...prev.lowerThird, style: s.id },
                          }))
                        }
                        className={`px-3 py-1 rounded-full text-[12px] font-medium transition-all cursor-pointer ${
                          config.lowerThird.style === s.id
                            ? 'bg-[#1d1d1f] text-white'
                            : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLS}>{L('Nom / Titre', 'Name / Title')}</label>
                  <input
                    type="text"
                    value={config.lowerThird.name}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        lowerThird: { ...prev.lowerThird, name: e.target.value },
                      }))
                    }
                    className={INPUT_CLS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLS}>{L('Rôle / Sous-titre', 'Role / Subtitle')}</label>
                  <input
                    type="text"
                    value={config.lowerThird.role}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        lowerThird: { ...prev.lowerThird, role: e.target.value },
                      }))
                    }
                    className={INPUT_CLS}
                  />
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-[13px] font-medium text-[#1d1d1f]">
                    {L('Couleur d’accent', 'Accent color')}
                  </span>
                  <div className="flex items-center gap-2">
                    {ACCENT_SWATCHES.map((color) => {
                      const active =
                        config.accentColor.toLowerCase() === color.toLowerCase();
                      return (
                        <button
                          key={color}
                          type="button"
                          onClick={() =>
                            onChangeConfig((prev) => ({ ...prev, accentColor: color }))
                          }
                          aria-label={`Couleur ${color}`}
                          className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                            active
                              ? 'scale-115 ring-2 ring-[#0071e3] ring-offset-2'
                              : 'hover:scale-105'
                          }`}
                          style={{ backgroundColor: color }}
                        />
                      );
                    })}
                  </div>
                </div>

                <AppleToggle
                  label={L('Flèche callout dessinée à la main', 'Hand-drawn callout arrow')}
                  checked={config.lowerThird.showCalloutArrow}
                  onChange={(showCalloutArrow) =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      lowerThird: { ...prev.lowerThird, showCalloutArrow },
                    }))
                  }
                />
              </>
            )}

            {/* 13. KINETIC TITLE */}
            {config.assetId === 'kinetic-title' && (
              <>
                <StylePicker
                  label="Animation"
                  value={config.kineticTitle.style}
                  options={[
                    { id: 'reveal', label: L('Révélation', 'Reveal') },
                    { id: 'stagger', label: L('Rebond', 'Bounce') },
                    { id: 'impact', label: 'Impact' },
                  ] as const}
                  onChange={(style) =>
                    onChangeConfig((prev) => ({ ...prev, kineticTitle: { ...prev.kineticTitle, style } }))
                  }
                />
                <div>
                  <label className={LABEL_CLS}>{L('Texte · *mot* = mis en avant', 'Text · *word* = highlighted')}</label>
                  <textarea
                    rows={3}
                    value={config.kineticTitle.text}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        kineticTitle: { ...prev.kineticTitle, text: e.target.value },
                      }))
                    }
                    className={INPUT_CLS + ' resize-none'}
                  />
                </div>
                {config.kineticTitle.style !== 'impact' && (
                  <div>
                    <label className={LABEL_CLS}>{L('Sous-titre', 'Subtitle')}</label>
                    <input
                      type="text"
                      value={config.kineticTitle.subtitle}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          kineticTitle: { ...prev.kineticTitle, subtitle: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                )}
                <AccentRow
                  value={config.accentColor}
                  onChange={(accentColor) => onChangeConfig((prev) => ({ ...prev, accentColor }))}
                />
              </>
            )}

            {/* 14. CHAPTER BAR */}
            {config.assetId === 'chapter-bar' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLS}>{L('Préfixe', 'Prefix')}</label>
                    <input
                      type="text"
                      value={config.chapterBar.prefix}
                      placeholder={L('ex. Partie', 'e.g. Part')}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          chapterBar: { ...prev.chapterBar, prefix: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>{L('Chapitre en cours', 'Current chapter')}</label>
                    <select
                      value={config.chapterBar.current}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          chapterBar: { ...prev.chapterBar, current: Number(e.target.value) },
                        }))
                      }
                      className={INPUT_CLS + ' cursor-pointer'}
                    >
                      {config.chapterBar.chapters.map((c, i) => (
                        <option key={i} value={i}>
                          {i + 1}. {c || L('Sans titre', 'Untitled')}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className={LABEL_CLS}>{L('Chapitres', 'Chapters')}</label>
                  {config.chapterBar.chapters.map((c, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="w-5 text-[12px] apple-num text-[#86868b] text-right">{i + 1}</span>
                      <input
                        type="text"
                        value={c}
                        onChange={(e) =>
                          onChangeConfig((prev) => {
                            const chapters = [...prev.chapterBar.chapters];
                            chapters[i] = e.target.value;
                            return { ...prev, chapterBar: { ...prev.chapterBar, chapters } };
                          })
                        }
                        className={INPUT_CLS}
                      />
                      <button
                        type="button"
                        disabled={config.chapterBar.chapters.length <= 2}
                        onClick={() =>
                          onChangeConfig((prev) => {
                            const chapters = prev.chapterBar.chapters.filter((_, k) => k !== i);
                            return {
                              ...prev,
                              chapterBar: {
                                ...prev.chapterBar,
                                chapters,
                                current: Math.min(prev.chapterBar.current, chapters.length - 1),
                              },
                            };
                          })
                        }
                        aria-label={L('Supprimer le chapitre', 'Delete chapter')}
                        className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-[#86868b] hover:text-[#ff3b30] disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {config.chapterBar.chapters.length < 8 && (
                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          chapterBar: {
                            ...prev.chapterBar,
                            chapters: [...prev.chapterBar.chapters, L('Nouveau chapitre', 'New chapter')],
                          },
                        }))
                      }
                      className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#0071e3] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Ajouter un chapitre
                    </button>
                  )}
                </div>
                <AccentRow
                  value={config.accentColor}
                  onChange={(accentColor) => onChangeConfig((prev) => ({ ...prev, accentColor }))}
                />
              </>
            )}

            {/* 15. COUNTDOWN */}
            {config.assetId === 'countdown' && (
              <>
                <StylePicker
                  label="Style"
                  value={config.countdown.style}
                  options={[
                    { id: 'ring', label: L('Anneau', 'Ring') },
                    { id: 'leader', label: L('Amorce cinéma', 'Film leader') },
                  ] as const}
                  onChange={(style) =>
                    onChangeConfig((prev) => ({ ...prev, countdown: { ...prev.countdown, style } }))
                  }
                />
                <MiniSlider
                  label={L('Départ', 'Start')}
                  value={config.countdown.from}
                  min={1}
                  max={10}
                  step={1}
                  format={(v) => String(v)}
                  onChange={(from) =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      countdown: { ...prev.countdown, from },
                      durationSec: Math.max(prev.durationSec, Math.min(10, from + 0.5)),
                    }))
                  }
                />
                <div>
                  <label className={LABEL_CLS}>{L('Libellé', 'Label')}</label>
                  <input
                    type="text"
                    value={config.countdown.label}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        countdown: { ...prev.countdown, label: e.target.value },
                      }))
                    }
                    className={INPUT_CLS}
                  />
                </div>
                {config.countdown.style === 'ring' && (
                  <AccentRow
                    value={config.accentColor}
                    onChange={(accentColor) => onChangeConfig((prev) => ({ ...prev, accentColor }))}
                  />
                )}
              </>
            )}

            {/* 16. QUOTE */}
            {config.assetId === 'quote' && (
              <>
                <div>
                  <label className={LABEL_CLS}>{L('Citation · *mot* = mis en avant', 'Quote · *word* = highlighted')}</label>
                  <textarea
                    rows={4}
                    value={config.quote.text}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({ ...prev, quote: { ...prev.quote, text: e.target.value } }))
                    }
                    className={INPUT_CLS + ' resize-none'}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLS}>{L('Auteur', 'Author')}</label>
                    <input
                      type="text"
                      value={config.quote.author}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({ ...prev, quote: { ...prev.quote, author: e.target.value } }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Source</label>
                    <input
                      type="text"
                      value={config.quote.source}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({ ...prev, quote: { ...prev.quote, source: e.target.value } }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                </div>
                <AccentRow
                  value={config.accentColor}
                  onChange={(accentColor) => onChangeConfig((prev) => ({ ...prev, accentColor }))}
                />
              </>
            )}

            {/* 17. LIGHT LEAKS */}
            {config.assetId === 'light-leak' && (
              <>
                <StylePicker
                  label={L('Effet', 'Effect')}
                  value={config.lightLeak.style}
                  options={[
                    { id: 'leak', label: L('Fuites de lumière', 'Light leaks') },
                    { id: 'burn', label: L('Brûlure pellicule', 'Film burn') },
                    { id: 'flare', label: L('Flare anamorphique', 'Anamorphic flare') },
                  ] as const}
                  onChange={(style) =>
                    onChangeConfig((prev) => ({ ...prev, lightLeak: { ...prev.lightLeak, style } }))
                  }
                />
                <MiniSlider
                  label={L('Chaleur', 'Warmth')}
                  value={config.lightLeak.warmth}
                  min={0}
                  max={1}
                  step={0.01}
                  format={(v) => (v > 0.66 ? L('Chaud', 'Warm') : v < 0.33 ? L('Froid', 'Cool') : L('Neutre', 'Neutral'))}
                  onChange={(warmth) =>
                    onChangeConfig((prev) => ({ ...prev, lightLeak: { ...prev.lightLeak, warmth } }))
                  }
                />
                <MiniSlider
                  label={L('Intensité', 'Intensity')}
                  value={config.lightLeak.intensity}
                  min={0.1}
                  max={1.5}
                  step={0.01}
                  format={(v) => `${Math.round(v * 100)} %`}
                  onChange={(intensity) =>
                    onChangeConfig((prev) => ({ ...prev, lightLeak: { ...prev.lightLeak, intensity } }))
                  }
                />
                <p className="text-[12px] text-[#86868b] leading-relaxed">
                  {L('Exportez sur fond Sombre et posez le clip au-dessus de votre plan en mode de fusion « Écran » (ou « Ajout ») pour un rendu naturel.', 'Export on the Dark backdrop and place the clip above your shot in “Screen” (or “Add”) blend mode for a natural look.')}
                </p>
              </>
            )}
          </div>

          {/* Global Duration & Scale Sliders */}
          <div className="pt-4 border-t border-black/[0.06] space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[13px] font-medium text-[#1d1d1f]">
                  {L('Durée de la boucle', 'Loop duration')}
                </span>
                <span className="text-[13px] apple-num text-[#6e6e73]">
                  {fr(config.durationSec, 1)} s
                </span>
              </div>
              <input
                type="range"
                min={3}
                max={10}
                step={0.5}
                value={config.durationSec}
                onChange={(e) =>
                  onChangeConfig((prev) => ({
                    ...prev,
                    durationSec: parseFloat(e.target.value),
                  }))
                }
                style={{ '--range-progress': `${durationPct}%` } as React.CSSProperties}
                className="apple-slider w-full"
                aria-label={L('Durée de la boucle', 'Loop duration')}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[13px] font-medium text-[#1d1d1f]">
                  {L('Échelle', 'Scale')}
                </span>
                <span className="text-[13px] apple-num text-[#6e6e73]">
                  {Math.round(config.scale * 100)} %
                </span>
              </div>
              <input
                type="range"
                min={0.7}
                max={1.3}
                step={0.02}
                value={config.scale}
                onChange={(e) =>
                  onChangeConfig((prev) => ({
                    ...prev,
                    scale: parseFloat(e.target.value),
                  }))
                }
                style={{ '--range-progress': `${scalePct}%` } as React.CSSProperties}
                className="apple-slider w-full"
                aria-label={L('Échelle de l’asset', 'Asset scale')}
              />
            </div>
          </div>
        </aside>
      </section>
    </div>
  );
};
