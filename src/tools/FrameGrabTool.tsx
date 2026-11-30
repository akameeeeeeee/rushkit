import { L } from '../lib/i18n';
import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Grid3x3,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Images,
} from 'lucide-react';
import JSZip from 'jszip';
import type { ToolProps } from './ToolsTab';
import {
  DropZone,
  LABEL_CLS,
  PrimaryButton,
  SecondaryButton,
  Segmented,
  downloadBlob,
} from '../components/ui';
import { fr } from '../lib/formatFr';

type ImgFormat = 'png' | 'jpg';

const tc = (s: number, fps: number) => {
  // Work in whole frames so float drift (0.124998 s × 24) never shows the previous frame
  const base = Math.max(1, Math.round(fps));
  const frames = Math.round(s * fps);
  const f = frames % base;
  const t = Math.floor(frames / base);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
};

function seekVideo(v: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      v.removeEventListener('seeked', done);
      resolve();
    };
    v.addEventListener('seeked', done);
    v.currentTime = Math.min(Math.max(0, t), Math.max(0, v.duration - 0.001));
  });
}

function canvasToBlob(c: HTMLCanvasElement, fmt: ImgFormat): Promise<Blob> {
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error(L('Image vide', 'Empty image')))), fmt === 'png' ? 'image/png' : 'image/jpeg', 0.92)
  );
}

export const FrameGrabTool: React.FC<ToolProps> = ({ onNotify }) => {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [dims, setDims] = useState({ w: 1920, h: 1080 });
  const [fps, setFps] = useState(30);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [format, setFormat] = useState<ImgFormat>('png');
  const [count, setCount] = useState(12);
  const [busy, setBusy] = useState<string | null>(null);
  const [sheetUrl, setSheetUrl] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  // Separate hidden element for batch work, so the preview never jumps around
  const workRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const v = videoRef.current;
      if (v) setTime((p) => (Math.abs(p - v.currentTime) > 0.01 ? v.currentTime : p));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const load = async (f: File) => {
    if (!f.type.startsWith('video')) {
      onNotify(L('Déposez une vidéo.', 'Drop a video.'));
      return;
    }
    if (url) URL.revokeObjectURL(url);
    setFile(f);
    setUrl(URL.createObjectURL(f));
    setSheetUrl(null);
    setTime(0);
    // Exact frame rate when the container tells us (for frame-by-frame stepping)
    try {
      const mb = await import('mediabunny');
      const input = new mb.Input({ source: new mb.BlobSource(f), formats: mb.ALL_FORMATS });
      const track = await input.getPrimaryVideoTrack();
      const stats = track ? await track.computePacketStats(120) : null;
      if (stats?.averagePacketRate && Number.isFinite(stats.averagePacketRate)) {
        setFps(Math.round(stats.averagePacketRate * 1000) / 1000);
      }
      input.dispose();
    } catch {
      setFps(30);
    }
  };

  const step = (frames: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.pause();
    v.currentTime = Math.min(Math.max(0, v.currentTime + frames / fps), v.duration);
  };

  // ← / → : one frame (Shift: one second)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const n = e.shiftKey ? Math.round(fps) : 1;
      step(e.key === 'ArrowLeft' ? -n : n);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const grab = async (v: HTMLVideoElement): Promise<HTMLCanvasElement> => {
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d')?.drawImage(v, 0, 0);
    return c;
  };

  const baseName = file ? file.name.replace(/\.[^.]+$/, '') : 'rushkit';

  const captureCurrent = async () => {
    const v = videoRef.current;
    if (!v) return;
    const c = await grab(v);
    const blob = await canvasToBlob(c, format);
    const name = `${baseName}_${tc(v.currentTime, fps).replace(/:/g, '-')}.${format}`;
    downloadBlob(blob, name);
    onNotify(L(`Image exportée : ${name} (${c.width}×${c.height})`, `Frame exported: ${name} (${c.width}×${c.height})`));
  };

  const sampleTimes = () =>
    Array.from({ length: count }, (_, i) => (duration * (i + 0.5)) / count);

  const contactSheet = async () => {
    const v = workRef.current;
    if (!v) return;
    setBusy(L('Planche contact…', 'Contact sheet…'));
    try {
      const cols = count <= 6 ? 3 : count <= 12 ? 4 : 4;
      const rows = Math.ceil(count / cols);
      const cellW = 960;
      const cellH = Math.round((cellW * dims.h) / dims.w);
      const gap = 24;
      const header = 120;
      const sheet = document.createElement('canvas');
      sheet.width = cols * cellW + (cols + 1) * gap;
      sheet.height = header + rows * (cellH + 60) + (rows + 1) * gap;
      const ctx = sheet.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, sheet.width, sheet.height);
      ctx.fillStyle = '#1D1D1F';
      ctx.font = '600 44px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(file?.name ?? L('Planche contact', 'Contact sheet'), gap, header / 2 + 10);
      ctx.fillStyle = '#86868B';
      ctx.font = '500 28px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif';
      const meta = `${dims.w}×${dims.h} · ${fr(fps, fps % 1 ? 3 : 0)} ${L('i/s', 'fps')} · ${count} ${L('images', 'frames')} · RushKit`;
      ctx.textAlign = 'right';
      ctx.fillText(meta, sheet.width - gap, header / 2 + 10);
      ctx.textAlign = 'left';

      const times = sampleTimes();
      for (let i = 0; i < times.length; i++) {
        await seekVideo(v, times[i]);
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = gap + col * (cellW + gap);
        const y = header + gap + row * (cellH + 60 + gap);
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x, y, cellW, cellH, 18);
        ctx.clip();
        ctx.drawImage(v, x, y, cellW, cellH);
        ctx.restore();
        ctx.fillStyle = '#1D1D1F';
        ctx.font = '600 28px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif';
        ctx.fillText(`${i + 1}`, x + 4, y + cellH + 32);
        ctx.fillStyle = '#86868B';
        ctx.font = '500 26px "SF Mono", ui-monospace, Menlo, monospace';
        ctx.textAlign = 'right';
        ctx.fillText(tc(times[i], fps), x + cellW - 4, y + cellH + 32);
        ctx.textAlign = 'left';
      }
      const blob = await canvasToBlob(sheet, 'jpg');
      if (sheetUrl) URL.revokeObjectURL(sheetUrl);
      setSheetUrl(URL.createObjectURL(blob));
      downloadBlob(blob, `${baseName}_planche-contact.jpg`);
      onNotify(L(`Planche contact exportée (${count} images)`, `Contact sheet exported (${count} frames)`));
    } finally {
      setBusy(null);
    }
  };

  const series = async () => {
    const v = workRef.current;
    if (!v) return;
    setBusy(L('Série d’images…', 'Image series…'));
    try {
      const zip = new JSZip();
      const times = sampleTimes();
      for (let i = 0; i < times.length; i++) {
        await seekVideo(v, times[i]);
        const blob = await canvasToBlob(await grab(v), format);
        zip.file(`${baseName}_${String(i + 1).padStart(2, '0')}_${tc(times[i], fps).replace(/:/g, '-')}.${format}`, blob);
      }
      const out = await zip.generateAsync({ type: 'blob' });
      downloadBlob(out, `${baseName}_${count}-images.zip`);
      onNotify(L(`${count} images exportées en .zip`, `${count} frames exported as .zip`));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-8 items-start">
      <div className="lg:sticky lg:top-[76px] space-y-4 min-w-0">
        {!file || !url ? (
          <DropZone
            accept="video/*,.mkv,.mov"
            title={L('Déposez une vidéo', 'Drop a video')}
            hint={L('Capturez une image nette, image par image, en pleine résolution', 'Grab a sharp frame, frame by frame, at full resolution')}
            onFile={(f) => void load(f)}
          />
        ) : (
          <>
            <div className="relative rounded-[28px] overflow-hidden bg-black border border-black/10 shadow-[0_24px_80px_-20px_rgba(0,0,0,0.22)]">
              <video
                ref={videoRef}
                src={url}
                playsInline
                muted
                onLoadedMetadata={(e) => {
                  const v = e.currentTarget;
                  setDuration(v.duration || 0);
                  setDims({ w: v.videoWidth, h: v.videoHeight });
                }}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                className="block w-full max-h-[70vh] object-contain"
              />
              <video ref={workRef} src={url} muted playsInline preload="auto" className="hidden" />
              <span className="absolute top-4 right-4 rounded-full bg-black/55 backdrop-blur-md border border-white/15 px-3 py-1 text-[12px] font-semibold apple-num text-white/95">
                {tc(time, fps)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => step(-1)}
                title={L('Image précédente', 'Previous frame')}
                aria-label={L('Image précédente', 'Previous frame')}
                className="h-9 w-9 rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] border border-black/[0.05] flex items-center justify-center text-[#1d1d1f] shrink-0 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const v = videoRef.current;
                  if (!v) return;
                  if (v.paused) void v.play();
                  else v.pause();
                }}
                aria-label={playing ? 'Pause' : 'Lecture'}
                className="h-9 w-9 rounded-full bg-[#1d1d1f] text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                title={L('Image suivante', 'Next frame')}
                aria-label={L('Image suivante', 'Next frame')}
                className="h-9 w-9 rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] border border-black/[0.05] flex items-center justify-center text-[#1d1d1f] shrink-0 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <div className="flex-1 flex items-center gap-2.5 bg-[#f5f5f7] border border-black/[0.05] rounded-full px-3.5 h-9 min-w-0">
                <input
                  type="range"
                  min={0}
                  max={duration || 1}
                  step={1 / fps}
                  value={time}
                  onChange={(e) => {
                    const v = videoRef.current;
                    if (v) v.currentTime = parseFloat(e.target.value);
                  }}
                  style={{ '--range-progress': `${(time / (duration || 1)) * 100}%` } as React.CSSProperties}
                  className="apple-slider flex-1 min-w-0"
                  aria-label={L('Position dans la vidéo', 'Position in the video')}
                />
              </div>
            </div>
            {sheetUrl && (
              <img src={sheetUrl} alt="Planche contact" className="w-full rounded-[20px] border border-black/[0.06]" />
            )}
          </>
        )}
      </div>

      <aside className={`bg-[#f5f5f7] rounded-[28px] p-6 border border-black/[0.05] space-y-5 ${file ? '' : 'opacity-45 pointer-events-none'}`}>
        <div>
          <span className={LABEL_CLS}>Format</span>
          <Segmented
            value={format}
            onChange={setFormat}
            size="sm"
            options={[
              { id: 'png', label: L('PNG · sans perte', 'PNG · lossless') },
              { id: 'jpg', label: L('JPG · léger', 'JPG · small') },
            ]}
          />
        </div>
        <div className="space-y-2">
          <PrimaryButton icon={<Camera className="w-3.5 h-3.5" />} onClick={() => void captureCurrent()} disabled={!file || !!busy}>
            {L('Capturer cette image', 'Capture this frame')}
          </PrimaryButton>
          <p className="text-[12px] text-[#86868b] apple-num">
            {dims.w}×{dims.h} · ← → {L('image par image', 'frame by frame')} ({fr(fps, fps % 1 ? 3 : 0)} {L('i/s', 'fps')})
          </p>
        </div>

        <div className="pt-4 border-t border-black/[0.06] space-y-3">
          <span className={LABEL_CLS}>{L('Images réparties sur toute la vidéo', 'Frames spread across the video')}</span>
          <div className="flex flex-wrap gap-1.5">
            {[6, 9, 12, 16, 24].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setCount(n)}
                className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium apple-num border transition-colors cursor-pointer ${
                  count === n
                    ? 'bg-[#1d1d1f] text-white border-[#1d1d1f]'
                    : 'bg-white text-[#1d1d1f] border-black/[0.06] hover:border-[#0071e3]/40'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <SecondaryButton icon={<Grid3x3 className="w-3.5 h-3.5" />} onClick={() => void contactSheet()} disabled={!file || !!busy}>
              {L('Planche contact', 'Contact sheet')}
            </SecondaryButton>
            <SecondaryButton icon={<Images className="w-3.5 h-3.5" />} onClick={() => void series()} disabled={!file || !!busy}>
              {L('Série (.zip)', 'Series (.zip)')}
            </SecondaryButton>
          </div>
          {busy && (
            <p className="text-[12.5px] text-[#6e6e73] inline-flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> {busy}
            </p>
          )}
        </div>

        {file && (
          <SecondaryButton
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={() => {
              setFile(null);
              setUrl(null);
              setSheetUrl(null);
            }}
          >
            {L('Autre vidéo', 'Another video')}
          </SecondaryButton>
        )}
        <p className="text-[12px] text-[#86868b] leading-relaxed">
          {L('Idéal pour choisir une miniature YouTube, préparer un storyboard ou envoyer une planche de validation au client.', 'Great for picking a YouTube thumbnail, building a storyboard or sending a review sheet to a client.')}
        </p>
      </aside>
    </div>
  );
};
