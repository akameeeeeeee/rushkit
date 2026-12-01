import { L, Lf } from '../lib/i18n';
import React from 'react';
import {
  ArrowRight,
  Code2,
  Cpu,
  Gauge,
  ShieldCheck,
} from 'lucide-react';
import { ASSET_CATALOG } from '../assets/assetDefaults';
import { EXPORT_TARGET_ORDER } from '../lib/presets';
import { AssetIcon } from './AssetIcons';
import { SoftwareLogo } from './SoftwareLogos';
import type { RushKitTab } from './Navbar';
import { ToolIcon, type ToolIconId } from '../tools/ToolIcons';

const TOOL_ICON_ORDER: ToolIconId[] = [
  'safe-zones',
  'lut-creator',
  'converter',
  'loudness',
  'calculators',
  'frame-grabber',
];

interface HomeTabProps {
  onOpenTool: (tab: Exclude<RushKitTab, 'home'>) => void;
}

const STEPS = [
  {
    n: '1',
    title: L('Déposez', 'Drop'),
    text: Lf('Votre vidéo à sous-titrer ou à étalonner, ou un overlay parmi {0} modèles animés.', 'The video to subtitle or grade, or one of {0} animated overlays.', ASSET_CATALOG.length),
  },
  {
    n: '2',
    title: L('Ajustez', 'Adjust'),
    text: L('Texte, style, profil caméra, exposition… L’aperçu se met à jour en direct, avec les scopes.', 'Text, style, camera profile, exposure… The preview updates live, with scopes.'),
  },
  {
    n: '3',
    title: L('Exportez', 'Export'),
    text: L('.srt, séquence PNG transparente, LUT ou preset natif, au format et à la cadence de votre timeline.', '.srt, transparent PNG sequence, LUT or native preset, at your timeline’s size and frame rate.'),
  },
];

const FEATURES = [
  {
    icon: ShieldCheck,
    title: L('100 % local', '100% local'),
    text: L('Vos vidéos ne quittent jamais votre ordinateur. Aucun compte, aucun envoi.', 'Your videos never leave your computer. No account, no upload.'),
  },
  {
    icon: Cpu,
    title: L('Fichiers natifs', 'Native files'),
    text: L('.prfpset, .jsx, .dctl, .setting et .cube générés à partir de vos réglages.', '.prfpset, .jsx, .dctl, .setting and .cube generated from your settings.'),
  },
  {
    icon: Gauge,
    title: L('Temps réel', 'Real time'),
    text: L('Rendu WebGL2 et Canvas à 60 FPS, directement dans le navigateur.', 'WebGL2 and Canvas rendering at 60 fps, right in the browser.'),
  },
  {
    icon: Code2,
    title: L('Open source', 'Open source'),
    text: L('Code publié sous licence MIT. Gratuit, sans abonnement ni filigrane.', 'MIT-licensed code. Free, no subscription, no watermark.'),
  },
];

const COMPATIBLE = [
  'Premiere Pro',
  'After Effects',
  'DaVinci Resolve',
  'Fusion',
  'Final Cut Pro',
  'CapCut',
];

export const HomeTab: React.FC<HomeTabProps> = ({ onOpenTool }) => {
  return (
    <div className="pb-24 apple-fade-up">
      {/* Hero */}
      <section className="pt-20 pb-12 text-center max-w-[860px] mx-auto px-6">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#f5f5f7] border border-black/[0.05] px-3.5 py-1 text-[12px] font-medium text-[#6e6e73]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#0071e3]" />
          <span>{L('Open source · 100 % navigateur · Zéro abonnement', 'Open source · 100% in the browser · No subscription')}</span>
        </div>

        <h1 className="mt-5 text-[38px] sm:text-[64px] font-semibold tracking-[-0.045em] leading-[1.03] text-[#1d1d1f]">
          {L('La boîte à outils du monteur. Dans votre navigateur.', 'The video editor’s toolkit. In your browser.')}
        </h1>

        <p className="mt-5 text-[17px] sm:text-[20px] text-[#6e6e73] leading-relaxed max-w-[680px] mx-auto">
          {L('Sous-titres animés transcrits sur votre machine, overlays prêts à incruster, étalonnage depuis votre profil LOG et outils de monteur. Sans installation, sans compte, sans rien envoyer sur un serveur.', 'Animated subtitles transcribed on your machine, ready-to-key overlays, grading from your LOG profile and editor tools. No install, no account, nothing sent to a server.')}
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onOpenTool('subtitles')}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white px-6 h-11 text-[15px] font-medium transition-colors cursor-pointer"
          >
            {L('Sous-titrer une vidéo', 'Subtitle a video')}
          </button>
          <button
            type="button"
            onClick={() => onOpenTool('assets')}
            className="group inline-flex items-center gap-1 rounded-full px-5 h-11 text-[15px] font-medium text-[#0071e3] hover:bg-[#0071e3]/[0.07] transition-colors cursor-pointer"
          >
            {L('Créer un overlay', 'Create an overlay')}
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>

        <div
          className="mt-10 flex items-center justify-center gap-3"
          aria-label={L('Compatible avec les logiciels de montage professionnels', 'Works with professional editing software')}
        >
          {EXPORT_TARGET_ORDER.map((target) => (
            <div
              key={target}
              className="rounded-[10px] shadow-[0_6px_16px_-6px_rgba(0,0,0,0.22)]"
            >
              <SoftwareLogo target={target} size={34} />
            </div>
          ))}
        </div>
      </section>

      {/* The two tools */}
      <section className="max-w-[1280px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Sous-titres */}
        <button
          type="button"
          onClick={() => onOpenTool('subtitles')}
          className="group text-left rounded-[32px] bg-[#f5f5f7] border border-black/[0.04] p-8 sm:p-10 flex flex-col transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:shadow-[0_30px_60px_-30px_rgba(0,0,0,0.25)] cursor-pointer"
        >
          <span className="text-[13px] font-semibold text-[#0071e3]">{L('Sous-titres', 'Subtitles')}</span>
          <h2 className="mt-2 text-[30px] sm:text-[36px] font-semibold tracking-[-0.035em] leading-[1.08] text-[#1d1d1f]">
            {L('Vos sous-titres. Mot par mot.', 'Your subtitles. Word by word.')}
          </h2>
          <p className="mt-3 text-[15.5px] text-[#6e6e73] leading-relaxed max-w-[460px]">
            {L('Whisper transcrit votre vidéo sur votre machine. Styles animés façon Shorts ou règles Netflix, puis .srt pour votre logiciel ou séquence PNG transparente, en 16:9 ou 9:16.', 'Whisper transcribes your video on your machine. Shorts-style animation or Netflix rules, then .srt for your editor or a transparent PNG sequence, in 16:9 or 9:16.')}
          </p>
          <div className="relative mt-8 rounded-2xl overflow-hidden aspect-[16/7] bg-[radial-gradient(90%_120%_at_80%_100%,#d9894f_0%,rgba(217,137,79,0)_55%),linear-gradient(160deg,#1b2433_0%,#2c2a3d_55%,#4a3340_100%)]">
            <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-md px-2.5 py-1 text-[11px] font-medium text-white/90">
              <span className="w-1.5 h-1.5 rounded-full bg-[#ff453a]" />
              {L('Transcrit sur votre Mac ou PC', 'Transcribed on your Mac or PC')}
            </span>
            <div className="absolute inset-x-0 bottom-[16%] flex justify-center px-6">
              <p className="text-center text-[19px] sm:text-[23px] font-semibold tracking-[-0.015em] text-white [text-shadow:0_2px_14px_rgba(0,0,0,0.45)]">
                {L('Chaque mot arrive', 'Every word lands')}{' '}
                {/* Highlight kept as one box: a blurred box split across two lines covers the words before it */}
                <span className="inline-block max-w-full">
                  <span className="inline-block rounded-[10px] bg-white/22 backdrop-blur-md px-2 py-0.5 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.25)]">
                    {L('au bon moment', 'right on time')}
                  </span>
                  <span className="text-white/45">.</span>
                </span>
              </p>
            </div>
          </div>
          <div className="mt-auto pt-8 flex flex-wrap items-center gap-2 text-[12px] text-[#6e6e73]">
            {['.srt', '.vtt', L('Séquence PNG', 'PNG sequence'), '9:16', L('MP4 sous-titré', 'Subtitled MP4')].map((f) => (
              <span key={f} className="rounded-full bg-white border border-black/[0.06] px-2.5 py-1">
                {f}
              </span>
            ))}
            <span className="ml-auto inline-flex items-center gap-1 text-[14px] font-medium text-[#0071e3]">
              {L('Ouvrir', 'Open')}
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
        </button>

        {/* Color Grading */}
        <button
          type="button"
          onClick={() => onOpenTool('grading')}
          className="group text-left rounded-[32px] bg-[#1d1d1f] p-8 sm:p-10 flex flex-col transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:shadow-[0_30px_60px_-30px_rgba(0,0,0,0.45)] cursor-pointer"
        >
          <span className="text-[13px] font-semibold text-[#2997ff]">
            Color Grading
          </span>
          <h2 className="mt-2 text-[30px] sm:text-[36px] font-semibold tracking-[-0.035em] leading-[1.08] text-white">
            {L('Étalonnez en LOG. Exportez partout.', 'Grade in LOG. Export anywhere.')}
          </h2>
          <p className="mt-3 text-[15.5px] text-white/60 leading-relaxed max-w-[460px]">
            {L('S-Log3, V-Log, C-Log3, Apple Log… converti en Rec.709, contrôlé aux scopes, puis exporté en LUT ou preset natif.', 'S-Log3, V-Log, C-Log3, Apple Log… converted to Rec.709, checked on scopes, then exported as a LUT or native preset.')}
          </p>

          {/* Live LOG / Graded teaser */}
          <div className="relative mt-8 aspect-video w-full rounded-2xl overflow-hidden bg-black border border-white/10">
            <video
              src="/cinema-log.mp4"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover [filter:saturate(1.12)_contrast(1.08)_sepia(0.12)]"
            />
            {/* Left half: flat LOG look */}
            <div className="absolute inset-y-0 left-0 w-1/2 [backdrop-filter:saturate(0.35)_contrast(0.7)_brightness(1.1)] border-r border-white/90" />
            <span className="absolute bottom-3 left-3 rounded-full bg-black/55 backdrop-blur-md px-2.5 py-0.5 text-[11px] font-semibold text-white/95">
              LOG
            </span>
            <span className="absolute bottom-3 right-3 rounded-full bg-black/55 backdrop-blur-md px-2.5 py-0.5 text-[11px] font-semibold text-white/95">
              {L('Étalonné', 'Graded')}
            </span>
          </div>

          <div className="mt-auto pt-8 flex flex-wrap items-center gap-2 text-[12px] text-white/60">
            {['.prfpset', '.jsx', '.dctl', '.setting', '.cube'].map((f) => (
              <span
                key={f}
                className="rounded-full bg-white/[0.08] border border-white/10 px-2.5 py-1"
              >
                {f}
              </span>
            ))}
            <span className="ml-auto inline-flex items-center gap-1 text-[14px] font-medium text-[#2997ff]">
              {L('Ouvrir', 'Open')}
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
        </button>
      </section>

      {/* Assets + Outils */}
      <section className="max-w-[1280px] mx-auto px-6 mt-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Assets */}
        <button
          type="button"
          onClick={() => onOpenTool('assets')}
          className="group text-left rounded-[32px] bg-[#f5f5f7] border border-black/[0.04] p-8 sm:p-10 flex flex-col transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:shadow-[0_30px_60px_-30px_rgba(0,0,0,0.25)] cursor-pointer"
        >
          <span className="text-[13px] font-semibold text-[#0071e3]">Assets</span>
          <h2 className="mt-2 text-[30px] sm:text-[36px] font-semibold tracking-[-0.035em] leading-[1.08] text-[#1d1d1f]">
            {L('Vos overlays. Prêts en 10 secondes.', 'Your overlays. Ready in 10 seconds.')}
          </h2>
          <p className="mt-3 text-[15.5px] text-[#6e6e73] leading-relaxed max-w-[460px]">
            {L('iMessage, Twitch, Post X, article surligné, frise chronologique… Modifiez le texte, choisissez 16:9 ou vertical et la cadence de votre timeline.', 'iMessage, Twitch, X post, highlighted article, timeline… Edit the text, pick 16:9 or vertical and your timeline’s frame rate.')}
          </p>

          <div className="mt-8 grid grid-cols-4 sm:grid-cols-6 gap-3 max-w-[420px]">
            {ASSET_CATALOG.map((item, i) => (
              <div
                key={item.id}
                className="aspect-square rounded-2xl bg-white border border-black/[0.05] shadow-[0_4px_14px_-8px_rgba(0,0,0,0.18)] flex items-center justify-center transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-0.5"
                style={{ transitionDelay: `${i * 18}ms` }}
              >
                <AssetIcon id={item.id} size={28} />
              </div>
            ))}
          </div>

          <div className="mt-auto pt-8 flex flex-wrap items-center gap-2 text-[12px] text-[#6e6e73]">
            {[L('Séquence PNG', 'PNG sequence'), '9:16', L('Fond vert', 'Green screen'), '.jsx', '.setting'].map(
              (f) => (
                <span
                  key={f}
                  className="rounded-full bg-white border border-black/[0.06] px-2.5 py-1"
                >
                  {f}
                </span>
              )
            )}
            <span className="ml-auto inline-flex items-center gap-1 text-[14px] font-medium text-[#0071e3]">
              {L('Ouvrir', 'Open')}
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenTool('tools')}
          className="group text-left rounded-[32px] bg-[#f5f5f7] border border-black/[0.04] p-8 sm:p-10 flex flex-col transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:shadow-[0_30px_60px_-30px_rgba(0,0,0,0.25)] cursor-pointer"
        >
          <span className="text-[13px] font-semibold text-[#0071e3]">{L('Outils', 'Tools')}</span>
          <h2 className="mt-2 text-[30px] sm:text-[36px] font-semibold tracking-[-0.035em] leading-[1.08] text-[#1d1d1f]">
            {L('Les petits outils qui font gagner du temps.', 'The small tools that save you time.')}
          </h2>
          <p className="mt-3 text-[15.5px] text-[#6e6e73] leading-relaxed max-w-[460px]">
            {L('Zones de sécurité TikTok et Reels, créateur de LUT, compresseur vidéo, volume LUFS, extracteur d’images et calculateurs de monteur.', 'TikTok and Reels safe zones, LUT creator, video compressor, LUFS loudness, frame grabber and editor calculators.')}
          </p>
          <div className="mt-8 grid grid-cols-6 gap-3 max-w-[440px]">
            {TOOL_ICON_ORDER.map((id, i) => (
              <span
                key={id}
                className="rounded-[14px] shadow-[0_10px_22px_-12px_rgba(0,0,0,0.45)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-0.5"
                style={{ transitionDelay: `${i * 25}ms` }}
              >
                <ToolIcon id={id} size={56} className="w-full h-auto" />
              </span>
            ))}
          </div>
          <span className="mt-auto pt-8 inline-flex items-center gap-1 text-[14px] font-medium text-[#0071e3]">
            {L('Ouvrir', 'Open')}
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </button>
      </section>

      {/* How it works */}
      <section className="max-w-[1280px] mx-auto px-6 mt-24">
        <h2 className="text-center text-[34px] sm:text-[44px] font-semibold tracking-[-0.035em] leading-[1.08] text-[#1d1d1f]">
          {L('Trois étapes. Aucune installation.', 'Three steps. Nothing to install.')}
        </h2>
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-5">
          {STEPS.map((step) => (
            <div
              key={step.n}
              className="rounded-[28px] border border-black/[0.08] p-7"
            >
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#1d1d1f] text-white text-[14px] font-semibold apple-num">
                {step.n}
              </span>
              <h3 className="mt-5 text-[20px] font-semibold tracking-[-0.025em] text-[#1d1d1f]">
                {step.title}
              </h3>
              <p className="mt-2 text-[15px] text-[#6e6e73] leading-relaxed">
                {step.text}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="max-w-[1280px] mx-auto px-6 mt-24">
        <div className="rounded-[32px] bg-[#f5f5f7] px-7 py-12 sm:px-12 sm:py-14">
          <h2 className="text-center text-[34px] sm:text-[44px] font-semibold tracking-[-0.035em] leading-[1.08] text-[#1d1d1f]">
            {L('Pensé pour les monteurs.', 'Built for editors.')}
          </h2>
          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title}>
                <Icon className="w-6 h-6 text-[#0071e3]" />
                <h3 className="mt-4 text-[17px] font-semibold tracking-[-0.02em] text-[#1d1d1f]">
                  {title}
                </h3>
                <p className="mt-1.5 text-[14.5px] text-[#6e6e73] leading-relaxed">
                  {text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Compatibility + final CTA */}
      <section className="max-w-[860px] mx-auto px-6 mt-24 text-center">
        <h2 className="text-[34px] sm:text-[44px] font-semibold tracking-[-0.035em] leading-[1.08] text-[#1d1d1f]">
          {L('Compatible avec votre logiciel.', 'Works with your software.')}
        </h2>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
          {COMPATIBLE.map((name) => (
            <span
              key={name}
              className="rounded-full bg-[#f5f5f7] border border-black/[0.05] px-4 py-2 text-[14px] font-medium text-[#1d1d1f]"
            >
              {name}
            </span>
          ))}
        </div>
        <button
          type="button"
          onClick={() => onOpenTool('subtitles')}
          className="mt-10 inline-flex items-center gap-1.5 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white px-6 h-11 text-[15px] font-medium transition-colors cursor-pointer"
        >
          {L('Commencer gratuitement', 'Start for free')}
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>
    </div>
  );
};
