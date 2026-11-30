import { L } from '../lib/i18n';
import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronRight,
  Copy,
  Download,
  Loader2,
} from 'lucide-react';
import type { EffectStack, ExportTarget } from '../types/forge';
import { EXPORT_TARGET_ORDER } from '../lib/presets';
import {
  compileTarget,
  downloadCompiledOutput,
  sanitizeFilename,
} from '../compilers';
import { SoftwareLogo } from './SoftwareLogos';
import { LutCompatRow } from './CompatLogos';

interface ExportBentoSectionProps {
  stack: EffectStack;
  highlightedTarget: ExportTarget | null;
  onExportZip: () => void;
  isExportingZip: boolean;
  onNotify: (msg: string) => void;
}

interface FrenchTargetCopy {
  title: string;
  extension: string;
  description: string;
  badges?: string[];
}

const TARGET_FR_COPY: Record<ExportTarget, FrenchTargetCopy> = {
  premiere: {
    title: 'Adobe Premiere Pro',
    extension: '.prfpset',
    description:
      L('Preset XML natif mappant Lumetri Color, optique et keyframes de transformation, prêt à importer dans vos Effets.', 'Native XML preset mapping Lumetri Color, optics and transform keyframes, ready to import into your Effects.'),
  },
  afterEffects: {
    title: 'Adobe After Effects',
    extension: '.jsx',
    description:
      L('Script ExtendScript créant automatiquement un calque d’effets complet avec expressions dynamiques.', 'ExtendScript that builds a full adjustment layer with live expressions.'),
  },
  resolveDctl: {
    title: 'DaVinci Resolve Color',
    extension: '.dctl',
    description:
      L('Shader GPU DaVinci Color Transform Language compilé avec curseurs interactifs dans l’onglet Couleur.', 'GPU DaVinci Color Transform Language shader with interactive sliders on the Color page.'),
  },
  resolveFusion: {
    title: 'DaVinci Fusion',
    extension: '.setting',
    description:
      L('Macro nodale Lua (ColorCorrector, SoftGlow, FilmGrain, CameraShake) prête à glisser sur votre timeline.', 'Lua node macro (ColorCorrector, SoftGlow, FilmGrain, CameraShake) ready to drop on your timeline.'),
  },
  lutCube: {
    title: L('LUT 3D Universelle', 'Universal 3D LUT'),
    extension: '.cube',
    description:
      L('Table chromatique 33×33×33 au format standard : un seul fichier lu par presque tous les logiciels de montage, de streaming et les moniteurs.', 'Standard 33×33×33 color table: one file read by almost every editing and streaming app, and by monitors.'),
    badges: ['Final Cut Pro', 'CapCut', 'OBS Studio', 'DaVinci', L('Caméras', 'Cameras')],
  },
};

export const ExportBentoSection: React.FC<ExportBentoSectionProps> = ({
  stack,
  highlightedTarget,
  onExportZip,
  isExportingZip,
  onNotify,
}) => {
  const [copiedTarget, setCopiedTarget] = useState<ExportTarget | null>(null);
  const [openGuide, setOpenGuide] = useState<ExportTarget | null>(null);

  const slug = useMemo(() => sanitizeFilename(stack.name), [stack.name]);

  // Compile preview metadata (fast 17³ LUT for display, full 33³ on download/copy)
  const compiledMap = useMemo(() => {
    return {
      premiere: compileTarget('premiere', stack, { previewMode: true }),
      afterEffects: compileTarget('afterEffects', stack, { previewMode: true }),
      resolveDctl: compileTarget('resolveDctl', stack, { previewMode: true }),
      resolveFusion: compileTarget('resolveFusion', stack, { previewMode: true }),
      lutCube: compileTarget('lutCube', stack, { previewMode: true }),
    };
  }, [stack]);

  const handleDownloadSingle = (target: ExportTarget) => {
    const full = compileTarget(target, stack, { previewMode: false });
    downloadCompiledOutput(full);
    onNotify(L(`Fichier téléchargé : ${full.filename}`, `File downloaded: ${full.filename}`));
  };

  const handleCopySingle = async (target: ExportTarget) => {
    const full = compileTarget(target, stack, { previewMode: false });
    try {
      await navigator.clipboard.writeText(full.content);
      setCopiedTarget(target);
      onNotify(L(`Code copié (${full.filename})`, `Code copied (${full.filename})`));
      window.setTimeout(() => {
        setCopiedTarget((curr) => (curr === target ? null : curr));
      }, 1800);
    } catch {
      onNotify(L('Impossible de copier dans le presse-papiers.', 'Could not copy to the clipboard.'));
    }
  };

  return (
    <section
      id="formats"
      className="py-24 bg-[#f5f5f7] border-y border-black/[0.06] scroll-mt-12"
    >
      <div className="max-w-[1280px] mx-auto px-6">
        {/* Section Heading */}
        <div className="text-center max-w-[680px] mx-auto">
          <h2 className="text-[36px] sm:text-[48px] font-semibold tracking-[-0.035em] leading-[1.06] text-[#1d1d1f]">
            {L('Un preset. Cinq formats natifs.', 'One preset. Five native formats.')}
          </h2>
          <p className="mt-4 text-[17px] sm:text-[19px] text-[#6e6e73] leading-relaxed">
            {L('Chaque fichier est compilé en temps réel depuis vos réglages — prêt à être glissé dans votre logiciel.', 'Each file is compiled live from your settings, ready to drop into your software.')}
          </p>
        </div>

        {/* Hero Dark Apple Pro Card — Complete ZIP Pack */}
        <div className="mt-12 mb-6 rounded-[28px] bg-[#1d1d1f] text-white p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-8 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.35)]">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              {EXPORT_TARGET_ORDER.map((target) => (
                <div
                  key={target}
                  className="rounded-[10px] shadow-[0_4px_14px_rgba(0,0,0,0.45)]"
                >
                  <SoftwareLogo target={target} size={36} />
                </div>
              ))}
            </div>

            <div>
              <h3 className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-white">
                {L('Pack Complet Multi-Logiciels', 'Full multi-app pack')}
              </h3>
              <p className="mt-1.5 text-[14.5px] text-white/65 leading-relaxed max-w-[600px]">
                <span className="font-mono text-white/85">
                  {slug}-rushkit-pack.zip
                </span>{' '}
                · Premiere Pro, After Effects, DaVinci Resolve, Fusion, LUT 3D
                {L('(33³) + Guide d’installation inclus.', '(33³) + install guide included.')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onExportZip}
            disabled={isExportingZip}
            className="inline-flex items-center gap-2 rounded-full bg-[#0071e3] hover:bg-[#0077ed] active:scale-[0.98] disabled:opacity-60 text-white px-6 py-3 text-[14.5px] font-medium shrink-0 shadow-[0_8px_24px_-6px_rgba(0,113,227,0.65)] transition-all cursor-pointer"
          >
            {isExportingZip ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>{L('Télécharger le Pack (.zip)', 'Download the pack (.zip)')}</span>
          </button>
        </div>

        {/* 5 Clean White Apple Bento Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-start">
          {EXPORT_TARGET_ORDER.map((target) => {
            const copy = TARGET_FR_COPY[target];
            const out = compiledMap[target];
            const isHighlighted = highlightedTarget === target;
            const isCopied = copiedTarget === target;
            const guideExpanded = openGuide === target;
            const isWideCard = target === 'lutCube';

            return (
              <article
                key={target}
                className={`bg-white rounded-[24px] p-6 border transition-all flex flex-col justify-between ${
                  isWideCard ? 'md:col-span-2 lg:col-span-2' : ''
                } ${
                  isHighlighted
                    ? 'border-[#0071e3] ring-2 ring-[#0071e3]/20 shadow-[0_12px_36px_-8px_rgba(0,113,227,0.18)]'
                    : 'border-black/[0.06] shadow-[0_2px_16px_rgba(0,0,0,0.03)] hover:shadow-[0_12px_32px_rgba(0,0,0,0.07)]'
                }`}
              >
                <div>
                  {/* Top: Authentic Software Logo + Extension Pill */}
                  <div className="flex items-start justify-between gap-4">
                    <div className="rounded-[13px] shadow-[0_6px_18px_-6px_rgba(0,0,0,0.22)]">
                      <SoftwareLogo target={target} size={44} />
                    </div>
                    <span className="rounded-full bg-[#f5f5f7] border border-black/[0.05] px-2.5 py-1 font-mono text-[11.5px] font-medium text-[#1d1d1f]/75">
                      {copy.extension}
                    </span>
                  </div>

                  {/* Title & 1-sentence description */}
                  <h3 className="mt-5 text-[19px] font-semibold tracking-[-0.02em] text-[#1d1d1f]">
                    {copy.title}
                  </h3>
                  <p className="mt-1.5 text-[14px] text-[#6e6e73] leading-relaxed">
                    {copy.description}
                  </p>

                  {/* Compatibility pills for Universal 3D LUT */}
                  {copy.badges && (
                    <div className="mt-4">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#86868b] mb-2">
                        {L('Fonctionne aussi avec', 'Also works with')}
                      </div>
                      <LutCompatRow size={34} />
                    </div>
                  )}

                  {/* Filename readout */}
                  <div className="mt-4 rounded-xl bg-[#f5f5f7] px-3 py-1.5 font-mono text-[12px] text-[#86868b] truncate">
                    {out.filename}
                  </div>
                </div>

                {/* Bottom Actions */}
                <div className="mt-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadSingle(target)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0071e3] hover:bg-[#0077ed] active:scale-[0.98] text-white px-4 py-1.5 text-[13px] font-medium transition-all cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{L('Télécharger', 'Download')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopySingle(target)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] px-3.5 py-1.5 text-[13px] font-medium transition-colors cursor-pointer"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#34c759]" />
                          <span>{L('Copié', 'Copied')}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>{L('Copier', 'Copy')}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setOpenGuide((curr) => (curr === target ? null : target))
                      }
                      className="ml-auto inline-flex items-center gap-0.5 text-[13px] font-medium text-[#0071e3] hover:underline underline-offset-4 cursor-pointer"
                    >
                      <span>Guide</span>
                      <ChevronRight
                        className={`w-3.5 h-3.5 transition-transform ${
                          guideExpanded ? 'rotate-90' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {/* Expandable crisp install steps */}
                  {guideExpanded && (
                    <ol className="mt-4 pt-4 border-t border-black/[0.06] space-y-2 text-[12.5px] text-[#6e6e73] leading-relaxed">
                      {out.installSteps.map((step, index) => (
                        <li key={index} className="flex items-start gap-2.5">
                          <span className="w-5 h-5 rounded-full bg-[#f5f5f7] text-[#1d1d1f] font-semibold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                            {index + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
