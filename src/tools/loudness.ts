/**
 * ITU-R BS.1770-4 / EBU R128 loudness measurement, 100 % in the browser.
 * K-weighting coefficients are derived for any sample rate (same formulas as libebur128).
 */

export interface LoudnessResult {
  integrated: number; // LUFS
  shortTermMax: number; // LUFS (3 s window)
  momentaryMax: number; // LUFS (400 ms window)
  range: number; // LU (LRA)
  samplePeakDb: number; // dBFS
  truePeakDb: number; // dBTP (4× oversampled, BS.1770 annex 2)
  duration: number; // s
  sampleRate: number;
  channels: number;
  shortTermCurve: Float32Array; // one value every 100 ms (LUFS, -Infinity when silent)
}

function kWeightCoefficients(fs: number) {
  // Stage 1: high shelf (head acoustics)
  let f0 = 1681.974450955533;
  const G = 3.999843853973347;
  let Q = 0.7071752369554196;
  let K = Math.tan((Math.PI * f0) / fs);
  const Vh = Math.pow(10, G / 20);
  const Vb = Math.pow(Vh, 0.4996667741545416);
  let a0 = 1 + K / Q + K * K;
  const b1 = [(Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0];
  const a1 = [(2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0];
  // Stage 2: RLB high-pass
  f0 = 38.13547087602444;
  Q = 0.5003270373238773;
  K = Math.tan((Math.PI * f0) / fs);
  a0 = 1 + K / Q + K * K;
  const b2 = [1, -2, 1];
  const a2 = [(2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0];
  return { b1, a1, b2, a2 };
}

function kWeight(input: Float32Array, fs: number): Float32Array {
  const { b1, a1, b2, a2 } = kWeightCoefficients(fs);
  const out = new Float32Array(input.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0; // stage 1 state
  let u1 = 0, u2 = 0, v1 = 0, v2 = 0; // stage 2 state
  for (let i = 0; i < input.length; i++) {
    const x = input[i];
    const y = b1[0] * x + b1[1] * x1 + b1[2] * x2 - a1[0] * y1 - a1[1] * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    const v = b2[0] * y + b2[1] * u1 + b2[2] * u2 - a2[0] * v1 - a2[1] * v2;
    u2 = u1; u1 = y; v2 = v1; v1 = v;
    out[i] = v;
  }
  return out;
}

/** 4× oversampling interpolator (48-tap windowed sinc, 12 taps per phase). */
const TP_PHASES = 4;
const TP_TAPS = 12;
const TP_FILTER: Float32Array[] = (() => {
  const out: Float32Array[] = [];
  const half = TP_TAPS / 2;
  for (let p = 0; p < TP_PHASES; p++) {
    const f = new Float32Array(TP_TAPS);
    const frac = p / TP_PHASES;
    for (let k = 0; k < TP_TAPS; k++) {
      const x = k - half + 1 - frac;
      const sinc = Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
      const w = 0.5 * (1 + Math.cos((Math.PI * x) / (half + 0.5)));
      f[k] = sinc * w;
    }
    out.push(f);
  }
  return out;
})();

function truePeak(data: Float32Array): number {
  let peak = 0;
  const half = TP_TAPS / 2;
  for (let i = half; i < data.length - half; i++) {
    // Only interpolate around loud samples: inter-sample peaks can't hide in quiet passages
    if (Math.abs(data[i]) < 0.5 && Math.abs(data[i + 1]) < 0.5) {
      const a = Math.abs(data[i]);
      if (a > peak) peak = a;
      continue;
    }
    for (let p = 0; p < TP_PHASES; p++) {
      const f = TP_FILTER[p];
      let s = 0;
      for (let k = 0; k < TP_TAPS; k++) s += data[i - half + 1 + k] * f[k];
      const a = Math.abs(s);
      if (a > peak) peak = a;
    }
  }
  return peak;
}

const toLufs = (meanSquare: number) => (meanSquare > 0 ? -0.691 + 10 * Math.log10(meanSquare) : -Infinity);

export function measureLoudness(buffer: AudioBuffer): LoudnessResult {
  const fs = buffer.sampleRate;
  const channels = Math.min(buffer.numberOfChannels, 5);
  const n = buffer.length;
  const step = Math.round(fs * 0.1); // 100 ms hop
  const nSteps = Math.floor(n / step);

  // Per 100 ms slice: summed (channel-weighted) energy of K-weighted signal
  const sliceEnergy = new Float64Array(nSteps);
  let peak = 0;
  for (let c = 0; c < channels; c++) {
    const raw = buffer.getChannelData(c);
    for (let i = 0; i < raw.length; i++) {
      const a = Math.abs(raw[i]);
      if (a > peak) peak = a;
    }
    const weighted = kWeight(raw, fs);
    const gain = c >= 3 ? 1.41 : 1; // surround channels (5.0 layouts)
    for (let s = 0; s < nSteps; s++) {
      let sum = 0;
      const start = s * step;
      for (let i = start; i < start + step; i++) sum += weighted[i] * weighted[i];
      sliceEnergy[s] += gain * sum;
    }
  }

  const windowMeanSquare = (startSlice: number, slices: number) => {
    let e = 0;
    for (let k = 0; k < slices; k++) e += sliceEnergy[startSlice + k];
    return e / (slices * step);
  };

  // Momentary blocks: 400 ms, 75 % overlap
  const blocks: number[] = [];
  let momentaryMax = -Infinity;
  for (let s = 0; s + 4 <= nSteps; s++) {
    const z = windowMeanSquare(s, 4);
    blocks.push(z);
    momentaryMax = Math.max(momentaryMax, toLufs(z));
  }

  // Integrated (two-stage gating)
  const absGated = blocks.filter((z) => toLufs(z) > -70);
  let integrated = -Infinity;
  if (absGated.length) {
    const meanAbs = absGated.reduce((a, b) => a + b, 0) / absGated.length;
    const relThreshold = toLufs(meanAbs) - 10;
    const relGated = absGated.filter((z) => toLufs(z) > relThreshold);
    if (relGated.length) integrated = toLufs(relGated.reduce((a, b) => a + b, 0) / relGated.length);
  }

  // Short-term (3 s) curve + LRA (EBU Tech 3342)
  const curve = new Float32Array(nSteps);
  const shortTerm: number[] = [];
  let shortTermMax = -Infinity;
  for (let s = 0; s < nSteps; s++) {
    const first = Math.max(0, s - 29);
    const slices = s - first + 1;
    const l = toLufs(windowMeanSquare(first, slices));
    curve[s] = l;
    if (s >= 29) {
      shortTerm.push(l);
      shortTermMax = Math.max(shortTermMax, l);
    }
  }
  if (shortTerm.length === 0) shortTermMax = Math.max(...Array.from(curve));

  let range = 0;
  const stAbs = shortTerm.filter((l) => l > -70);
  if (stAbs.length > 1) {
    const meanEnergy = stAbs.reduce((a, l) => a + Math.pow(10, (l + 0.691) / 10), 0) / stAbs.length;
    const rel = toLufs(meanEnergy) - 20;
    const gated = stAbs.filter((l) => l > rel).sort((a, b) => a - b);
    if (gated.length > 1) {
      const p = (q: number) => gated[Math.min(gated.length - 1, Math.round(q * (gated.length - 1)))];
      range = p(0.95) - p(0.1);
    }
  }

  return {
    integrated,
    shortTermMax,
    momentaryMax,
    range,
    samplePeakDb: peak > 0 ? 20 * Math.log10(peak) : -Infinity,
    truePeakDb: (() => {
      let tp = peak;
      for (let c = 0; c < channels; c++) tp = Math.max(tp, truePeak(buffer.getChannelData(c)));
      return tp > 0 ? 20 * Math.log10(tp) : -Infinity;
    })(),
    duration: buffer.duration,
    sampleRate: fs,
    channels: buffer.numberOfChannels,
    shortTermCurve: curve,
  };
}

export async function decodeAudioFile(file: File): Promise<AudioBuffer> {
  const data = await file.arrayBuffer();
  const ctx = new AudioContext();
  try {
    return await ctx.decodeAudioData(data);
  } finally {
    void ctx.close();
  }
}

/** Encode an AudioBuffer (with gain applied) as a 24-bit PCM WAV. */
export function encodeWav(buffer: AudioBuffer, gainDb: number): Blob {
  const gain = Math.pow(10, gainDb / 20);
  const ch = buffer.numberOfChannels;
  const len = buffer.length;
  const bytesPerSample = 3;
  const dataSize = len * ch * bytesPerSample;
  const out = new ArrayBuffer(44 + dataSize);
  const v = new DataView(out);
  const writeStr = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  v.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, ch, true);
  v.setUint32(24, buffer.sampleRate, true);
  v.setUint32(28, buffer.sampleRate * ch * bytesPerSample, true);
  v.setUint16(32, ch * bytesPerSample, true);
  v.setUint16(34, 24, true);
  writeStr(36, 'data');
  v.setUint32(40, dataSize, true);
  const chans = Array.from({ length: ch }, (_, c) => buffer.getChannelData(c));
  let o = 44;
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < ch; c++) {
      const s = Math.max(-1, Math.min(1, chans[c][i] * gain));
      const int = Math.round(s < 0 ? s * 0x800000 : s * 0x7fffff);
      v.setUint8(o, int & 0xff);
      v.setUint8(o + 1, (int >> 8) & 0xff);
      v.setUint8(o + 2, (int >> 16) & 0xff);
      o += 3;
    }
  }
  return new Blob([out], { type: 'audio/wav' });
}
