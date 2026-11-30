import { L } from '../lib/i18n';
/** Word-level subtitle model: transcription words → readable captions → SRT. */

export interface Word {
  text: string;
  start: number; // s
  end: number; // s
}

export interface Caption {
  id: string;
  words: Word[];
}

export interface GroupingOptions {
  maxWords: number;
  maxChars: number;
}

/** Timing rules applied when a caption is shown (preview, burn-in and .srt). */
export interface CaptionTiming {
  /** Shortest time a caption stays on screen (s). */
  minDuration: number;
  /** Blank gap kept before the next caption (s), so the eye sees the change. */
  gap: number;
}

/** Subtitling rules, as set by broadcasters and streaming platforms. */
export interface SubtitleRules extends CaptionTiming {
  maxWords: number;
  maxCharsPerLine: number;
  maxLines: 1 | 2;
  /** Reading speed above which a caption is flagged (characters per second). */
  maxCps: number;
}

export const RULE_PRESETS: Array<{ id: string; label: string; hint: string; rules: SubtitleRules }> = [
  {
    id: 'social',
    label: L('Réseaux sociaux', 'Social media'),
    hint: L('1 ligne courte, mots qui claquent', 'One short punchy line'),
    rules: { maxWords: 3, maxCharsPerLine: 20, maxLines: 1, minDuration: 0.3, gap: 0, maxCps: 20 },
  },
  {
    id: 'youtube',
    label: 'YouTube',
    hint: L('Phrases courtes et lisibles', 'Short, readable lines'),
    rules: { maxWords: 7, maxCharsPerLine: 32, maxLines: 1, minDuration: 0.7, gap: 0.04, maxCps: 18 },
  },
  {
    id: 'broadcast',
    label: 'TV / Netflix',
    hint: L('42 car./ligne, 2 lignes, 17 car./s', '42 chars/line, 2 lines, 17 cps'),
    rules: { maxWords: 14, maxCharsPerLine: 42, maxLines: 2, minDuration: 0.83, gap: 0.083, maxCps: 17 },
  },
];

export const DEFAULT_RULES: SubtitleRules = RULE_PRESETS[0].rules;

export const DEFAULT_TIMING: CaptionTiming = { minDuration: 0.3, gap: 0 };

/** Captions from words, following the rules' word and character limits. */
export const groupWithRules = (words: Word[], rules: SubtitleRules): Caption[] =>
  groupWords(words, { maxWords: rules.maxWords, maxChars: rules.maxCharsPerLine * rules.maxLines });

/** On-screen window [start, end] of every caption, with hold, minimum duration and gap. */
export function captionWindows(caps: Caption[], timing: CaptionTiming = DEFAULT_TIMING): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < caps.length; i++) {
    const c = caps[i];
    if (!c.words.length) {
      out.push([0, 0]);
      continue;
    }
    const start = captionStart(c);
    let end = Math.max(captionEnd(c) + 0.4, start + timing.minDuration);
    let j = i + 1;
    while (j < caps.length && !caps[j].words.length) j++;
    if (j < caps.length) end = Math.min(end, captionStart(caps[j]) - timing.gap);
    out.push([start, Math.max(end, start + 0.1)]);
  }
  return out;
}

/** Characters per second of a caption over its on-screen window. */
export const readingSpeed = (c: Caption, win: [number, number]) =>
  captionText(c).length / Math.max(0.1, win[1] - win[0]);

/** Break a caption into at most maxLines lines, as balanced as possible. */
export function splitLines(text: string, maxCharsPerLine: number, maxLines: number): string {
  if (maxLines < 2 || text.length <= maxCharsPerLine) return text;
  const words = text.split(' ');
  let best = text;
  let bestScore = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ');
    const b = words.slice(i).join(' ');
    // Balanced lines first, then a slightly shorter top line (pyramid shape)
    const score = Math.max(a.length, b.length) * 2 + (a.length > b.length ? 1 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = `${a}\n${b}`;
    }
  }
  return best;
}

let idCounter = 0;
export const newId = () => `c${Date.now().toString(36)}${(idCounter++).toString(36)}`;

export const captionStart = (c: Caption) => c.words[0]?.start ?? 0;
export const captionEnd = (c: Caption) => c.words[c.words.length - 1]?.end ?? 0;
export const captionText = (c: Caption) => c.words.map((w) => w.text).join(' ');

/** Clean raw Whisper chunks ({ text, timestamp: [start, end] }) into words. */
export function wordsFromWhisper(
  chunks: Array<{ text: string; timestamp: [number, number | null] }>,
  offset = 0
): Word[] {
  const words: Word[] = [];
  for (const ch of chunks) {
    const text = ch.text.trim();
    if (!text) continue;
    const start = (ch.timestamp[0] ?? 0) + offset;
    const end = (ch.timestamp[1] ?? ch.timestamp[0] + 0.3) + offset;
    // Whisper sometimes returns punctuation as its own token: glue it to the previous word
    if (/^[.,;:!?…»)\]]+$/.test(text) && words.length) {
      const prev = words[words.length - 1];
      prev.text += text;
      prev.end = Math.max(prev.end, end);
      continue;
    }
    words.push({ text, start, end: Math.max(end, start + 0.05) });
  }
  return words;
}

/** Group words into captions: word/char limits, pauses and sentence ends start a new caption. */
export function groupWords(words: Word[], opts: GroupingOptions): Caption[] {
  const caps: Caption[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (cur.length) caps.push({ id: newId(), words: cur });
    cur = [];
  };
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const prev = cur[cur.length - 1];
    const chars = cur.reduce((n, x) => n + x.text.length + 1, 0) + w.text.length;
    if (
      cur.length &&
      (cur.length >= opts.maxWords ||
        chars > opts.maxChars ||
        (prev && w.start - prev.end > 0.7) ||
        (prev && /[.?!…]["»)]?$/.test(prev.text)))
    ) {
      flush();
    }
    cur.push({ ...w });
  }
  flush();
  return caps;
}

/** Flatten captions back to words (to regroup with other limits). */
export const flattenWords = (caps: Caption[]): Word[] => caps.flatMap((c) => c.words);

/** Replace a caption's text, keeping timings when the word count is unchanged. */
export function retextCaption(c: Caption, text: string): Caption {
  const tokens = text.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return { ...c, words: [] };
  if (tokens.length === c.words.length) {
    return { ...c, words: c.words.map((w, i) => ({ ...w, text: tokens[i] })) };
  }
  return { ...c, words: distribute(tokens, captionStart(c), captionEnd(c)) };
}

/** Spread tokens over [start, end], proportionally to their length. */
export function distribute(tokens: string[], start: number, end: number): Word[] {
  const total = tokens.reduce((n, t) => n + t.length + 1, 0);
  let t = start;
  return tokens.map((text) => {
    const d = ((end - start) * (text.length + 1)) / Math.max(1, total);
    const w = { text, start: t, end: t + d };
    t += d;
    return w;
  });
}

const pad = (n: number, l = 2) => String(n).padStart(l, '0');
export function srtTime(s: number): string {
  const ms = Math.max(0, Math.round(s * 1000));
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const sec = Math.floor((ms % 60_000) / 1000);
  return `${pad(h)}:${pad(m)}:${pad(sec)},${pad(ms % 1000, 3)}`;
}

export function toSrt(caps: Caption[], uppercase = false, rules: SubtitleRules = DEFAULT_RULES): string {
  const kept = caps.filter((c) => c.words.length);
  const wins = captionWindows(kept, rules);
  return (
    kept
      .map((c, i) => {
        const [start, end] = wins[i];
        const text = splitLines(captionText(c), rules.maxCharsPerLine, rules.maxLines);
        return `${i + 1}\n${srtTime(start)} --> ${srtTime(end)}\n${uppercase ? text.toUpperCase() : text}\n`;
      })
      .join('\n') + '\n'
  );
}

/** WebVTT (YouTube, web players). */
export function toVtt(caps: Caption[], uppercase = false, rules: SubtitleRules = DEFAULT_RULES): string {
  return 'WEBVTT\n\n' + toSrt(caps, uppercase, rules).replace(/(\d\d:\d\d:\d\d),(\d\d\d)/g, '$1.$2');
}

/** Parse an .srt (or .vtt) file: each cue's words are timed proportionally. */
export function parseSrt(text: string): Caption[] {
  const caps: Caption[] = [];
  const blocks = text.replace(/\r/g, '').split(/\n\s*\n/);
  const toSec = (t: string) => {
    const m = t.trim().match(/(?:(\d+):)?(\d+):(\d+)[,.](\d+)/);
    if (!m) return NaN;
    return (Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(`0.${m[4]}`));
  };
  for (const b of blocks) {
    const lines = b.split('\n').filter((l) => l.trim());
    const ti = lines.findIndex((l) => l.includes('-->'));
    if (ti < 0) continue;
    const [a, z] = lines[ti].split('-->');
    const start = toSec(a);
    const end = toSec(z);
    const body = lines
      .slice(ti + 1)
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .trim();
    if (!body || Number.isNaN(start) || Number.isNaN(end)) continue;
    caps.push({ id: newId(), words: distribute(body.split(/\s+/), start, end) });
  }
  return caps;
}

/** Caption shown at time t (held briefly after its last word, never overlapping the next). */
export function activeCaption(caps: Caption[], t: number, timing: CaptionTiming = DEFAULT_TIMING): Caption | null {
  const wins = captionWindows(caps, timing);
  for (let i = 0; i < caps.length; i++) {
    if (!caps[i].words.length) continue;
    if (t >= wins[i][0] && t < wins[i][1]) return caps[i];
  }
  return null;
}
