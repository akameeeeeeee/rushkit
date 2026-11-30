import { L } from '../lib/i18n';
import type { CameraProfileId } from '../engine/cameraProfiles';
import React, { useRef, useState } from 'react';
import type { NotifyFn } from '../lib/toast';
import { Clapperboard, Loader2, Upload } from 'lucide-react';
import type {
  ColorParams,
  EffectStack,
  ExportTarget,
  ForgePreset,
  OpticsParams,
} from '../types/forge';
import type {
  CustomMediaInfo,
  WebGLPreviewEngine,
} from '../engine/WebGLPreviewEngine';
import {
  applyCinemaReference,
  CINEMA_REFERENCES,
  matchFilmReferenceImage,
  type CinemaReference,
} from '../engine/filmMatch';
import { EXPORT_TARGET_ORDER } from '../lib/presets';
import { SoftwareLogo } from './SoftwareLogos';
import { StudioSection } from './StudioSection';
import { Tour } from './Tour';
import { ExportBentoSection } from './ExportBentoSection';
import { LiveCodeSection } from './LiveCodeSection';

interface LookStudioTabProps {
  stack: EffectStack;
  activePresetId: string | null;
  customMedia: CustomMediaInfo | null;
  logMode: boolean;
  inputProfile: CameraProfileId;
  onChangeInputProfile: (id: CameraProfileId) => void;
  isPlaying: boolean;
  splitCompare: boolean;
  splitPosition: number;
  highlightedTarget: ExportTarget | null;
  activeCodeTarget: ExportTarget;
  isExportingZip: boolean;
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
  onApplyMatchedStack: (nextStack: EffectStack, summary: string) => void;
  onUpdateColor: (patch: Partial<ColorParams>) => void;
  onUpdateOptics: (patch: Partial<OpticsParams>) => void;
  onResetColor: () => void;
  onResetOptics: () => void;
  onEngineReady: (engine: WebGLPreviewEngine | null) => void;
  onSelectHeroSoftware: (target: ExportTarget) => void;
  onExportZip: () => void;
  onSelectCodeTarget: (target: ExportTarget) => void;
  onNotify: NotifyFn;
}

export const LookStudioTab: React.FC<LookStudioTabProps> = ({
  stack,
  activePresetId,
  customMedia,
  logMode,
  inputProfile,
  onChangeInputProfile,
  isPlaying,
  splitCompare,
  splitPosition,
  highlightedTarget,
  activeCodeTarget,
  isExportingZip,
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
  onApplyMatchedStack,
  onUpdateColor,
  onUpdateOptics,
  onResetColor,
  onResetOptics,
  onEngineReady,
  onSelectHeroSoftware,
  onExportZip,
  onSelectCodeTarget,
  onNotify,
}) => {
  const filmInputRef = useRef<HTMLInputElement | null>(null);
  const [isMatching, setIsMatching] = useState(false);
  const [isFilmDragOver, setIsFilmDragOver] = useState(false);
  const [activeRefId, setActiveRefId] = useState<string | null>(null);
  const [extractedPalette, setExtractedPalette] = useState<string[] | null>(null);
  const [matchSummary, setMatchSummary] = useState<string | null>(null);

  const handleSelectCinemaRef = (ref: CinemaReference) => {
    const matched = applyCinemaReference(ref, stack);
    const cinemaStack: EffectStack = {
      ...matched,
      color: { ...matched.color, enabled: true },
      optics: { ...matched.optics, enabled: true },
      motion: { ...matched.motion, enabled: false },
    };
    setActiveRefId(ref.id);
    setExtractedPalette([...ref.palette]);
    setMatchSummary(`${ref.title} — ${ref.description}`);
    onApplyMatchedStack(cinemaStack, `Film Match « ${ref.title} » appliqué`);
  };

  const handleMatchFile = async (file: File) => {
    if (isMatching) return;
    setIsMatching(true);
    try {
      const analysis = await matchFilmReferenceImage(file, stack);
      const cinemaStack: EffectStack = {
        ...analysis.matchedStack,
        color: { ...analysis.matchedStack.color, enabled: true },
        optics: { ...analysis.matchedStack.optics, enabled: true },
        motion: { ...analysis.matchedStack.motion, enabled: false },
      };
      setActiveRefId(null);
      setExtractedPalette(analysis.dominantPalette);
      setMatchSummary(analysis.summary);
      onApplyMatchedStack(cinemaStack, analysis.summary);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : L('Impossible d’analyser cette image de référence.', 'Could not analyze this reference image.');
      onNotify(msg);
    } finally {
      setIsMatching(false);
    }
  };

  const handleFilmInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleMatchFile(file);
    }
    e.target.value = '';
  };

  const handleFilmDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsFilmDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      void handleMatchFile(file);
    } else if (file) {
      onNotify(L('Déposez une image (JPG, PNG ou WebP) pour Film Match.', 'Drop an image (JPG, PNG or WebP) for Film Match.'));
    }
  };

  return (
    <div className="apple-fade-up">
      <Tour
        id="grading"
        steps={[
          {
            target: 'grade-preview',
            title: L('Avant / Après', 'Before / After'),
            text: L(
              'L’image part neutre : aucun étalonnage appliqué. Faites glisser la ligne blanche pour comparer l’original et votre étalonnage.',
              'The image starts neutral: no grade applied. Drag the white line to compare the original with your grade.'
            ),
          },
          {
            target: 'grade-clip',
            title: L('Votre plan', 'Your shot'),
            text: L(
              'Importez votre vidéo, choisissez le profil LOG de votre caméra (S-Log3, V-Log…) et ouvrez les Scopes pour contrôler l’exposition.',
              'Import your video, pick your camera’s LOG profile (S-Log3, V-Log…) and open the Scopes to check exposure.'
            ),
          },
          {
            target: 'grade-presets',
            title: L('Un point de départ', 'A starting point'),
            text: L(
              'Cliquez sur un étalonnage cinéma pour l’appliquer, ou partez de zéro. Chaque choix peut être annulé.',
              'Click a cinema grade to apply it, or start from scratch. Every change can be undone.'
            ),
          },
          {
            target: 'grade-controls',
            title: L('Affinez', 'Fine-tune'),
            text: L(
              'Couleur : exposition, contraste, température… Rendu cinéma : halation, grain, vignettage. Double-cliquez sur une valeur pour la remettre à zéro.',
              'Color: exposure, contrast, temperature… Cinema look: halation, grain, vignette. Double-click a value to reset it.'
            ),
          },
          {
            target: 'nav-export',
            title: L('Exportez votre look', 'Export your look'),
            text: L(
              'Récupérez votre étalonnage pour Premiere Pro, After Effects, DaVinci Resolve, ou en LUT .cube pour tous les autres logiciels.',
              'Get your grade for Premiere Pro, After Effects, DaVinci Resolve, or as a .cube LUT for every other app.'
            ),
          },
        ]}
      />
      {/* Compact Apple Editorial Hero */}
      <section className="pt-14 pb-8 text-center max-w-[820px] mx-auto px-6">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#f5f5f7] border border-black/[0.05] px-3.5 py-1 text-[12px] font-medium text-[#6e6e73]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#0071e3]" />
          <span>{L('Color Grading · Profil LOG → Rec.709 · 5 formats natifs', 'Color Grading · LOG profile → Rec.709 · 5 native formats')}</span>
        </div>

        <h1 className="mt-4 text-[40px] sm:text-[52px] font-semibold tracking-[-0.04em] leading-[1.06] text-[#1d1d1f]">
          {L('Étalonnez en LOG. Exportez partout.', 'Grade in LOG. Export anywhere.')}
        </h1>

        <p className="mt-4 text-[16.5px] sm:text-[18px] text-[#6e6e73] leading-relaxed max-w-[660px] mx-auto">
          {L('Travaillez votre colorimétrie sur un plan cinéma LOG en temps réel, calquez la palette d’un film, puis exportez vers Premiere Pro, After Effects, DaVinci Resolve et LUT 3D.', 'Grade a cinema LOG shot in real time, match the palette of a film still, then export to Premiere Pro, After Effects, DaVinci Resolve and 3D LUT.')}
        </p>

        {/* Interactive 5 macOS Software Logos */}
        <div className="mt-6 flex items-center justify-center gap-3">
          {EXPORT_TARGET_ORDER.map((target) => (
            <button
              key={target}
              type="button"
              onClick={() => onSelectHeroSoftware(target)}
              className="rounded-[10px] shadow-[0_6px_16px_-6px_rgba(0,0,0,0.22)] transition-transform hover:-translate-y-0.5 cursor-pointer"
              title={L('Voir le format d’export natif', 'See the native export format')}
            >
              <SoftwareLogo target={target} size={34} />
            </button>
          ))}
        </div>
      </section>

      {/* Ultra-Minimal Apple "Film Match" Card right above the Studio */}
      <section className="max-w-[1280px] mx-auto px-6 mb-6">
        <input
          ref={filmInputRef}
          type="file"
          accept="image/*"
          onChange={handleFilmInputChange}
          className="hidden"
          aria-hidden="true"
        />

        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!isFilmDragOver) setIsFilmDragOver(true);
          }}
          onDragLeave={(e) => {
            if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
            setIsFilmDragOver(false);
          }}
          onDrop={handleFilmDrop}
          className={`bg-[#f5f5f7] rounded-[24px] p-5 border transition-all ${
            isFilmDragOver
              ? 'border-[#0071e3] ring-2 ring-[#0071e3]/20 bg-[#f0f7ff]'
              : 'border-black/[0.05]'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Title + Upload CTA */}
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-10 h-10 rounded-2xl bg-white border border-black/[0.06] flex items-center justify-center text-[#1d1d1f] shadow-xs shrink-0">
                <Clapperboard className="w-4.5 h-4.5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-[15.5px] font-semibold tracking-[-0.015em] text-[#1d1d1f]">
                    Film Match
                  </h2>
                  <span className="rounded-full bg-white border border-black/[0.05] px-2 py-0.5 text-[10.5px] font-medium text-[#6e6e73]">
                    {L('Transfert colorimétrique', 'Color transfer')}
                  </span>
                </div>
                <p className="mt-0.5 text-[12.5px] text-[#6e6e73]">
                  {L('Glissez une capture de film / Pinterest ou choisissez une référence cinéma pour calquer son étalonnage.', 'Drop a film still or Pinterest capture, or pick a cinema reference to match its grade.')}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => filmInputRef.current?.click()}
              disabled={isMatching}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#1d1d1f] hover:bg-black active:scale-[0.98] disabled:opacity-60 text-white px-4 py-2 text-[12.5px] font-medium shrink-0 transition-all cursor-pointer"
            >
              {isMatching ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>{L('Analyser une image de film', 'Analyze a film still')}</span>
            </button>
          </div>

          {/* 4 Cinema Reference Palette Chips */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {CINEMA_REFERENCES.map((ref) => {
              const active = activeRefId === ref.id;
              return (
                <button
                  key={ref.id}
                  type="button"
                  onClick={() => handleSelectCinemaRef(ref)}
                  className={`rounded-2xl p-3 text-left border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#1d1d1f] text-white border-[#1d1d1f] shadow-[0_8px_24px_-10px_rgba(0,0,0,0.4)]'
                      : 'bg-white hover:bg-[#fafafa] text-[#1d1d1f] border-black/[0.06]'
                  }`}
                >
                  {/* 4-swatch film palette gradient bar */}
                  <div className="flex h-2.5 w-full rounded-full overflow-hidden border border-black/[0.06]">
                    {ref.palette.map((hex, idx) => (
                      <span
                        key={idx}
                        className="flex-1"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <div className="mt-2.5 text-[13px] font-semibold tracking-[-0.01em] truncate">
                    {ref.title}
                  </div>
                  <div
                    className={`mt-0.5 text-[11px] truncate ${
                      active ? 'text-white/65' : 'text-[#6e6e73]'
                    }`}
                  >
                    {ref.film}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Extracted Film Palette Swatches Readout */}
          {extractedPalette && extractedPalette.length > 0 && (
            <div className="mt-4 pt-3.5 border-t border-black/[0.06] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#6e6e73]">
                  {L('Palette extraite', 'Extracted palette')}
                </span>
                <div className="flex items-center gap-1.5">
                  {extractedPalette.map((hex, idx) => (
                    <span
                      key={`${hex}-${idx}`}
                      title={hex}
                      className="inline-flex items-center gap-1 rounded-full bg-white border border-black/[0.08] pl-1 pr-2 py-0.5 text-[10.5px] font-mono text-[#6e6e73]"
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/10"
                        style={{ backgroundColor: hex }}
                      />
                      <span>{hex.toUpperCase()}</span>
                    </span>
                  ))}
                </div>
              </div>

              {matchSummary && (
                <p className="text-[12px] font-medium text-[#0071e3] truncate max-w-full">
                  {matchSummary}
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Cinema LOG WebGL2 Color Grading & Film Rendering Studio */}
      <StudioSection
        stack={stack}
        activePresetId={activePresetId}
        customMedia={customMedia}
        logMode={logMode}
        inputProfile={inputProfile}
        onChangeInputProfile={onChangeInputProfile}
        isPlaying={isPlaying}
        splitCompare={splitCompare}
        splitPosition={splitPosition}
        onToggleLogMode={onToggleLogMode}
        onResetToDefaultClip={onResetToDefaultClip}
        onTriggerUpload={onTriggerUpload}
        onDropFile={onDropFile}
        onPresetNameChange={onPresetNameChange}
        onTogglePlay={onTogglePlay}
        onToggleSplitCompare={onToggleSplitCompare}
        onSplitPositionChange={onSplitPositionChange}
        onCaptureSnapshot={onCaptureSnapshot}
        onSelectPreset={onSelectPreset}
        onUpdateColor={onUpdateColor}
        onUpdateOptics={onUpdateOptics}
        onResetColor={onResetColor}
        onResetOptics={onResetOptics}
        onEngineReady={onEngineReady}
      />

      {/* Verified 5-NLE Export Bento */}
      <ExportBentoSection
        stack={stack}
        highlightedTarget={highlightedTarget}
        onExportZip={onExportZip}
        isExportingZip={isExportingZip}
        onNotify={onNotify}
      />

      {/* Verified Live Native Code Window */}
      <LiveCodeSection
        stack={stack}
        activeTarget={activeCodeTarget}
        onSelectTarget={onSelectCodeTarget}
        onNotify={onNotify}
      />
    </div>
  );
};
