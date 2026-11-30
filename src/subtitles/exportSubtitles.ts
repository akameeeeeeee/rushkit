import { L } from '../lib/i18n';
import type { Caption } from './captions';
import { drawSubtitles, type SubtitleStyle } from './renderSubtitles';
import { exportFrames, type ExportSignal, type VideoFormat } from '../lib/frameExport';

export interface ExportProgress {
  (p: number): void;
}

/** Subtitle overlay as a PNG sequence, alpha WebM or green MP4, at the timeline's frame rate. */
export function exportSubtitleOverlay(
  format: VideoFormat,
  captions: Caption[],
  style: SubtitleStyle,
  opts: { width: number; height: number; fps: number; duration: number; baseName: string },
  onProgress: ExportProgress,
  signal: ExportSignal
): Promise<{ blob: Blob; name: string }> {
  return exportFrames(
    format,
    {
      width: opts.width,
      height: opts.height,
      fps: opts.fps,
      duration: opts.duration,
      signal,
      onProgress,
      draw: (ctx, w, h, t) => drawSubtitles(ctx, w, h, captions, t, style),
    },
    `${opts.baseName}-${L('sous-titres', 'subtitles')}`
  );
}

/**
 * Ask where to save a large file before rendering it, so the result is written straight
 * to disk instead of being held in memory (Chrome/Edge). Must be called from a click.
 */
export async function pickSaveFile(suggestedName: string): Promise<FileSystemWritableFileStream | null> {
  const picker = (window as unknown as {
    showSaveFilePicker?: (o: unknown) => Promise<FileSystemFileHandle>;
  }).showSaveFilePicker;
  if (!picker) return null;
  try {
    const handle = await picker({
      suggestedName,
      types: [{ description: L('Vidéo MP4', 'MP4 video'), accept: { 'video/mp4': ['.mp4'] } }],
    });
    return await handle.createWritable();
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw new Error(L('Export annulé', 'Export canceled'));
    return null;
  }
}

/**
 * Burn the subtitles into the user's video (.mp4), keeping the original audio.
 * With a writable file, the MP4 is streamed to disk; otherwise it's built in memory.
 */
export async function exportBurnedMp4(
  file: File,
  captions: Caption[],
  style: SubtitleStyle,
  onProgress: ExportProgress,
  signal: ExportSignal,
  writable: FileSystemWritableFileStream | null = null
): Promise<Blob | null> {
  const mb = await import('mediabunny');
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new Error(L('Aucune piste vidéo dans ce fichier.', 'No video track in this file.'));
  if (!(await track.canDecode())) {
    throw new Error(
      L('Ce navigateur ne sait pas lire le codec de cette vidéo (ProRes, DNxHR, HEVC 10 bits…). Exportez un proxy H.264 depuis votre logiciel.', 'This browser cannot read this video’s codec (ProRes, DNxHR, HEVC 10-bit…). Export an H.264 proxy from your editor.')
    );
  }
  const width = await track.getDisplayWidth();
  const height = await track.getDisplayHeight();
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error(L('Canvas indisponible', 'Canvas unavailable'));

  const target = writable ? new mb.StreamTarget(writable, { chunked: true }) : new mb.BufferTarget();
  const output = new mb.Output({
    format: new mb.Mp4OutputFormat({ fastStart: writable ? false : 'in-memory' }),
    target,
  });
  const codec = await mb.getFirstEncodableVideoCodec(['avc', 'hevc', 'av1'], { width, height });
  if (!codec) throw new Error(L('Aucun encodeur MP4 disponible dans ce navigateur.', 'No MP4 encoder available in this browser.'));

  const conversion = await mb.Conversion.init({
    input,
    output,
    video: {
      codec,
      quality: mb.QUALITY_HIGH,
      forceTranscode: true,
      processedWidth: width,
      processedHeight: height,
      process: (sample) => {
        sample.draw(ctx, 0, 0, width, height);
        drawSubtitles(ctx, width, height, captions, sample.timestamp, style);
        return canvas;
      },
    },
    audio: { codec: 'aac' },
  });
  if (!conversion.isValid) throw new Error(L('Impossible de traiter cette vidéo.', 'Could not process this video.'));
  conversion.onProgress = (p) => {
    onProgress(p);
    if (signal.canceled) void conversion.cancel();
  };
  await conversion.execute();
  input.dispose();
  if (signal.canceled) throw new Error(L('Export annulé', 'Export canceled'));
  if (writable) return null; // already on disk (the stream is closed by mediabunny)
  const buf = (target as InstanceType<typeof mb.BufferTarget>).buffer;
  if (!buf) throw new Error(L('Export vide', 'Empty export'));
  return new Blob([buf], { type: 'video/mp4' });
}
