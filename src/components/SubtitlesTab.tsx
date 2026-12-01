import { L, Lf, LANG } from '../lib/i18n';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Captions,
  Download,
  FileText,
  Film,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { NotifyFn } from '../lib/toast';
import { fr } from '../lib/formatFr';
import {
  DropZone,
  LABEL_CLS,
  PageHero,
  PrimaryButton,
  ProgressBar,
  SecondaryButton,
  Segmented,
  SliderRow,
  Toggle,
  downloadBlob,
} from './ui';
import {
  DEFAULT_RULES,
  RULE_PRESETS,
  activeCaption,
  captionEnd,
  captionStart,
  captionText,
  captionWindows,
  distribute,
  flattenWords,
  groupWithRules,
  newId,
  parseSrt,
  readingSpeed,
  retextCaption,
  toSrt,
  toVtt,
  type Caption,
  type SubtitleRules,
} from '../subtitles/captions';
import {
  DEFAULT_SUBTITLE_STYLE,
  SUBTITLE_PRESETS,
  drawSubtitles,
  type SubtitlePreset,
  type SubtitleStyle,
} from '../subtitles/renderSubtitles';
import { decodeTo16kMono, transcribe, type ModelSize } from '../subtitles/transcribe';
import { exportBurnedMp4, exportSubtitleOverlay, pickSaveFile } from '../subtitles/exportSubtitles';
import {
  ASPECTS,
  FRAME_RATES,
  VIDEO_FORMATS,
  aspectById,
  frameRateById,
  type AspectId,
  type VideoFormat,
} from '../lib/frameExport';
import { loadJson, loadPref, saveJson, savePref } from '../lib/prefs';
import { Tour } from './Tour';

interface SubtitlesTabProps {
  onNotify: NotifyFn;
  primaryActionRef: React.MutableRefObject<(() => void) | null>;
}

const LANGUAGES = [
  { id: 'french', label: L('Français', 'French') },
  { id: 'english', label: L('Anglais', 'English') },
  { id: 'spanish', label: L('Espagnol', 'Spanish') },
  { id: 'german', label: L('Allemand', 'German') },
  { id: 'italian', label: L('Italien', 'Italian') },
  { id: 'portuguese', label: L('Portugais', 'Portuguese') },
  { id: 'auto', label: L('Détection auto', 'Auto-detect') },
] as const;

const MODELS: ReadonlyArray<{ id: ModelSize; label: string; size: string }> = [
  { id: 'tiny', label: L('Rapide', 'Fast'), size: L('≈ 40 Mo', '≈ 40 MB') },
  { id: 'base', label: L('Équilibré', 'Balanced'), size: L('≈ 80 Mo', '≈ 80 MB') },
  { id: 'small', label: L('Précis', 'Accurate'), size: L('≈ 250 Mo', '≈ 250 MB') },
];

const ACCENTS = ['#FFE600', '#34C759', '#0A84FF', '#FF375F', '#FF9F0A', '#FFFFFF'];

// Sample captions so the styles can be previewed before importing anything
const DEMO_CAPTIONS: Caption[] = (() => {
  const lines = [
    L('Déposez votre vidéo', 'Drop your video'),
    L('et vos sous-titres', 'and your subtitles'),
    L('apparaissent ici', 'show up here'),
    L('mot par mot.', 'word by word.'),
  ];
  let t = 0.2;
  return lines.map((l) => {
    const words = distribute(l.split(' '), t, t + 1.3);
    t += 1.5;
    return { id: newId(), words };
  });
})();
const DEMO_DURATION = 6.4;

const fmtClock = (s: number) => {
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${String(m).padStart(2, '0')}:${fr(r, 1).padStart(4, '0')}`;
};

type Phase =
  | { kind: 'idle' }
  | { kind: 'decoding'; progress: number }
  | { kind: 'downloading'; progress: number }
  | { kind: 'transcribing'; progress: number; device?: string; eta?: number };

type OutAspect = 'source' | AspectId;

/** Autosave of the work on one media file (captions survive a reload or a crash). */
interface SavedSession {
  captions: Caption[];
  savedAt: number;
}

const sessionKey = (f: File) => `rushkit:subs:${f.name}:${f.size}`;

const fmtEta = (s: number) =>
  s < 60
    ? `≈ ${Math.max(5, Math.round(s / 5) * 5)} s ${L('restantes', 'left')}`
    : `≈ ${Math.round(s / 60)} min ${L('restantes', 'left')}`;

const nearestFps = (rate: number) => {
  let best = FRAME_RATES[2];
  for (const f of FRAME_RATES) if (Math.abs(f.value - rate) < Math.abs(best.value - rate)) best = f;
  return best.id;
};

export const SubtitlesTab: React.FC<SubtitlesTabProps> = ({ onNotify, primaryActionRef }) => {
  const [file, setFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [dims, setDims] = useState({ w: 1920, h: 1080 });
  const [duration, setDuration] = useState(DEMO_DURATION);
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [style, setStyle] = useState<SubtitleStyle>(
    () => loadJson<SubtitleStyle>('rushkit:subs-style') ?? DEFAULT_SUBTITLE_STYLE
  );
  const [rules, setRules] = useState<SubtitleRules>(
    () => ({ ...DEFAULT_RULES, ...(loadJson<SubtitleRules>('rushkit:subs-rules') ?? {}) })
  );
  const [panel, setPanel] = useState<'text' | 'style' | 'rules'>('text');
  const [outAspect, setOutAspect] = useState<OutAspect>(() => loadPref('rushkit:subs-aspect', 'source') as OutAspect);
  const [fpsId, setFpsId] = useState(() => loadPref('rushkit:subs-fps', '25'));
  const [overlayFormat, setOverlayFormat] = useState<VideoFormat>(
    () => loadPref('rushkit:subs-format', 'png') as VideoFormat
  );
  const [language, setLanguage] = useState<(typeof LANGUAGES)[number]['id']>(
    ({ en: 'english', fr: 'french', es: 'spanish', de: 'german' } as const)[LANG]
  );
  const [model, setModel] = useState<ModelSize>('base');
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [playing, setPlaying] = useState(true);
  const [time, setTime] = useState(0);
  const [exporting, setExporting] = useState<{ label: string; progress: number } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cancelRef = useRef<(() => void) | null>(null);
  const exportSignal = useRef({ canceled: false });
  const demoClock = useRef({ start: performance.now(), offset: 0 });
  const listRef = useRef<HTMLDivElement | null>(null);

  const shown = captions.length ? captions : file ? [] : DEMO_CAPTIONS;
  // The rules' minimum duration and gap apply everywhere the captions are drawn
  const drawStyle = useMemo<SubtitleStyle>(
    () => ({ ...style, timing: { minDuration: rules.minDuration, gap: rules.gap } }),
    [style, rules.minDuration, rules.gap]
  );
  const stateRef = useRef({ shown, style: drawStyle, playing });
  stateRef.current = { shown, style: drawStyle, playing };

  // Output size: the source video, or a social format
  const outDims = outAspect === 'source' ? dims : aspectById(outAspect);
  const vertical = outDims.h > outDims.w;
  const windows = useMemo(() => captionWindows(captions, rules), [captions, rules]);
  const tooFast = useMemo(
    () => captions.filter((c, i) => readingSpeed(c, windows[i]) > rules.maxCps).length,
    [captions, windows, rules.maxCps]
  );

  // Remember the style, rules and export settings
  useEffect(() => {
    saveJson('rushkit:subs-style', style);
    saveJson('rushkit:subs-rules', rules);
    savePref('rushkit:subs-aspect', outAspect);
    savePref('rushkit:subs-fps', fpsId);
    savePref('rushkit:subs-format', overlayFormat);
  }, [style, rules, outAspect, fpsId, overlayFormat]);

  // Autosave the captions of the current file (debounced)
  useEffect(() => {
    if (!file || !captions.length) return;
    const id = window.setTimeout(() => {
      saveJson(sessionKey(file), { captions, savedAt: Date.now() } satisfies SavedSession);
    }, 600);
    return () => window.clearTimeout(id);
  }, [file, captions]);

  useEffect(() => () => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
  }, [videoUrl]);

  // Render loop: overlay follows the video clock (or a demo clock)
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const c = canvasRef.current;
      const ctx = c?.getContext('2d');
      const { shown: caps, style: st, playing: pl } = stateRef.current;
      let t: number;
      if (videoRef.current && file) {
        t = videoRef.current.currentTime;
      } else {
        const clock = demoClock.current;
        if (pl) t = (clock.offset + (performance.now() - clock.start) / 1000) % DEMO_DURATION;
        else t = clock.offset;
      }
      if (c && ctx) {
        ctx.clearRect(0, 0, c.width, c.height);
        drawSubtitles(ctx, c.width, c.height, caps, t, st);
      }
      setTime((prev) => (Math.abs(prev - t) > 0.04 ? t : prev));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [file]);

  // Keep the canvas at the output's real resolution (capped) for crisp text
  const canvasSize = useMemo(() => {
    const s = Math.min(1, 1920 / Math.max(outDims.w, outDims.h));
    return { w: Math.round(outDims.w * s), h: Math.round(outDims.h * s) };
  }, [outDims.w, outDims.h]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (v && file) {
      if (v.paused) void v.play();
      else v.pause();
      setPlaying(!v.paused);
    } else {
      const clock = demoClock.current;
      if (playing) clock.offset = time;
      else clock.start = performance.now();
      setPlaying((p) => !p);
    }
  };

  const seek = (t: number) => {
    const v = videoRef.current;
    if (v && file) v.currentTime = t;
    else {
      demoClock.current = { start: performance.now(), offset: t };
    }
    setTime(t);
  };

  const loadMedia = (f: File) => {
    if (!f.type.startsWith('video') && !f.type.startsWith('audio')) {
      onNotify(L('Déposez une vidéo ou un fichier audio.', 'Drop a video or an audio file.'));
      return;
    }
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setFile(f);
    setVideoUrl(URL.createObjectURL(f));
    setPhase({ kind: 'idle' });
    setPlaying(false);
    // Pick up where the last session on this file stopped
    const saved = loadJson<SavedSession>(sessionKey(f));
    if (saved?.captions?.length) {
      setCaptions(saved.captions);
      onNotify(Lf('Travail restauré : {0} sous-titres', 'Work restored: {0} subtitles', saved.captions.length), {
        label: L('Repartir de zéro', 'Start over'),
        onClick: () => setCaptions([]),
      });
    } else {
      setCaptions([]);
    }
    // Detect the frame rate so the overlay export matches the timeline
    if (f.type.startsWith('video')) {
      void (async () => {
        try {
          const mb = await import('mediabunny');
          const input = new mb.Input({ source: new mb.BlobSource(f), formats: mb.ALL_FORMATS });
          const track = await input.getPrimaryVideoTrack();
          if (track) {
            const stats = await track.computePacketStats(120);
            if (stats.averagePacketRate > 0) setFpsId(nearestFps(stats.averagePacketRate));
          }
          input.dispose();
        } catch {
          /* unknown container: keep the chosen frame rate */
        }
      })();
    }
  };

  const regroup = useCallback(
    (caps: Caption[], r: SubtitleRules = rules) => groupWithRules(flattenWords(caps), r),
    [rules]
  );

  const updateRules = (patch: Partial<SubtitleRules>) => {
    const next = { ...rules, ...patch };
    setRules(next);
    if (captions.length && ('maxWords' in patch || 'maxCharsPerLine' in patch || 'maxLines' in patch)) {
      setCaptions((caps) => regroup(caps, next));
    }
  };

  const runTranscription = async () => {
    if (!file) return;
    const before = captions;
    setPhase({ kind: 'decoding', progress: 0 });
    let audio: Float32Array;
    try {
      audio = await decodeTo16kMono(file, (p) => setPhase({ kind: 'decoding', progress: p }));
    } catch {
      setPhase({ kind: 'idle' });
      onNotify(L('Aucune piste audio lisible dans ce fichier.', 'No readable audio track in this file.'));
      return;
    }
    let startedAt = 0;
    const downloads = new Map<string, { loaded: number; total: number }>();
    const words: Caption['words'] = [];
    const job = transcribe(audio, model, language === 'auto' ? null : language, {
      onDownload: (loaded, total) => {
        downloads.set(String(total), { loaded, total });
        let l = 0;
        let tt = 0;
        downloads.forEach((d) => {
          l += d.loaded;
          tt += d.total;
        });
        setPhase({ kind: 'downloading', progress: tt ? l / tt : 0 });
      },
      onStatus: (s, device) => {
        if (s === 'transcribing') {
          startedAt = performance.now();
          setPhase({ kind: 'transcribing', progress: 0, device });
        }
        if (s === 'loading') setPhase((p) => (p.kind === 'downloading' ? p : { kind: 'downloading', progress: 0 }));
      },
      onWords: (w, progress) => {
        words.push(...w);
        setCaptions(groupWithRules(words, rules));
        const elapsed = (performance.now() - startedAt) / 1000;
        const eta = progress > 0.04 ? (elapsed / progress) * (1 - progress) : undefined;
        setPhase((p) => ({
          kind: 'transcribing',
          progress,
          eta,
          device: p.kind === 'transcribing' ? p.device : undefined,
        }));
      },
    });
    cancelRef.current = job.cancel;
    try {
      const all = await job.promise;
      setPhase({ kind: 'idle' });
      if (!all.length) {
        onNotify(L('Aucune parole détectée.', 'No speech detected.'));
        return;
      }
      onNotify(Lf('{0} mots transcrits', '{0} words transcribed', all.length), {
        label: L('Annuler', 'Undo'),
        onClick: () => setCaptions(before),
      });
    } catch (err) {
      setPhase({ kind: 'idle' });
      onNotify(err instanceof Error ? err.message : L('La transcription a échoué.', 'Transcription failed.'));
    } finally {
      cancelRef.current = null;
    }
  };

  const importSrt = async (f: File) => {
    const before = captions;
    const caps = parseSrt(await f.text());
    if (!caps.length) {
      onNotify(L('Aucun sous-titre trouvé dans ce fichier.', 'No subtitles found in this file.'));
      return;
    }
    setCaptions(regroup(caps));
    onNotify(Lf('{0} sous-titres importés', '{0} subtitles imported', caps.length), { label: L('Annuler', 'Undo'), onClick: () => setCaptions(before) });
  };

  const baseName = file ? file.name.replace(/\.[^.]+$/, '') : 'rushkit';

  const exportSrt = useCallback(() => {
    if (!captions.length) {
      onNotify('Transcrivez ou importez des sous-titres d’abord.');
      return;
    }
    const name = `${baseName}.srt`;
    downloadBlob(
      new Blob([toSrt(captions, style.uppercase && style.preset !== 'cinema', rules)], { type: 'text/plain' }),
      name
    );
    onNotify(Lf('Sous-titres exportés : {0}', 'Subtitles exported: {0}', name));
  }, [captions, baseName, style, rules, onNotify]);

  const exportVtt = () => {
    if (!captions.length) return;
    const name = `${baseName}.vtt`;
    downloadBlob(
      new Blob([toVtt(captions, style.uppercase && style.preset !== 'cinema', rules)], { type: 'text/vtt' }),
      name
    );
    onNotify(Lf('Sous-titres exportés : {0}', 'Subtitles exported: {0}', name));
  };

  useEffect(() => {
    primaryActionRef.current = exportSrt;
    return () => {
      primaryActionRef.current = null;
    };
  }, [exportSrt, primaryActionRef]);

  const runExport = async (kind: 'alpha' | 'burn') => {
    if (!captions.length) {
      onNotify('Transcrivez ou importez des sous-titres d’abord.');
      return;
    }
    exportSignal.current = { canceled: false };
    // Ask for the destination first (needs the click), so a long video streams to disk
    let writable: FileSystemWritableFileStream | null = null;
    const burnName = `${baseName}-${L('sous-titre', 'subtitled')}.mp4`;
    if (kind === 'burn') {
      try {
        writable = await pickSaveFile(burnName);
      } catch {
        return; // the user closed the save dialog
      }
    }
    setExporting({ label: kind === 'alpha' ? L('Sous-titres seuls', 'Subtitles only') : L('Vidéo sous-titrée', 'Subtitled video'), progress: 0 });
    try {
      const onProgress = (p: number) => setExporting((e) => (e ? { ...e, progress: p } : e));
      if (kind === 'alpha') {
        const end = Math.max(duration, captionEnd(captions[captions.length - 1]) + 0.5);
        // Full resolution of the chosen format (the preview canvas is capped)
        const { blob, name } = await exportSubtitleOverlay(
          overlayFormat,
          captions,
          drawStyle,
          { width: outDims.w, height: outDims.h, fps: frameRateById(fpsId).value, duration: end, baseName },
          onProgress,
          exportSignal.current
        );
        downloadBlob(blob, name);
        onNotify(Lf('Exporté : {0}', 'Exported: {0}', name));
      } else if (file) {
        const blob = await exportBurnedMp4(file, captions, drawStyle, onProgress, exportSignal.current, writable);
        if (blob) downloadBlob(blob, burnName);
        onNotify(writable ? Lf('Enregistré sur le disque : {0}', 'Saved to disk: {0}', burnName) : Lf('Exporté : {0}', 'Exported: {0}', burnName));
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : L('Export impossible.', 'Export failed.'));
    } finally {
      setExporting(null);
    }
  };

  const updateCaption = (id: string, text: string) =>
    setCaptions((caps) => caps.map((c) => (c.id === id ? retextCaption(c, text) : c)).filter((c) => c.words.length));

  const current = activeCaption(captions, time);

  // Keep the active caption visible in the list while the video plays
  useEffect(() => {
    if (!current || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(`[data-cap="${current.id}"]`);
    if (el && playing) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [current, playing]);

  const busy = phase.kind !== 'idle';
  const setPreset = (id: SubtitlePreset) => {
    const def = SUBTITLE_PRESETS.find((p) => p.id === id)?.defaults ?? {};
    setStyle((s) => ({ ...s, ...def, preset: id }));
    // Each look comes with sensible subtitling rules (still editable in « Règles »)
    const ruleId = id === 'viral' ? 'social' : id === 'cinema' ? 'broadcast' : 'youtube';
    const next = RULE_PRESETS.find((r) => r.id === ruleId)?.rules ?? rules;
    setRules(next);
    if (captions.length) setCaptions((caps) => regroup(caps, next));
  };

  const activeRulePreset = RULE_PRESETS.find((p) =>
    (Object.keys(p.rules) as Array<keyof SubtitleRules>).every((k) => p.rules[k] === rules[k])
  )?.id;

  return (
    <div className="pb-24 apple-fade-up">
      <Tour
        id="subtitles"
        steps={[
          {
            target: 'subs-panel',
            title: L('Déposez votre vidéo', 'Drop your video'),
            text: L(
              'Choisissez la langue et le modèle, puis cliquez sur Transcrire. Tout se passe sur votre ordinateur : rien n’est envoyé.',
              'Pick the language and model, then click Transcribe. Everything runs on your computer: nothing is uploaded.'
            ),
          },
          {
            target: 'subs-panel',
            title: L('Texte, Style, Règles', 'Text, Style, Rules'),
            text: L(
              'Texte : corrigez chaque sous-titre. Style : Viral, Karaoké, Cinéma… Règles : longueur des lignes et vitesse de lecture, signalée en orange si c’est trop rapide.',
              'Text: fix each subtitle. Style: Viral, Karaoke, Cinema… Rules: line length and reading speed, flagged in orange when too fast.'
            ),
          },
          {
            target: 'subs-preview',
            title: L('Vérifiez le rendu', 'Check the result'),
            text: L(
              'Les sous-titres s’affichent sur votre vidéo en temps réel. Cliquez sur un horodatage dans la liste pour y aller directement.',
              'Subtitles play over your video in real time. Click a timestamp in the list to jump to it.'
            ),
          },
          {
            target: 'subs-export',
            title: L('Exportez', 'Export'),
            text: L(
              '.srt pour une piste modifiable dans votre logiciel, sous-titres animés seuls en séquence PNG, ou la vidéo complète sous-titrée.',
              '.srt for an editable track in your software, animated subtitles alone as a PNG sequence, or the full subtitled video.'
            ),
          },
        ]}
      />
      <PageHero
        pill={L('Sous-titres animés · Transcription 100 % locale', 'Animated subtitles · 100% local transcription')}
        title={L('Vos sous-titres. Mot par mot.', 'Your subtitles. Word by word.')}
        subtitle={L('Déposez une vidéo : Whisper la transcrit directement dans votre navigateur, puis exportez un .srt, une vidéo transparente ou la vidéo sous-titrée.', 'Drop a video: Whisper transcribes it right in your browser, then export an .srt, a transparent overlay or the subtitled video.')}
      />

      <section className="max-w-[1280px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_420px] gap-x-8 gap-y-8 items-start">
        {/* LEFT: preview */}
        <div className="lg:sticky lg:top-[76px] min-w-0 space-y-4">
          <div
            data-tour="subs-preview"
            className={`relative mx-auto rounded-[28px] overflow-hidden bg-black border border-black/10 shadow-[0_24px_80px_-20px_rgba(0,0,0,0.22)] ${
              vertical ? 'h-[min(70vh,680px)] max-w-full' : 'w-full'
            }`}
            style={{ aspectRatio: `${outDims.w} / ${outDims.h}` }}
          >
            {file && videoUrl ? (
              <video
                ref={videoRef}
                src={videoUrl}
                playsInline
                onLoadedMetadata={(e) => {
                  const v = e.currentTarget;
                  if (v.videoWidth) setDims({ w: v.videoWidth, h: v.videoHeight });
                  setDuration(v.duration || 1);
                }}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onClick={togglePlay}
                className="absolute inset-0 w-full h-full object-cover cursor-pointer"
              />
            ) : (
              <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_30%_20%,#3a3a44_0%,#17171c_55%,#0b0b0e_100%)]" />
            )}
            <canvas
              ref={canvasRef}
              width={canvasSize.w}
              height={canvasSize.h}
              className="pointer-events-none absolute inset-0 w-full h-full"
            />
            {!file && (
              <span className="absolute top-4 left-4 rounded-full bg-white/12 backdrop-blur-md border border-white/15 px-3 py-1 text-[11.5px] font-semibold text-white/85">
                {L('Aperçu du style', 'Style preview')}
              </span>
            )}
          </div>

          {/* Transport */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? L('Pause', 'Pause') : L('Lecture', 'Play')}
              className="h-9 w-9 rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] border border-black/[0.05] flex items-center justify-center text-[#1d1d1f] shrink-0 transition-colors cursor-pointer"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
            </button>
            <div className="flex-1 flex items-center gap-2.5 bg-[#f5f5f7] border border-black/[0.05] rounded-full px-3.5 h-9">
              <input
                type="range"
                min={0}
                max={file ? duration : DEMO_DURATION}
                step={0.01}
                value={Math.min(time, file ? duration : DEMO_DURATION)}
                onChange={(e) => seek(parseFloat(e.target.value))}
                style={{ '--range-progress': `${(time / (file ? duration : DEMO_DURATION)) * 100}%` } as React.CSSProperties}
                className="apple-slider flex-1"
                aria-label={L('Position de lecture', 'Playback position')}
              />
              <span className="text-[12px] apple-num text-[#6e6e73] shrink-0">
                {fmtClock(time)} / {fmtClock(file ? duration : DEMO_DURATION)}
              </span>
            </div>
            {file && (
              <SecondaryButton
                icon={<X className="w-3.5 h-3.5" />}
                onClick={() => {
                  setFile(null);
                  setVideoUrl(null);
                  setCaptions([]);
                  setDims({ w: 1920, h: 1080 });
                  setPlaying(true);
                }}
              >
                {L('Retirer', 'Remove')}
              </SecondaryButton>
            )}
          </div>

          {/* Exports */}
          <div data-tour="subs-export" className="bg-[#f5f5f7] rounded-[24px] p-4 border border-black/[0.04]">
            {exporting ? (
              <div className="flex items-center gap-3">
                <div className="flex-1">
                  <ProgressBar value={exporting.progress} label={`Export · ${exporting.label}`} />
                </div>
                <SecondaryButton onClick={() => (exportSignal.current.canceled = true)}>{L('Annuler', 'Cancel')}</SecondaryButton>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <span className={LABEL_CLS}>{L('Fichier texte · piste de sous-titres native', 'Text file · native subtitle track')}</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <PrimaryButton icon={<FileText className="w-3.5 h-3.5" />} onClick={exportSrt} disabled={!captions.length}>
                      .srt
                    </PrimaryButton>
                    <SecondaryButton onClick={exportVtt} disabled={!captions.length}>
                      .vtt
                    </SecondaryButton>
                    <span className="text-[11.5px] text-[#86868b]">
                      {L('Premiere, Resolve, Final Cut, YouTube : sous-titres modifiables dans le logiciel', 'Premiere, Resolve, Final Cut, YouTube: subtitles stay editable in your software')}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-black/[0.06] space-y-3">
                  <span className={LABEL_CLS}>{L('Sous-titres animés seuls, à poser au-dessus de la vidéo', 'Animated subtitles only, to place above the video')}</span>
                  <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
                    <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-white border border-black/[0.06]">
                      {(['source', ...ASPECTS.map((a) => a.id)] as OutAspect[]).map((id) => (
                        <button
                          key={id}
                          type="button"
                          title={id === 'source' ? L('Même format que la vidéo', 'Same size as the video') : aspectById(id).hint}
                          onClick={() => setOutAspect(id)}
                          className={`px-2.5 py-1 rounded-full text-[11.5px] font-medium apple-num transition-all cursor-pointer ${
                            outAspect === id ? 'bg-[#1d1d1f] text-white' : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                          }`}
                        >
                          {id === 'source' ? L('Vidéo', 'Video') : id}
                        </button>
                      ))}
                    </div>
                    <label className="inline-flex items-center gap-2 text-[12px] text-[#6e6e73]">
                      {L('Cadence', 'Frame rate')}
                      <select
                        value={fpsId}
                        onChange={(e) => setFpsId(e.target.value)}
                        className="rounded-full bg-white border border-black/[0.08] px-3 h-[30px] text-[12px] text-[#1d1d1f] apple-num cursor-pointer"
                      >
                        {FRAME_RATES.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.label} {L('im/s', 'fps')}
                          </option>
                        ))}
                      </select>
                    </label>
                    <span className="text-[11.5px] text-[#86868b] apple-num pb-1.5">
                      {outDims.w}×{outDims.h}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {VIDEO_FORMATS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setOverlayFormat(f.id)}
                        className={`text-left rounded-2xl px-3 py-2.5 border transition-all cursor-pointer ${
                          overlayFormat === f.id
                            ? 'bg-white border-[#0071e3] shadow-[0_0_0_1px_#0071e3]'
                            : 'bg-white/60 border-black/[0.06] hover:border-[#0071e3]/40'
                        }`}
                      >
                        <div className="text-[12.5px] font-semibold text-[#1d1d1f]">{f.label}</div>
                        <div className="mt-0.5 text-[11px] leading-snug text-[#6e6e73]">{f.hint}</div>
                      </button>
                    ))}
                  </div>
                  <SecondaryButton
                    icon={<Sparkles className="w-3.5 h-3.5" />}
                    onClick={() => void runExport('alpha')}
                    disabled={!captions.length}
                  >
                    {L('Exporter les sous-titres animés', 'Export animated subtitles')}
                  </SecondaryButton>
                </div>

                <div className="pt-3 border-t border-black/[0.06] flex flex-wrap items-center gap-2">
                  <SecondaryButton
                    icon={<Film className="w-3.5 h-3.5" />}
                    onClick={() => void runExport('burn')}
                    disabled={!captions.length || !file || file.type.startsWith('audio')}
                  >
                    {L('Vidéo complète sous-titrée (.mp4)', 'Full subtitled video (.mp4)')}
                  </SecondaryButton>
                  <span className="text-[11.5px] text-[#86868b]">{L('Incrustés dans votre vidéo, son conservé', 'Burned into your video, audio kept')}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: panel */}
        <aside data-tour="subs-panel" className="min-w-0 bg-[#f5f5f7] rounded-[28px] p-6 border border-black/[0.05] space-y-5">
          <Segmented
            value={panel}
            onChange={setPanel}
            full
            options={[
              { id: 'text', label: L('Texte', 'Text') },
              { id: 'style', label: L('Style', 'Style') },
              { id: 'rules', label: L('Règles', 'Rules') },
            ]}
          />

          {panel === 'text' && (
            <div className="space-y-5 apple-fade-in">
              {!file ? (
                <DropZone
                  accept="video/*,audio/*"
                  title={L('Déposez votre vidéo', 'Drop your video')}
                  hint={L('MP4 (H.264), MOV, WebM, MP3, WAV… · reste sur votre ordinateur', 'MP4 (H.264), MOV, WebM, MP3, WAV… · stays on your computer')}
                  onFile={loadMedia}
                />
              ) : (
                <div className="rounded-2xl bg-white border border-black/[0.05] px-4 py-3 text-[13px] text-[#1d1d1f] flex items-center gap-2">
                  <Captions className="w-4 h-4 text-[#0071e3] shrink-0" />
                  <span className="truncate">{file.name}</span>
                </div>
              )}

              {file && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className={LABEL_CLS}>{L('Langue', 'Language')}</span>
                      <select
                        value={language}
                        onChange={(e) => setLanguage(e.target.value as typeof language)}
                        disabled={busy}
                        className="w-full rounded-xl bg-white border border-black/[0.08] px-3 py-2 text-[13px] cursor-pointer"
                      >
                        {LANGUAGES.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className={LABEL_CLS}>{L('Modèle', 'Model')}</span>
                      <select
                        value={model}
                        onChange={(e) => setModel(e.target.value as ModelSize)}
                        disabled={busy}
                        className="w-full rounded-xl bg-white border border-black/[0.08] px-3 py-2 text-[13px] cursor-pointer"
                      >
                        {MODELS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label} · {m.size}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {busy ? (
                    <div className="space-y-3">
                      <ProgressBar
                        value={phase.progress}
                        label={
                          phase.kind === 'decoding'
                            ? L('Extraction de l’audio…', 'Extracting audio…')
                            : phase.kind === 'downloading'
                              ? L('Téléchargement du modèle (une seule fois)', 'Downloading the model (once)')
                              : `Transcription${phase.device === 'webgpu' ? ' · GPU' : ''}${
                                  phase.eta !== undefined ? ` · ${fmtEta(phase.eta)}` : ''
                                }`
                        }
                      />
                      <SecondaryButton
                        icon={<X className="w-3.5 h-3.5" />}
                        onClick={() => {
                          cancelRef.current?.();
                          setPhase({ kind: 'idle' });
                        }}
                      >
                        {L('Annuler', 'Cancel')}
                      </SecondaryButton>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <PrimaryButton
                        icon={<Sparkles className="w-3.5 h-3.5" />}
                        onClick={() => void runTranscription()}
                      >
                        {captions.length ? L('Retranscrire', 'Transcribe again') : L('Transcrire', 'Transcribe')}
                      </PrimaryButton>
                      <label className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white hover:bg-[#fafafa] border border-black/[0.08] text-[#1d1d1f] px-4 h-9 text-[13px] font-medium transition-colors cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        {L('Importer un .srt', 'Import an .srt')}
                        <input
                          type="file"
                          accept=".srt,.vtt,text/plain"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void importSrt(f);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                  )}
                </div>
              )}

              {captions.length > 0 && (
                <div className="pt-4 border-t border-black/[0.06]">
                  <div className="flex items-center justify-between mb-2">
                    <span className={LABEL_CLS + ' mb-0'}>{captions.length} {L('sous-titres', 'subtitles')}</span>
                    <span className="text-[11.5px] text-[#86868b]">{L('Cliquez un texte pour le corriger', 'Click a line to fix it')}</span>
                  </div>
                  {tooFast > 0 && (
                    <p className="mb-2 rounded-xl bg-[#ff9f0a]/10 px-3 py-2 text-[12px] leading-snug text-[#9a5b00]">
                      {tooFast > 1
                        ? Lf('{0} sous-titres trop rapides à lire (plus de {1} caractères par seconde). Raccourcissez le texte ou allongez sa durée.', '{0} subtitles are too fast to read (over {1} characters per second). Shorten the text or lengthen its duration.', tooFast, rules.maxCps)
                        : Lf('1 sous-titre trop rapide à lire (plus de {0} caractères par seconde). Raccourcissez le texte ou allongez sa durée.', '1 subtitle is too fast to read (over {0} characters per second). Shorten the text or lengthen its duration.', rules.maxCps)}
                    </p>
                  )}
                  <div ref={listRef} className="max-h-[420px] overflow-y-auto space-y-1.5 pr-1 -mr-1">
                    {captions.map((c, i) => {
                      const isActive = current?.id === c.id;
                      const cps = windows[i] ? readingSpeed(c, windows[i]) : 0;
                      const fast = cps > rules.maxCps;
                      return (
                        <div
                          key={c.id}
                          data-cap={c.id}
                          className={`flex items-start gap-2 rounded-xl px-2.5 py-2 border transition-colors ${
                            isActive ? 'bg-white border-[#0071e3]/40' : 'bg-white/60 border-transparent'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => seek(captionStart(c) + 0.01)}
                            className="shrink-0 mt-[3px] text-[11.5px] apple-num text-[#0071e3] hover:underline cursor-pointer"
                            title={L('Aller à ce sous-titre', 'Go to this subtitle')}
                          >
                            {fmtClock(captionStart(c))}
                          </button>
                          <input
                            key={captionText(c)}
                            defaultValue={captionText(c)}
                            onBlur={(e) => {
                              if (e.target.value !== captionText(c)) updateCaption(c.id, e.target.value);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                            }}
                            className="flex-1 min-w-0 bg-transparent text-[13px] text-[#1d1d1f] focus:outline-none"
                          />
                          {fast && (
                            <span
                              className="shrink-0 mt-[3px] rounded-full bg-[#ff9f0a]/15 px-1.5 text-[10.5px] font-semibold apple-num text-[#9a5b00]"
                              title={L('Vitesse de lecture (caractères par seconde)', 'Reading speed (characters per second)')}
                            >
                              {fr(cps, 0)} {L('car/s', 'cps')}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {panel === 'style' && (
            <div className="space-y-5 apple-fade-in">
              <div className="grid grid-cols-2 gap-2">
                {SUBTITLE_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPreset(p.id)}
                    className={`text-left rounded-2xl px-3.5 py-3 border transition-all cursor-pointer ${
                      style.preset === p.id
                        ? 'bg-[#1d1d1f] text-white border-[#1d1d1f]'
                        : 'bg-white text-[#1d1d1f] border-black/[0.05] hover:border-[#0071e3]/40'
                    }`}
                  >
                    <div className="text-[13.5px] font-semibold tracking-[-0.01em]">{p.label}</div>
                    <div className={`mt-0.5 text-[11.5px] leading-snug ${style.preset === p.id ? 'text-white/65' : 'text-[#86868b]'}`}>
                      {p.hint}
                    </div>
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-[13px] font-medium text-[#1d1d1f]">{L('Couleur', 'Color')}</span>
                <div className="flex items-center gap-2">
                  {ACCENTS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setStyle((s) => ({ ...s, accent: c }))}
                      aria-label={`${L('Couleur', 'Color')} ${c}`}
                      className={`w-5 h-5 rounded-full border border-black/10 transition-transform cursor-pointer ${
                        style.accent.toLowerCase() === c.toLowerCase()
                          ? 'scale-115 ring-2 ring-[#0071e3] ring-offset-2'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <SliderRow
                label={L('Taille', 'Size')}
                value={style.size}
                min={0.6}
                max={1.6}
                step={0.01}
                format={(v) => `${Math.round(v * 100)} %`}
                onChange={(size) => setStyle((s) => ({ ...s, size }))}
              />
              <SliderRow
                label={L('Position verticale', 'Vertical position')}
                value={style.position}
                min={0.1}
                max={0.9}
                step={0.01}
                format={(v) => (v < 0.35 ? L('Haut', 'Top') : v > 0.65 ? L('Bas', 'Bottom') : L('Centre', 'Center'))}
                onChange={(position) => setStyle((s) => ({ ...s, position }))}
              />
              {style.preset !== 'cinema' && (
                <Toggle
                  label={L('Majuscules', 'Uppercase')}
                  checked={style.uppercase}
                  onChange={(uppercase) => setStyle((s) => ({ ...s, uppercase }))}
                />
              )}
              <SecondaryButton
                icon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={() => {
                  const before = style;
                  setStyle(DEFAULT_SUBTITLE_STYLE);
                  onNotify(L('Style réinitialisé', 'Style reset'), { label: L('Annuler', 'Undo'), onClick: () => setStyle(before) });
                }}
              >
                {L('Réinitialiser le style', 'Reset style')}
              </SecondaryButton>
            </div>
          )}

          {panel === 'rules' && (
            <div className="space-y-5 apple-fade-in">
              <div className="grid grid-cols-1 gap-2">
                {RULE_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => updateRules(p.rules)}
                    className={`text-left rounded-2xl px-3.5 py-2.5 border transition-all cursor-pointer ${
                      activeRulePreset === p.id
                        ? 'bg-[#1d1d1f] text-white border-[#1d1d1f]'
                        : 'bg-white text-[#1d1d1f] border-black/[0.05] hover:border-[#0071e3]/40'
                    }`}
                  >
                    <div className="text-[13.5px] font-semibold tracking-[-0.01em]">{p.label}</div>
                    <div
                      className={`mt-0.5 text-[11.5px] ${activeRulePreset === p.id ? 'text-white/65' : 'text-[#86868b]'}`}
                    >
                      {p.hint}
                    </div>
                  </button>
                ))}
              </div>

              <SliderRow
                label={L('Mots maximum', 'Max words')}
                value={rules.maxWords}
                min={1}
                max={16}
                step={1}
                format={(v) => String(v)}
                onChange={(v) => updateRules({ maxWords: v })}
              />
              <SliderRow
                label={L('Caractères par ligne', 'Characters per line')}
                value={rules.maxCharsPerLine}
                min={12}
                max={48}
                step={1}
                format={(v) => String(v)}
                onChange={(v) => updateRules({ maxCharsPerLine: v })}
              />
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13px] font-medium text-[#1d1d1f]">{L('Lignes par sous-titre', 'Lines per subtitle')}</span>
                <Segmented
                  value={String(rules.maxLines) as '1' | '2'}
                  onChange={(v) => updateRules({ maxLines: v === '2' ? 2 : 1 })}
                  options={[
                    { id: '1', label: '1' },
                    { id: '2', label: '2' },
                  ]}
                />
              </div>
              <SliderRow
                label={L('Durée minimale', 'Minimum duration')}
                value={rules.minDuration}
                min={0.2}
                max={2}
                step={0.01}
                format={(v) => `${fr(v, 2)} s`}
                onChange={(v) => updateRules({ minDuration: v })}
              />
              <SliderRow
                label={L('Écart entre deux sous-titres', 'Gap between subtitles')}
                value={rules.gap}
                min={0}
                max={0.25}
                step={0.001}
                format={(v) => `${fr(v * 1000, 0)} ms`}
                onChange={(v) => updateRules({ gap: v })}
              />
              <SliderRow
                label={L('Vitesse de lecture max.', 'Max reading speed')}
                value={rules.maxCps}
                min={12}
                max={25}
                step={1}
                format={(v) => `${v} ${L('car/s', 'cps')}`}
                onChange={(v) => updateRules({ maxCps: v })}
              />
              <p className="text-[12px] text-[#86868b] leading-relaxed">
                {L('Netflix et la TV demandent 42 caractères par ligne, 2 lignes, 17 caractères par seconde et 2 images d’écart. Les sous-titres trop rapides sont signalés en orange dans l’onglet Texte.', 'Netflix and TV ask for 42 characters per line, 2 lines, 17 characters per second and a 2-frame gap. Subtitles that are too fast are flagged in orange in the Text tab.')}
              </p>
            </div>
          )}

          <p className="text-[12px] text-[#86868b] leading-relaxed">
            {phase.kind === 'idle' && !file ? (
              <>
                <Download className="inline w-3 h-3 mr-1 -mt-0.5" />
                {L('Le modèle Whisper est téléchargé une seule fois depuis Hugging Face, puis tout se passe sur votre ordinateur.', 'The Whisper model is downloaded once from Hugging Face, then everything runs on your computer.')}
              </>
            ) : (
              L('La transcription utilise la carte graphique (WebGPU) quand elle est disponible.', 'Transcription uses the graphics card (WebGPU) when available.')
            )}
          </p>
        </aside>
      </section>
      {busy && phase.kind === 'transcribing' && (
        <span className="sr-only" aria-live="polite">
          Transcription {Math.round(phase.progress * 100)} %
        </span>
      )}
    </div>
  );
};
