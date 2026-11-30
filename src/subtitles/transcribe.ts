import { L, isEn } from '../lib/i18n';
import { wordsFromWhisper, type Word } from './captions';

export type ModelSize = 'tiny' | 'base' | 'small';

export interface TranscribeEvents {
  onDownload?: (loaded: number, total: number) => void;
  onStatus?: (status: 'loading' | 'ready' | 'transcribing', device?: string) => void;
  onWords?: (words: Word[], progress: number) => void;
}

/**
 * Decode any audio/video file to 16 kHz mono PCM (what Whisper expects).
 * Streams the audio track packet by packet so a long interview or a 1 GB rush never has
 * to be loaded (and decoded at 48 kHz stereo) in memory at once. Falls back to the
 * browser's one-shot decoder for formats the demuxer doesn't know.
 */
export async function decodeTo16kMono(
  file: File,
  onProgress?: (p: number) => void
): Promise<Float32Array> {
  try {
    return await streamDecode16k(file, onProgress);
  } catch {
    return decodeWholeFile(file);
  }
}

async function streamDecode16k(file: File, onProgress?: (p: number) => void): Promise<Float32Array> {
  const mb = await import('mediabunny');
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw new Error('no audio track');
    if (!(await track.canDecode())) throw new Error('codec not decodable');
    const duration = await track.computeDuration();
    const RATE = 16000;
    let out = new Float32Array(Math.ceil((duration + 1) * RATE));
    let written = 0;
    // Box-filter resampler: average the source samples that fall into each output sample
    let acc = 0;
    let accN = 0;
    let phase = 0;
    let scratch = new Float32Array(0);
    const sink = new mb.AudioSampleSink(track);
    let lastReport = 0;
    for await (const sample of sink.samples()) {
      const n = sample.numberOfFrames;
      const ch = sample.numberOfChannels;
      const step = RATE / sample.sampleRate;
      if (scratch.length < n) scratch = new Float32Array(n);
      const mono = new Float32Array(n);
      for (let c = 0; c < ch; c++) {
        sample.copyTo(scratch, { planeIndex: c, format: 'f32-planar', frameCount: n });
        for (let i = 0; i < n; i++) mono[i] += scratch[i] / ch;
      }
      // Place this packet at its own timestamp (handles gaps and offsets)
      const startIdx = Math.max(0, Math.round(sample.timestamp * RATE));
      if (accN === 0 && startIdx > written) written = startIdx;
      for (let i = 0; i < n; i++) {
        acc += mono[i];
        accN++;
        phase += step;
        if (phase >= 1) {
          phase -= 1;
          if (written >= out.length) {
            const bigger = new Float32Array(Math.ceil(out.length * 1.25) + RATE);
            bigger.set(out);
            out = bigger;
          }
          out[written++] = acc / accN;
          acc = 0;
          accN = 0;
        }
      }
      sample.close();
      if (onProgress && duration > 0 && sample.timestamp - lastReport > 2) {
        lastReport = sample.timestamp;
        onProgress(Math.min(1, sample.timestamp / duration));
      }
    }
    if (written === 0) throw new Error('empty');
    return out.subarray(0, written).slice();
  } finally {
    input.dispose();
  }
}

async function decodeWholeFile(file: File): Promise<Float32Array> {
  const data = await file.arrayBuffer();
  const ctx = new AudioContext({ sampleRate: 16000 });
  try {
    const buf = await ctx.decodeAudioData(data);
    if (buf.numberOfChannels === 1) return buf.getChannelData(0).slice();
    const out = new Float32Array(buf.length);
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const ch = buf.getChannelData(c);
      for (let i = 0; i < ch.length; i++) out[i] += ch[i] / buf.numberOfChannels;
    }
    return out;
  } finally {
    void ctx.close();
  }
}

let worker: Worker | null = null;
const getWorker = () => {
  if (!worker) {
    worker = new Worker(new URL('./whisper.worker.ts', import.meta.url), { type: 'module' });
  }
  return worker;
};

/** Transcribe with word timestamps. Resolves with all words once done. */
export function transcribe(
  audio: Float32Array,
  model: ModelSize,
  language: string | null,
  events: TranscribeEvents
): { promise: Promise<Word[]>; cancel: () => void } {
  const w = getWorker();
  const all: Word[] = [];
  let cancel = () => {};
  const promise = new Promise<Word[]>((resolve, reject) => {
    const onMessage = (e: MessageEvent) => {
      const m = e.data;
      if (m.type === 'download') events.onDownload?.(m.loaded, m.total);
      else if (m.type === 'status') events.onStatus?.(m.status, m.device);
      else if (m.type === 'segment') {
        const words = wordsFromWhisper(m.chunks, m.offset);
        all.push(...words);
        events.onWords?.(words, m.progress);
      } else if (m.type === 'done') {
        w.removeEventListener('message', onMessage);
        resolve(all);
      } else if (m.type === 'error') {
        w.removeEventListener('message', onMessage);
        reject(new Error(isEn ? 'Could not load or run the transcription model.' : m.message));
      }
    };
    w.addEventListener('message', onMessage);
    cancel = () => {
      w.removeEventListener('message', onMessage);
      worker?.terminate();
      worker = null;
      reject(new Error(L('Transcription annulée', 'Transcription canceled')));
    };
    // Transfer (not copy) the buffer: an hour of 16 kHz audio is ~230 MB
    w.postMessage({ type: 'transcribe', audio, model, language }, [audio.buffer]);
  });
  return { promise, cancel };
}
