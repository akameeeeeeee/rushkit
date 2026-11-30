import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ColorParams,
  EffectStack,
  ExportTarget,
  ForgePreset,
  OpticsParams,
} from './types/forge';
import { cloneEffectStack } from './lib/presets';
import type {
  CustomMediaInfo,
  WebGLPreviewEngine,
} from './engine/WebGLPreviewEngine';
import { compileTarget, downloadCompiledOutput, downloadCompleteZipPack } from './compilers';
import { Package } from 'lucide-react';
import type { AssetConfig } from './assets/types';
import { DEFAULT_ASSET_CONFIG } from './assets/assetDefaults';
import { Navbar, type ExportMenuItem, type RushKitTab } from './components/Navbar';
import { MotionAssetsTab } from './components/MotionAssetsTab';
import { LookStudioTab } from './components/LookStudioTab';
import { HomeTab } from './components/HomeTab';
import { SubtitlesTab } from './components/SubtitlesTab';
import { ToolsTab } from './tools/ToolsTab';
import {
  NEUTRAL_COLOR_STACK,
} from './components/StudioSection';
import { RushKitMark, SoftwareLogo } from './components/SoftwareLogos';
import type { ToastAction } from './lib/toast';
import type { CameraProfileId } from './engine/cameraProfiles';
import { loadPref, savePref } from './lib/prefs';
import { L } from './lib/i18n';
import { CreatorCredit } from './components/CreatorCredit';

function slugifyPreset(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'rushkit-look';
}

function enforceCinemaGradingStack(source: EffectStack): EffectStack {
  const cloned = cloneEffectStack(source);
  cloned.color.enabled = true;
  cloned.optics = {
    ...cloned.optics,
    enabled: true,
  };
  cloned.motion = {
    enabled: false,
    shakeAmount: 0,
    shakeFrequency: 2.0,
    zoomPunch: 0,
    whipPan: 0,
    glitch: 0,
    crtScanlines: 0,
  };
  return cloned;
}

// The address bar always stays on the bare site URL (no #anchor). The current page lives in
// the browser history state instead, so Back / Forward and a page reload still work.
// Old #anchor links (French or English) still open the right page, then the URL is cleaned.
const HASH_PAGE: Record<string, RushKitTab> = {
  assets: 'assets',
  subtitles: 'subtitles',
  'sous-titres': 'subtitles',
  'color-grading': 'grading',
  grading: 'grading',
  etalonnage: 'grading',
  tools: 'tools',
  outils: 'tools',
};
const LEGACY_TOOL: Record<string, string> = {
  'zones-securite': 'safe-zones',
  'createur-lut': 'lut-creator',
  convertisseur: 'converter',
  volume: 'loudness',
  calculateurs: 'calculators',
  extracteur: 'frame-grabber',
};

type Route = { tab: RushKitTab; sub: string | null };

function isRoute(v: unknown): v is Route {
  return !!v && typeof v === 'object' && typeof (v as Route).tab === 'string';
}

function cleanUrl(): string {
  return window.location.pathname + window.location.search;
}

function initialRoute(): Route {
  if (isRoute(window.history.state)) return window.history.state;
  const [head, rawSub] = window.location.hash.replace('#', '').split('/');
  const tab = HASH_PAGE[head] ?? 'home';
  const sub = tab === 'tools' && rawSub ? LEGACY_TOOL[rawSub] ?? rawSub : null;
  const route: Route = { tab, sub };
  window.history.replaceState(route, '', cleanUrl());
  return route;
}

export const App: React.FC = () => {

  // Current page, kept in the browser history (Back / Forward) with a clean URL
  const [route, setRoute] = useState<Route>(() => initialRoute());
  const activeTab = route.tab;

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => setRoute(isRoute(e.state) ? e.state : { tab: 'home', sub: null });
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Navbar CTA of the Sous-titres page (registered by the page itself)
  const subtitlesActionRef = useRef<(() => void) | null>(null);

  // Tool 1: Motion Assets state (persisted across tab switches)
  const [assetConfig, setAssetConfig] = useState<AssetConfig>(() =>
    structuredClone(DEFAULT_ASSET_CONFIG)
  );
  const [isExportingAsset, setIsExportingAsset] = useState(false);

  // Tool 2: Cinema LOG Color Grading + Cinematic Optics state
  const [stack, setStack] = useState<EffectStack>(() =>
    // New visitors start from a neutral image: no grade, no cinema look. They pick their own.
    enforceCinemaGradingStack(NEUTRAL_COLOR_STACK)
  );
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [customMedia, setCustomMedia] = useState<CustomMediaInfo | null>(null);
  const [logMode, setLogMode] = useState(true);
  const [inputProfile, setInputProfile] = useState<CameraProfileId>(
    () => loadPref('rushkit:camera-profile', 'rec709') as CameraProfileId
  );
  useEffect(() => savePref('rushkit:camera-profile', inputProfile), [inputProfile]);
  // The camera profile only applies to the user's own footage (the demo clip is Rec.709)
  const gradedStack = useMemo<EffectStack>(
    () => ({ ...stack, inputProfile: customMedia ? inputProfile : 'rec709' }),
    [stack, customMedia, inputProfile]
  );

  const [isPlaying, setIsPlaying] = useState(true);
  const [splitCompare, setSplitCompare] = useState(true);
  const [splitPosition, setSplitPosition] = useState(0.42);

  const [highlightedTarget, setHighlightedTarget] =
    useState<ExportTarget | null>(null);
  const [activeCodeTarget, setActiveCodeTarget] =
    useState<ExportTarget>('resolveDctl');

  // Shared suite state
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    action?: ToastAction;
  } | null>(null);

  const engineRef = useRef<WebGLPreviewEngine | null>(null);
  const exportAlphaRef = useRef<(() => void) | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  // Last undoable change (reset, preset, Film Match…), also reachable with Ctrl/Cmd+Z
  const undoRef = useRef<ToastAction | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, action?: ToastAction) => {
    if (action) {
      // Wrap so that undo works once, from the toast button or the keyboard
      const original = action;
      const once: ToastAction = {
        label: original.label,
        onClick: () => {
          if (undoRef.current !== once) return;
          undoRef.current = null;
          original.onClick();
          showToastRef.current(L('Modification annulée', 'Change undone'));
        },
      };
      undoRef.current = once;
      action = once;
    }
    setToast({ id: Date.now(), message, action });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(
      () => {
        setToast(null);
        toastTimerRef.current = null;
      },
      action ? 7000 : 3600
    );
  }, []);
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  // Ctrl/Cmd+Z → undo the last reset / preset / Film Match (outside text fields)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable) &&
        (target as HTMLInputElement).type !== 'range'
      ) {
        return;
      }
      if (undoRef.current) {
        e.preventDefault();
        undoRef.current.onClick();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  // Global keyboard shortcuts (Space & B on Color Grading)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeTab !== 'grading') return;

      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (isEditing || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSplitCompare((s) => !s);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab]);

  const navigate = useCallback((tab: RushKitTab, sub: string | null = null) => {
    const next: Route = { tab, sub };
    setRoute(next);
    const cur = window.history.state;
    if (!isRoute(cur) || cur.tab !== tab || cur.sub !== sub) {
      window.history.pushState(next, '', cleanUrl());
    }
    // Instant jump: the new page cross-fades in from the top, no scroll animation
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const handleSelectTab = useCallback(
    (tab: RushKitTab) => navigate(tab),
    [navigate]
  );

  // Color Grading handlers
  const handleEngineReady = useCallback((engine: WebGLPreviewEngine | null) => {
    engineRef.current = engine;
  }, []);

  const handlePresetNameChange = useCallback((name: string) => {
    setStack((prev) => ({ ...prev, name }));
  }, []);

  // Keep the latest grading state reachable from stable callbacks (for undo snapshots)
  const gradingRef = useRef({ stack, activePresetId });
  gradingRef.current = { stack, activePresetId };

  /** Apply a new grading state and offer « Annuler » to restore the previous one. */
  const applyGradingWithUndo = useCallback(
    (next: EffectStack, nextPresetId: string | null, message: string) => {
      const before = gradingRef.current;
      setStack(next);
      setActivePresetId(nextPresetId);
      showToast(message, {
        label: L('Annuler', 'Undo'),
        onClick: () => {
          setStack(before.stack);
          setActivePresetId(before.activePresetId);
        },
      });
    },
    [showToast]
  );

  const handleSelectPreset = useCallback(
    (preset: ForgePreset) => {
      applyGradingWithUndo(
        enforceCinemaGradingStack(preset.stack),
        preset.id,
        L(`Étalonnage « ${preset.name} » appliqué`, `“${preset.name}” grade applied`)
      );
    },
    [applyGradingWithUndo]
  );

  const handleApplyMatchedStack = useCallback(
    (nextStack: EffectStack, summary: string) => {
      applyGradingWithUndo(enforceCinemaGradingStack(nextStack), null, summary);
    },
    [applyGradingWithUndo]
  );

  const handleUpdateColor = useCallback((patch: Partial<ColorParams>) => {
    setActivePresetId(null);
    setStack((prev) => ({
      ...prev,
      color: { ...prev.color, ...patch },
      motion: { ...prev.motion, enabled: false },
    }));
  }, []);

  const handleUpdateOptics = useCallback((patch: Partial<OpticsParams>) => {
    setActivePresetId(null);
    setStack((prev) => ({
      ...prev,
      optics: { ...prev.optics, ...patch },
      motion: { ...prev.motion, enabled: false },
    }));
  }, []);

  // Reset only the active panel: Couleur OR Rendu Cinéma, never both
  const handleResetColor = useCallback(() => {
    const current = gradingRef.current.stack;
    applyGradingWithUndo(
      { ...current, color: { ...NEUTRAL_COLOR_STACK.color } },
      null,
      L('Couleur réinitialisée', 'Color reset')
    );
  }, [applyGradingWithUndo]);

  const handleResetOptics = useCallback(() => {
    const current = gradingRef.current.stack;
    applyGradingWithUndo(
      { ...current, optics: { ...NEUTRAL_COLOR_STACK.optics } },
      null,
      L('Rendu cinéma remis à zéro', 'Cinema look reset')
    );
  }, [applyGradingWithUndo]);

  const handleResetToDefaultClip = useCallback(() => {
    engineRef.current?.resetToDefaultClip();
    setCustomMedia(null);
    setLogMode(true);
    showToast(L('Plan Cinéma LOG restauré', 'Cinema LOG clip restored'));
  }, [showToast]);

  const handleTriggerUpload = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleUploadFile = useCallback(
    async (file: File) => {
      const engine = engineRef.current;
      if (!engine) return;
      try {
        const info = await engine.loadCustomFile(file);
        setCustomMedia(info);
        showToast(L(`Média chargé : ${info.name}`, `Media loaded: ${info.name}`));
        document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' });
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : L('Format de média non pris en charge', 'Unsupported media format');
        showToast(msg);
      }
    },
    [showToast]
  );

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleUploadFile(file);
    }
    e.target.value = '';
  };

  const handleCaptureSnapshot = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const filename = `${slugifyPreset(stack.name)}-frame.png`;
    engine.captureSnapshot(filename);
    showToast(L(`Image enregistrée : ${filename}`, `Image saved: ${filename}`));
  }, [stack.name, showToast]);

  const handleExportZip = useCallback(async () => {
    if (isExportingZip) return;
    setIsExportingZip(true);
    try {
      const res = await downloadCompleteZipPack(gradedStack);
      showToast(
        L(`Pack téléchargé : ${res.filename} (${res.fileCount} fichiers)`, `Pack downloaded: ${res.filename} (${res.fileCount} files)`)
      );
    } catch {
      showToast(L('Erreur lors de la génération de l’archive ZIP.', 'Could not build the ZIP archive.'));
    } finally {
      setIsExportingZip(false);
    }
  }, [isExportingZip, gradedStack, showToast]);

  const handleSelectHeroSoftware = useCallback((target: ExportTarget) => {
    setHighlightedTarget(target);
    setActiveCodeTarget(target);
    document.getElementById('formats')?.scrollIntoView({ behavior: 'smooth' });
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedTarget(null);
      highlightTimerRef.current = null;
    }, 3000);
  }, []);

  const handleNavbarPrimaryAction = useCallback(() => {
    if (activeTab === 'home') {
      handleSelectTab('subtitles');
    } else if (activeTab === 'assets') {
      exportAlphaRef.current?.();
    } else if (activeTab === 'subtitles') {
      subtitlesActionRef.current?.();
    } else if (activeTab === 'tools') {
      navigate('tools');
    } else {
      void handleExportZip();
    }
  }, [activeTab, handleExportZip, handleSelectTab, navigate]);

  // Grading export menu: full pack first, then one entry per software
  const gradingExportMenu = useMemo<ExportMenuItem[]>(() => {
    const single = (target: ExportTarget) => () => {
      const out = compileTarget(target, gradedStack);
      downloadCompiledOutput(out);
      showToast(L(`Fichier téléchargé : ${out.filename}`, `File downloaded: ${out.filename}`));
    };
    const logo = (t: ExportTarget) => <SoftwareLogo target={t} size={32} />;
    // Only the .cube carries the LOG → Rec.709 conversion; the presets go after the user's own
    const isLog = (gradedStack.inputProfile ?? 'rec709') !== 'rec709';
    const afterLog = (d: string) => (isLog ? `${d.split(' · ')[0]} · ${L('après conversion LOG', 'after LOG conversion')}` : d);
    return [
      {
        id: 'zip',
        label: L('Pack complet (.zip)', 'Full pack (.zip)'),
        detail: L('Les 5 formats + guide d’installation', 'All 5 formats + install guide'),
        emphasis: true,
        icon: (
          <span className="w-8 h-8 rounded-[9px] bg-[#0071e3] text-white flex items-center justify-center">
            <Package className="w-4 h-4" />
          </span>
        ),
        onSelect: () => void handleExportZip(),
      },
      { id: 'premiere', label: 'Premiere Pro', detail: afterLog(L('.prfpset · preset Lumetri', '.prfpset · Lumetri preset')), icon: logo('premiere'), onSelect: single('premiere') },
      { id: 'ae', label: 'After Effects', detail: afterLog(L('.jsx · script de calque d’effets', '.jsx · adjustment layer script')), icon: logo('afterEffects'), onSelect: single('afterEffects') },
      { id: 'dctl', label: 'DaVinci Resolve', detail: afterLog(L('.dctl · onglet Couleur', '.dctl · Color page')), icon: logo('resolveDctl'), onSelect: single('resolveDctl') },
      { id: 'fusion', label: 'DaVinci Fusion', detail: afterLog(L('.setting · macro nodale', '.setting · node macro')), icon: logo('resolveFusion'), onSelect: single('resolveFusion') },
      { id: 'lut', label: L('LUT 3D universelle', 'Universal 3D LUT'), detail: isLog ? L('.cube · conversion LOG incluse', '.cube · LOG conversion included') : '.cube · Final Cut, CapCut, OBS…', icon: logo('lutCube'), onSelect: single('lutCube') },
    ];
  }, [gradedStack, showToast, handleExportZip]);

  const primaryBusy =
    (activeTab === 'assets' && isExportingAsset) ||
    (activeTab === 'grading' && isExportingZip);

  return (
    <div className="app-root min-h-screen flex flex-col bg-white text-[#1d1d1f] selection:bg-[#0071e3]/15 selection:text-[#1d1d1f]">
      {/* Hidden shared media picker for Color Grading */}
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,image/*"
        onChange={handleFileInputChange}
        className="hidden"
        aria-hidden="true"
      />

      {/* Sticky Apple Frosted 2-Tool Navbar */}
      <Navbar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onPrimaryAction={handleNavbarPrimaryAction}
        primaryActionBusy={primaryBusy}
        exportMenu={activeTab === 'grading' ? gradingExportMenu : null}
      />

      {/* Active Tool Workspace (inactive heavy canvases unmount cleanly) */}
      <main className="flex-1">
        {activeTab === 'home' && <HomeTab onOpenTool={handleSelectTab} />}

        {activeTab === 'assets' && (
          <MotionAssetsTab
            config={assetConfig}
            onChangeConfig={setAssetConfig}
            onNotify={showToast}
            exportAlphaRef={exportAlphaRef}
            onExportBusyChange={setIsExportingAsset}
          />
        )}

        {activeTab === 'subtitles' && (
          <SubtitlesTab onNotify={showToast} primaryActionRef={subtitlesActionRef} />
        )}

        {activeTab === 'tools' && (
          <ToolsTab
            toolId={route.sub}
            onOpenTool={(id) => navigate('tools', id)}
            onNotify={showToast}
          />
        )}

        {activeTab === 'grading' && (
          <LookStudioTab
            stack={gradedStack}
            activePresetId={activePresetId}
            customMedia={customMedia}
            logMode={logMode}
            inputProfile={inputProfile}
            onChangeInputProfile={setInputProfile}
            isPlaying={isPlaying}
            splitCompare={splitCompare}
            splitPosition={splitPosition}
            highlightedTarget={highlightedTarget}
            activeCodeTarget={activeCodeTarget}
            isExportingZip={isExportingZip}
            onToggleLogMode={() => setLogMode((m) => !m)}
            onResetToDefaultClip={handleResetToDefaultClip}
            onTriggerUpload={handleTriggerUpload}
            onDropFile={handleUploadFile}
            onPresetNameChange={handlePresetNameChange}
            onTogglePlay={() => setIsPlaying((p) => !p)}
            onToggleSplitCompare={() => setSplitCompare((s) => !s)}
            onSplitPositionChange={setSplitPosition}
            onCaptureSnapshot={handleCaptureSnapshot}
            onSelectPreset={handleSelectPreset}
            onApplyMatchedStack={handleApplyMatchedStack}
            onUpdateColor={handleUpdateColor}
            onUpdateOptics={handleUpdateOptics}
            onResetColor={handleResetColor}
            onResetOptics={handleResetOptics}
            onEngineReady={handleEngineReady}
            onSelectHeroSoftware={handleSelectHeroSoftware}
            onExportZip={handleExportZip}
            onSelectCodeTarget={setActiveCodeTarget}
            onNotify={showToast}
          />
        )}
      </main>

      {/* Subtle Apple Floating Confirmation Toast */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="apple-toast-in fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-full bg-[#1d1d1f]/92 backdrop-blur-xl text-white pl-5 pr-2 py-2 text-[13px] font-medium shadow-[0_14px_40px_-10px_rgba(0,0,0,0.45)] border border-white/10 max-w-[92vw]"
        >
          <span className={`truncate ${toast.action ? '' : 'pr-3'}`}>
            {toast.message}
          </span>
          {toast.action && (
            <button
              type="button"
              onClick={toast.action.onClick}
              title={L('Annuler (Ctrl/Cmd + Z)', 'Undo (Ctrl/Cmd + Z)')}
              className="shrink-0 rounded-full bg-white/12 hover:bg-white/20 px-3.5 py-1 text-[13px] font-semibold text-[#2997ff] transition-colors cursor-pointer"
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}

      {/* Serene Apple-Style Footer */}
      <footer className="border-t border-black/[0.06] bg-[#f5f5f7]">
        <div className="max-w-[1280px] mx-auto px-6 py-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-[12.5px] text-[#6e6e73]">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-[#1d1d1f]">
            <RushKitMark size={16} />
            <span className="font-semibold tracking-[-0.015em]">RushKit</span>
            <span className="text-[#86868b]">·</span>
            <span className="text-[#6e6e73]">{L('Suite Monteur 100 % Locale', '100% local editor toolkit')}</span>
            <span className="text-[#86868b]">·</span>
            <span className="text-[#6e6e73]">{L('Open Source MIT', 'MIT open source')}</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            {(
              [
                { id: 'home', label: L('Accueil', 'Home') },
                { id: 'assets', label: 'Assets' },
                { id: 'subtitles', label: L('Sous-titres', 'Subtitles') },
                { id: 'grading', label: 'Color Grading' },
                { id: 'tools', label: L('Outils', 'Tools') },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? 'text-[#1d1d1f] font-medium'
                    : 'hover:text-[#1d1d1f]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <CreatorCredit />
      </footer>
    </div>
  );
};

export default App;
