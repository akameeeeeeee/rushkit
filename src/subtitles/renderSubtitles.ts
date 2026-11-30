import { L } from '../lib/i18n';
import { activeCaption, captionStart, type Caption, type CaptionTiming } from './captions';

export type SubtitlePreset = 'viral' | 'karaoke' | 'bubble' | 'minimal' | 'cinema';

export interface SubtitleStyle {
  preset: SubtitlePreset;
  accent: string;
  size: number; // 0.6 – 1.6
  position: number; // vertical centre, fraction of height (0.1 – 0.9)
  uppercase: boolean;
  /** Minimum duration and gap between captions (from the subtitling rules). */
  timing?: CaptionTiming;
}

export const SUBTITLE_PRESETS: ReadonlyArray<{
  id: SubtitlePreset;
  label: string;
  hint: string;
  defaults: Partial<SubtitleStyle>;
}> = [
  { id: 'viral', label: 'Viral', hint: L('Gros, contouré, mot actif en couleur', 'Big, outlined, active word in color'), defaults: { uppercase: true, accent: '#FFE600' } },
  { id: 'karaoke', label: L('Karaoké', 'Karaoke'), hint: L('Les mots se remplissent au rythme de la voix', 'Words fill in with the voice'), defaults: { uppercase: false, accent: '#34C759' } },
  { id: 'bubble', label: L('Bulle', 'Bubble'), hint: L('Cartouche sombre et mot surligné', 'Dark box with highlighted word'), defaults: { uppercase: false, accent: '#0A84FF' } },
  { id: 'minimal', label: 'Apple', hint: L('Sobre, les mots apparaissent un à un', 'Clean, words appear one by one'), defaults: { uppercase: false, accent: '#FFFFFF' } },
  { id: 'cinema', label: L('Cinéma', 'Cinema'), hint: L('Sous-titres classiques, ligne complète', 'Classic subtitles, full line'), defaults: { uppercase: false, accent: '#FFFFFF' } },
];

export const DEFAULT_SUBTITLE_STYLE: SubtitleStyle = {
  preset: 'viral',
  accent: '#FFE600',
  size: 1,
  position: 0.72,
  uppercase: true,
};

const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const ease = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const pop = (t: number) => {
  const c = clamp(t, 0, 1);
  if (c <= 0 || c >= 1) return c;
  return (1 - Math.exp(-8 * c) * Math.cos(11 * c)) / (1 - Math.exp(-8) * Math.cos(11));
};

function luminance(hex: string): number {
  const h = hex.replace('#', '').padEnd(6, '0');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}

const WEIGHT: Record<SubtitlePreset, number> = {
  viral: 900,
  karaoke: 800,
  bubble: 700,
  minimal: 600,
  cinema: 500,
};

/** Draw the caption active at time t. The canvas is cleared by the caller. */
export function drawSubtitles(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  w: number,
  h: number,
  captions: Caption[],
  t: number,
  style: SubtitleStyle
): void {
  const cap = activeCaption(captions, t, style.timing);
  if (!cap) return;
  const c2d = ctx as CanvasRenderingContext2D;
  const preset = style.preset;
  const base = Math.min(w, h) * (preset === 'cinema' ? 0.048 : 0.068) * style.size;
  const fs = Math.round(base);
  const upper = style.uppercase && preset !== 'cinema';
  const words = cap.words.map((wd) => ({ ...wd, label: upper ? wd.text.toUpperCase() : wd.text }));

  c2d.save();
  c2d.font = `${WEIGHT[preset]} ${fs}px ${FONT}`;
  c2d.textBaseline = 'middle';
  c2d.textAlign = 'left';
  c2d.lineJoin = 'round';

  // Layout: wrap into lines within 84 % of the width
  // Word gap = a real space + room for the outline (thick strokes would otherwise eat the gap)
  const outline = preset === 'viral' ? fs * 0.17 : preset === 'karaoke' ? fs * 0.12 : 0;
  const space = Math.max(c2d.measureText(' ').width, fs * 0.3) + outline;
  const maxW = w * 0.84;
  type Placed = (typeof words)[number] & { x: number; width: number; line: number };
  const placed: Placed[] = [];
  const lineWidths: number[] = [0];
  let line = 0;
  for (const wd of words) {
    const width = c2d.measureText(wd.label).width;
    if (lineWidths[line] > 0 && lineWidths[line] + space + width > maxW) {
      line++;
      lineWidths[line] = 0;
    }
    const x = lineWidths[line] + (lineWidths[line] > 0 ? space : 0);
    placed.push({ ...wd, x, width, line });
    lineWidths[line] = x + width;
  }
  const lineH = fs * (preset === 'cinema' ? 1.25 : 1.18);
  const blockH = lineWidths.length * lineH;
  const cy = h * clamp(style.position, 0.08, 0.92);
  const top = cy - blockH / 2;
  const lineX = (l: number) => (w - lineWidths[l]) / 2;
  const centreY = (l: number) => top + l * lineH + lineH / 2;

  // Whole-caption entrance
  const enter = clamp((t - captionStart(cap)) / 0.12, 0, 1);

  if (preset === 'bubble') {
    const padX = fs * 0.55;
    const padY = fs * 0.32;
    const bw = Math.max(...lineWidths) + padX * 2;
    c2d.save();
    c2d.globalAlpha *= ease(enter);
    rr(c2d, (w - bw) / 2, top - padY, bw, blockH + padY * 2, fs * 0.42);
    c2d.fillStyle = 'rgba(16,16,20,0.72)';
    c2d.fill();
    c2d.restore();
  }

  for (const p of placed) {
    const spoken = t >= p.start;
    const active = t >= p.start && t < p.end;
    const x = lineX(p.line) + p.x;
    const y = centreY(p.line);
    c2d.save();

    if (preset === 'viral') {
      // Gentle pop on the active word, capped so it never touches its neighbours
      const grow = Math.min(0.08, (space * 0.8) / Math.max(1, p.width));
      const s = active ? 1 + grow * pop((t - p.start) / 0.18) : 1;
      const k = 0.88 + 0.12 * pop(enter);
      c2d.translate(x + p.width / 2, y);
      c2d.scale(s * k, s * k);
      c2d.lineWidth = fs * 0.17;
      c2d.strokeStyle = '#000000';
      c2d.strokeText(p.label, -p.width / 2, 0);
      c2d.fillStyle = active ? style.accent : '#FFFFFF';
      c2d.shadowColor = 'rgba(0,0,0,0.35)';
      c2d.shadowBlur = fs * 0.2;
      c2d.fillText(p.label, -p.width / 2, 0);
    } else if (preset === 'karaoke') {
      c2d.globalAlpha *= ease(enter);
      c2d.lineWidth = fs * 0.12;
      c2d.strokeStyle = 'rgba(0,0,0,0.85)';
      c2d.strokeText(p.label, x, y);
      c2d.fillStyle = '#FFFFFF';
      c2d.fillText(p.label, x, y);
      const fill = clamp((t - p.start) / Math.max(0.05, p.end - p.start), 0, 1);
      if (fill > 0) {
        c2d.beginPath();
        c2d.rect(x - 2, y - fs, p.width * fill + 2, fs * 2);
        c2d.clip();
        c2d.fillStyle = style.accent;
        c2d.fillText(p.label, x, y);
      }
    } else if (preset === 'bubble') {
      c2d.globalAlpha *= ease(enter);
      if (active) {
        const padX = fs * 0.16;
        const a = pop((t - p.start) / 0.15);
        c2d.save();
        c2d.translate(x + p.width / 2, y);
        c2d.scale(0.85 + 0.15 * a, 0.85 + 0.15 * a);
        rr(c2d, -p.width / 2 - padX, -fs * 0.62, p.width + padX * 2, fs * 1.24, fs * 0.28);
        c2d.fillStyle = style.accent;
        c2d.fill();
        c2d.restore();
      }
      c2d.fillStyle = active ? (luminance(style.accent) > 0.6 ? '#111111' : '#FFFFFF') : spoken ? '#FFFFFF' : 'rgba(255,255,255,0.6)';
      c2d.fillText(p.label, x, y);
    } else if (preset === 'minimal') {
      if (!spoken) {
        c2d.restore();
        continue;
      }
      const a = ease((t - p.start) / 0.18);
      c2d.globalAlpha *= a;
      c2d.shadowColor = 'rgba(0,0,0,0.55)';
      c2d.shadowBlur = fs * 0.35;
      c2d.shadowOffsetY = fs * 0.04;
      c2d.fillStyle = style.accent;
      c2d.fillText(p.label, x, y + (1 - a) * fs * 0.25);
    } else {
      // cinema
      c2d.globalAlpha *= ease(enter);
      c2d.shadowColor = 'rgba(0,0,0,0.9)';
      c2d.shadowBlur = fs * 0.22;
      c2d.lineWidth = fs * 0.06;
      c2d.strokeStyle = 'rgba(0,0,0,0.6)';
      c2d.strokeText(p.label, x, y);
      c2d.fillStyle = style.accent;
      c2d.fillText(p.label, x, y);
    }
    c2d.restore();
  }
  c2d.restore();
}
