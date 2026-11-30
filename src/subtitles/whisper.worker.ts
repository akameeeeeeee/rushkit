/// <reference lib="webworker" />
/* Local speech-to-text with Whisper (transformers.js). Runs off the main thread.
   Models are downloaded once from Hugging Face, then cached by the browser. */
import { pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers';

type ModelSize = 'tiny' | 'base' | 'small';

interface TranscribeMsg {
  type: 'transcribe';
  audio: Float32Array; // 16 kHz mono
  model: ModelSize;
  language: string | null;
}

const ctx = self as unknown as DedicatedWorkerGlobalScope;
let asr: AutomaticSpeechRecognitionPipeline | null = null;
let loadedKey = '';

async function hasWebGpu(): Promise<{ ok: boolean; f16: boolean }> {
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter: () => Promise<{ features: Set<string> } | null> } }).gpu;
    if (!gpu) return { ok: false, f16: false };
    const adapter = await gpu.requestAdapter();
    return { ok: !!adapter, f16: !!adapter?.features.has('shader-f16') };
  } catch {
    return { ok: false, f16: false };
  }
}

async function load(model: ModelSize) {
  const gpu = await hasWebGpu();
  const key = `${model}-${gpu.ok}`;
  if (asr && loadedKey === key) return;
  const id = `onnx-community/whisper-${model}_timestamped`;
  const progress_callback = (p: { status: string; file?: string; progress?: number; loaded?: number; total?: number }) => {
    if (p.status === 'progress' && p.file?.endsWith('.onnx')) {
      ctx.postMessage({ type: 'download', file: p.file, loaded: p.loaded ?? 0, total: p.total ?? 0 });
    }
  };
  const attempts = gpu.ok
    ? [
        {
          device: 'webgpu' as const,
          dtype: {
            encoder_model: model === 'small' ? (gpu.f16 ? 'fp16' : 'q4') : 'fp32',
            decoder_model_merged: 'q4',
          },
        },
        { device: 'wasm' as const, dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' } },
      ]
    : [{ device: 'wasm' as const, dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' } }];

  let lastErr: unknown = null;
  for (const a of attempts) {
    try {
      ctx.postMessage({ type: 'status', status: 'loading', device: a.device });
      asr = (await pipeline('automatic-speech-recognition', id, {
        device: a.device,
        dtype: a.dtype as never,
        progress_callback,
      })) as AutomaticSpeechRecognitionPipeline;
      loadedKey = key;
      ctx.postMessage({ type: 'status', status: 'ready', device: a.device });
      return;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr ?? new Error('Impossible de charger le modèle');
}

/** Split long audio at the quietest point between 22 s and 30 s so no word is cut in half. */
function splitAtSilences(audio: Float32Array, sr = 16000): Array<{ start: number; end: number }> {
  const out: Array<{ start: number; end: number }> = [];
  const win = Math.round(sr * 0.05);
  let pos = 0;
  while (pos < audio.length) {
    const hardEnd = pos + sr * 30;
    if (hardEnd >= audio.length) {
      out.push({ start: pos, end: audio.length });
      break;
    }
    let best = hardEnd;
    let bestE = Infinity;
    for (let i = pos + sr * 22; i + win < hardEnd; i += win) {
      let e = 0;
      for (let k = i; k < i + win; k++) e += audio[k] * audio[k];
      if (e < bestE) {
        bestE = e;
        best = i + Math.floor(win / 2);
      }
    }
    out.push({ start: pos, end: best });
    pos = best;
  }
  return out;
}

ctx.onmessage = async (e: MessageEvent<TranscribeMsg>) => {
  const msg = e.data;
  if (msg.type !== 'transcribe') return;
  try {
    await load(msg.model);
    if (!asr) throw new Error('Modèle indisponible');
    const segments = splitAtSilences(msg.audio);
    const total = msg.audio.length;
    ctx.postMessage({ type: 'status', status: 'transcribing' });
    for (const seg of segments) {
      const slice = msg.audio.subarray(seg.start, seg.end);
      const out = (await asr(slice, {
        return_timestamps: 'word',
        ...(msg.language ? { language: msg.language, task: 'transcribe' } : {}),
      })) as { chunks?: Array<{ text: string; timestamp: [number, number | null] }> };
      ctx.postMessage({
        type: 'segment',
        offset: seg.start / 16000,
        chunks: out.chunks ?? [],
        progress: seg.end / total,
      });
    }
    ctx.postMessage({ type: 'done' });
  } catch (err) {
    ctx.postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
