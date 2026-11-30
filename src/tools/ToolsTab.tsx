import { L } from '../lib/i18n';
import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { ToolIcon, type ToolIconId } from './ToolIcons';
import { FrameGrabTool } from './FrameGrabTool';
import type { NotifyFn } from '../lib/toast';
import { PageHero } from '../components/ui';
import { SafeZonesTool } from './SafeZonesTool';
import { LutCreatorTool } from './LutCreatorTool';
import { ConverterTool } from './ConverterTool';
import { LoudnessTool } from './LoudnessTool';
import { CalculatorsTool } from './CalculatorsTool';

export interface ToolProps {
  onNotify: NotifyFn;
}

export const TOOLS: Array<{
  id: ToolIconId;
  name: string;
  tagline: string;
  component: React.FC<ToolProps>;
}> = [
  {
    id: 'zones-securite',
    name: L('Zones de sécurité', 'Safe zones'),
    tagline: L('TikTok, Reels, Shorts : voyez où l’interface masque votre vidéo.', 'TikTok, Reels, Shorts: see where the app UI covers your video.'),
    component: SafeZonesTool,
  },
  {
    id: 'createur-lut',
    name: L('Créateur de LUT', 'LUT creator'),
    tagline: L('Une image source, une image de référence : obtenez la LUT .cube.', 'One source image, one reference image: get the .cube LUT.'),
    component: LutCreatorTool,
  },
  {
    id: 'convertisseur',
    name: L('Convertir & compresser', 'Convert & compress'),
    tagline: L('MP4 ou WebM, taille cible, résolution : sans rien envoyer.', 'MP4 or WebM, target size, resolution: nothing uploaded.'),
    component: ConverterTool,
  },
  {
    id: 'volume',
    name: L('Volume LUFS', 'LUFS loudness'),
    tagline: L('Vérifiez le niveau sonore avant YouTube, Spotify ou la TV.', 'Check loudness before YouTube, Spotify or TV.'),
    component: LoudnessTool,
  },
  {
    id: 'calculateurs',
    name: L('Calculateurs', 'Calculators'),
    tagline: L('Poids et débit, timecode, ralenti, format d’image.', 'File size and bitrate, timecode, slow motion, aspect ratio.'),
    component: CalculatorsTool,
  },
  {
    id: 'extracteur',
    name: L('Extracteur d’images', 'Frame grabber'),
    tagline: L('Captures image par image, planche contact, série en .zip.', 'Frame-accurate grabs, contact sheet, .zip series.'),
    component: FrameGrabTool,
  },
];

interface ToolsTabProps {
  toolId: string | null;
  onOpenTool: (id: string | null) => void;
  onNotify: NotifyFn;
}

export const ToolsTab: React.FC<ToolsTabProps> = ({ toolId, onOpenTool, onNotify }) => {
  const tool = TOOLS.find((t) => t.id === toolId) ?? null;

  if (tool) {
    const Tool = tool.component;
    return (
      <div key={tool.id} className="pb-24 apple-fade-up">
        <section className="max-w-[1280px] mx-auto px-6 pt-10">
          <button
            type="button"
            onClick={() => onOpenTool(null)}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0071e3] hover:underline underline-offset-4 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {L('Tous les outils', 'All tools')}
          </button>
          <div className="mt-5 flex items-center gap-4">
            <span className="rounded-[14px] shadow-[0_12px_26px_-12px_rgba(0,0,0,0.45)]">
              <ToolIcon id={tool.id} size={56} />
            </span>
            <div>
              <h1 className="text-[32px] sm:text-[40px] font-semibold tracking-[-0.035em] leading-[1.08] text-[#1d1d1f]">
                {tool.name}
              </h1>
              <p className="mt-1 text-[15px] text-[#6e6e73]">{tool.tagline}</p>
            </div>
          </div>
        </section>
        <section className="max-w-[1280px] mx-auto px-6 mt-8">
          <Tool onNotify={onNotify} />
        </section>
      </div>
    );
  }

  return (
    <div className="pb-24 apple-fade-up">
      <PageHero
        pill={L(`${TOOLS.length} outils · 100 % local · Gratuit`, `${TOOLS.length} tools · 100% local · Free`)}
        title={L('Les petits outils qui font gagner du temps.', 'The small tools that save you time.')}
        subtitle={L('Tout ce dont un monteur a besoin entre deux exports, directement dans le navigateur. Vos fichiers ne quittent jamais votre ordinateur.', 'Everything an editor needs between two exports, right in the browser. Your files never leave your computer.')}
      />
      <section className="max-w-[1280px] mx-auto px-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {TOOLS.map((t) => {
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onOpenTool(t.id)}
              className="group text-left rounded-[28px] bg-[#f5f5f7] border border-black/[0.04] p-7 flex flex-col min-h-[220px] transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:shadow-[0_26px_50px_-28px_rgba(0,0,0,0.3)] cursor-pointer"
            >
              <span className="w-fit rounded-[16px] shadow-[0_14px_28px_-14px_rgba(0,0,0,0.5)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-0.5 group-hover:scale-[1.04]">
                <ToolIcon id={t.id} size={64} />
              </span>
              <h2 className="mt-5 text-[20px] font-semibold tracking-[-0.025em] text-[#1d1d1f]">
                {t.name}
              </h2>
              <p className="mt-1.5 text-[14.5px] text-[#6e6e73] leading-relaxed">{t.tagline}</p>
              <span className="mt-auto pt-5 inline-flex items-center gap-1 text-[14px] font-medium text-[#0071e3]">
                {L('Ouvrir', 'Open')}
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>
          );
        })}
      </section>
    </div>
  );
};
