import { L, isEn } from './i18n';
/**
 * Offline frame exporter shared by the motion assets and the animated subtitles.
 * Every frame is rendered at an exact timestamp (never in real time), so the result
 * matches the editor's timeline frame rate exactly.
 */

export type Draw2D = (ctx: OffscreenCanvasRenderingContext2D, w: number, h: number, t: number) => void;

export interface FrameRate {
  id: string;
  label: string;
  /** Exact rate (e.g. 24000/1001 for 23,976). */
  value: number;
}

export const FRAME_RATES: FrameRate[] = [
  { id: '23.976', label: L('23,976', '23.976'), value: 24000 / 1001 },
  { id: '24', label: '24', value: 24 },
  { id: '25', label: '25', value: 25 },
  { id: '29.97', label: L('29,97', '29.97'), value: 30000 / 1001 },
  { id: '30', label: '30', value: 30 },
  { id: '50', label: '50', value: 50 },
  { id: '60', label: '60', value: 60 },
];

export const frameRateById = (id: string): FrameRate => FRAME_RATES.find((f) => f.id === id) ?? FRAME_RATES[2];

export type AspectId = '16:9' | '9:16' | '1:1' | '4:5';

export const ASPECTS: Array<{ id: AspectId; label: string; hint: string; w: number; h: number }> = [
  { id: '16:9', label: '16:9', hint: 'YouTube, TV', w: 1920, h: 1080 },
  { id: '9:16', label: '9:16', hint: 'TikTok, Reels, Shorts', w: 1080, h: 1920 },
  { id: '1:1', label: '1:1', hint: L('Carré', 'Square'), w: 1080, h: 1080 },
  { id: '4:5', label: '4:5', hint: L('Post Instagram', 'Instagram post'), w: 1080, h: 1350 },
];

export const aspectById = (id: AspectId) => ASPECTS.find((a) => a.id === id) ?? ASPECTS[0];

export type VideoFormat = 'png' | 'webm' | 'green';

export const VIDEO_FORMATS: Array<{ id: VideoFormat; label: string; hint: string }> = [
  {
    id: 'png',
    label: L('Séquence PNG', 'PNG sequence'),
    hint: L('Transparente · Premiere, Final Cut, Resolve, After Effects', 'Transparent · Premiere, Final Cut, Resolve, After Effects'),
  },
  { id: 'webm', label: L('WebM transparent', 'Transparent WebM'), hint: L('OBS, navigateurs, sites web', 'OBS, browsers, websites') },
  { id: 'green', label: L('MP4 fond vert', 'Green-screen MP4'), hint: L('CapCut, téléphones · à détourer en incrustation', 'CapCut, phones · remove with chroma key') },
];

export interface ExportSignal {
  canceled: boolean;
}

export interface FrameJob {
  width: number;
  height: number;
  duration: number;
  fps: number;
  draw: Draw2D;
  onProgress: (p: number) => void;
  signal: ExportSignal;
}

const frameCount = (job: FrameJob) => Math.max(1, Math.round(job.duration * job.fps));

function makeCanvas(w: number, h: number) {
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) throw new Error(L('Canvas indisponible dans ce navigateur.', 'Canvas is not available in this browser.'));
  return { canvas, ctx };
}

const checkCancel = (signal: ExportSignal) => {
  if (signal.canceled) throw new Error(L('Export annulé', 'Export canceled'));
};

/** Transparent PNG sequence in a .zip, the format every editing software imports with alpha. */
export async function exportPngSequence(job: FrameJob, baseName: string): Promise<Blob> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const folder = zip.folder(baseName) ?? zip;
  const { canvas, ctx } = makeCanvas(job.width, job.height);
  const n = frameCount(job);
  const digits = Math.max(4, String(n).length);
  for (let i = 0; i < n; i++) {
    checkCancel(job.signal);
    ctx.clearRect(0, 0, job.width, job.height);
    job.draw(ctx, job.width, job.height, i / job.fps);
    const png = await canvas.convertToBlob({ type: 'image/png' });
    folder.file(`${baseName}_${String(i).padStart(digits, '0')}.png`, png);
    if (i % 4 === 0) job.onProgress((i / n) * 0.9);
  }
  const readme = isEn
    ? [
        `Transparent PNG sequence · ${job.width}×${job.height} · ${n} frames at ${fpsLabel(job.fps)} fps`,
        '',
        'Premiere Pro: File > Import, select the first image and tick “Image Sequence”.',
        `  Then right-click the clip > Modify > Interpret Footage > ${fpsLabel(job.fps)} fps.`,
        'Final Cut Pro: import the folder; set the frame rate in the inspector if needed.',
        'DaVinci Resolve: the Media Pool groups the images into a single clip automatically.',
        'After Effects: File > Import, tick “PNG Sequence”.',
      ]
    : [
        `Séquence PNG transparente · ${job.width}×${job.height} · ${n} images à ${fpsLabel(job.fps)} im/s`,
        '',
        'Premiere Pro : Fichier > Importer, sélectionnez la première image et cochez « Séquence d’images ».',
        `  Puis clic droit sur le clip > Modifier > Interpréter le métrage > ${fpsLabel(job.fps)} im/s.`,
        'Final Cut Pro : importez le dossier, les images forment un seul plan (réglez la cadence dans l’inspecteur).',
        'DaVinci Resolve : dans le Media Pool, les images sont regroupées automatiquement en un seul plan.',
        'After Effects : Fichier > Importer, cochez « Séquence PNG ».',
      ];
  folder.file(isEn ? 'README.txt' : 'LISEZMOI.txt', readme.join('\n'));
  const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' }, (m) =>
    job.onProgress(0.9 + (m.percent / 100) * 0.1)
  );
  job.onProgress(1);
  return blob;
}

/** VP9 WebM with an alpha channel. */
export async function exportAlphaWebm(job: FrameJob): Promise<Blob> {
  const mb = await import('mediabunny');
  const ok = await mb.canEncodeVideo('vp9', { width: job.width, height: job.height, alpha: 'keep' });
  if (!ok) throw new Error(L('Ce navigateur ne sait pas encoder de vidéo transparente (essayez Chrome ou Edge).', 'This browser cannot encode transparent video (try Chrome or Edge).'));
  const { canvas, ctx } = makeCanvas(job.width, job.height);
  const output = new mb.Output({ format: new mb.WebMOutputFormat(), target: new mb.BufferTarget() });
  const source = new mb.CanvasSource(canvas, { codec: 'vp9', quality: mb.QUALITY_HIGH, alpha: 'keep' });
  output.addVideoTrack(source, { frameRate: job.fps });
  await output.start();
  await renderInto(job, ctx, source, output);
  const buf = (output.target as InstanceType<typeof mb.BufferTarget>).buffer;
  if (!buf) throw new Error(L('Export vide', 'Empty export'));
  return new Blob([buf], { type: 'video/webm' });
}

/** H.264 MP4 on a pure chroma green, for apps that ignore transparency. */
export async function exportGreenMp4(job: FrameJob): Promise<Blob> {
  const mb = await import('mediabunny');
  const codec = await mb.getFirstEncodableVideoCodec(['avc', 'hevc'], { width: job.width, height: job.height });
  if (!codec) throw new Error(L('Aucun encodeur MP4 disponible dans ce navigateur.', 'No MP4 encoder available in this browser.'));
  const { canvas, ctx } = makeCanvas(job.width, job.height);
  const output = new mb.Output({
    format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }),
    target: new mb.BufferTarget(),
  });
  const source = new mb.CanvasSource(canvas, { codec, quality: mb.QUALITY_HIGH });
  output.addVideoTrack(source, { frameRate: job.fps });
  await output.start();
  const draw: Draw2D = (c, w, h, t) => {
    c.fillStyle = '#00B140';
    c.fillRect(0, 0, w, h);
    job.draw(c, w, h, t);
  };
  await renderInto({ ...job, draw }, ctx, source, output);
  const buf = (output.target as InstanceType<typeof mb.BufferTarget>).buffer;
  if (!buf) throw new Error(L('Export vide', 'Empty export'));
  return new Blob([buf], { type: 'video/mp4' });
}

async function renderInto(
  job: FrameJob,
  ctx: OffscreenCanvasRenderingContext2D,
  source: { add: (t: number, d: number) => Promise<void> },
  output: { cancel: () => Promise<void>; finalize: () => Promise<void> }
) {
  const n = frameCount(job);
  for (let i = 0; i < n; i++) {
    if (job.signal.canceled) {
      await output.cancel();
      throw new Error(L('Export annulé', 'Export canceled'));
    }
    const t = i / job.fps;
    ctx.clearRect(0, 0, job.width, job.height);
    job.draw(ctx, job.width, job.height, t);
    await source.add(t, 1 / job.fps);
    if (i % 6 === 0) job.onProgress(i / n);
  }
  await output.finalize();
  job.onProgress(1);
}

export const fpsLabel = (fps: number) =>
  Math.abs(fps - Math.round(fps)) < 0.001 ? String(Math.round(fps)) : isEn ? fps.toFixed(3) : fps.toFixed(3).replace('.', ',');

/** Run one of the three formats; returns the blob and the file name to save. */
export async function exportFrames(
  format: VideoFormat,
  job: FrameJob,
  baseName: string
): Promise<{ blob: Blob; name: string }> {
  const tag = `${job.width}x${job.height}-${fpsLabel(job.fps).replace(',', '.')}fps`;
  if (format === 'png') {
    const name = `${baseName}-${tag}-png`;
    return { blob: await exportPngSequence(job, name), name: `${name}.zip` };
  }
  if (format === 'webm') return { blob: await exportAlphaWebm(job), name: `${baseName}-${tag}-alpha.webm` };
  return { blob: await exportGreenMp4(job), name: `${baseName}-${tag}-${L('fond-vert', 'green')}.mp4` };
}
