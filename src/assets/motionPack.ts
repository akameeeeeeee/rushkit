import type { AssetConfig } from './types';

/* RushKit "Habillage & Motion" pack: kinetic title, chapter bar, countdown, quote, light leaks.
   Everything is drawn in the same 1920×1080 logical space as the other assets. */

const W = 1920;
const H = 1080;
const FONT_SANS =
  '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const FONT_SERIF = 'Georgia, "New York", "Iowan Old Style", "Times New Roman", serif';

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const invLerp = (a: number, b: number, v: number) =>
  Math.abs(b - a) < 1e-6 ? (v >= b ? 1 : 0) : clamp((v - a) / (b - a), 0, 1);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeOutQuint = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 5);
const easeInOutCubic = (t: number) => {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};
const spring = (t: number) => {
  const c = clamp(t, 0, 1);
  if (c <= 0) return 0;
  if (c >= 1) return 1;
  return (1 - Math.exp(-7 * c) * Math.cos(10 * c)) / (1 - Math.exp(-7) * Math.cos(10));
};

function hexToRgb(hex: string) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0');
  return {
    r: parseInt(full.slice(0, 2), 16) || 0,
    g: parseInt(full.slice(2, 4), 16) || 0,
    b: parseInt(full.slice(4, 6), 16) || 0,
  };
}
const rgba = (hex: string, a: number) => {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamp(a, 0, 1)})`;
};

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

const ink = (config: AssetConfig) => (config.theme === 'dark' ? '#F5F5F7' : '#1D1D1F');
const inkSoft = (config: AssetConfig) =>
  config.theme === 'dark' ? 'rgba(245,245,247,0.62)' : 'rgba(29,29,31,0.58)';

/** Split "Un *mot* clé" into words, flagging the ones wrapped in asterisks as highlighted. */
function parseWords(text: string): Array<{ word: string; hi: boolean }> {
  const out: Array<{ word: string; hi: boolean }> = [];
  let hi = false;
  for (const raw of text.split(/\s+/).filter(Boolean)) {
    let w = raw;
    let startHi: boolean = hi;
    if (w.startsWith('*')) {
      startHi = true;
      w = w.slice(1);
    }
    let endHi: boolean = startHi;
    // Closing asterisk, possibly followed by punctuation: "images*." → "images."
    const close = w.match(/^(.*)\*([.,;:!?…»"')\]]*)$/);
    if (close) {
      endHi = false;
      w = close[1] + close[2];
    }
    out.push({ word: w, hi: startHi });
    hi = endHi;
  }
  return out;
}

function layoutLines(
  ctx: CanvasRenderingContext2D,
  words: Array<{ word: string; hi: boolean }>,
  maxW: number
): Array<Array<{ word: string; hi: boolean; x: number; w: number; index: number }>> {
  const space = ctx.measureText(' ').width;
  const lines: Array<Array<{ word: string; hi: boolean; x: number; w: number; index: number }>> = [[]];
  let x = 0;
  words.forEach((wd, index) => {
    const w = ctx.measureText(wd.word).width;
    if (x > 0 && x + w > maxW) {
      lines.push([]);
      x = 0;
    }
    lines[lines.length - 1].push({ ...wd, x, w, index });
    x += w + space;
  });
  return lines;
}

/* ───────────── 1. Titre cinétique ───────────── */
export function renderKineticTitle(ctx: CanvasRenderingContext2D, config: AssetConfig, t: number, duration: number) {
  const d = config.kineticTitle;
  const accent = config.accentColor || '#0071E3';
  const words = parseWords(d.text || ' ');

  if (d.style === 'impact') {
    // One word at a time, punchy scale-in — promo / trailer style
    const per = Math.max(0.18, (duration * 0.82) / Math.max(1, words.length));
    const i = Math.min(words.length - 1, Math.floor(t / per));
    const local = (t - i * per) / per;
    const wd = words[i];
    const size = 230;
    ctx.save();
    ctx.font = `800 ${size}px ${FONT_SANS}`;
    let s = size;
    while (ctx.measureText(wd.word.toUpperCase()).width > W * 0.86 && s > 60) {
      s -= 10;
      ctx.font = `800 ${s}px ${FONT_SANS}`;
    }
    const k = lerp(1.35, 1, easeOutQuint(invLerp(0, 0.35, local)));
    ctx.translate(W / 2, H / 2);
    ctx.scale(k, k);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha *= clamp(invLerp(0, 0.12, local), 0, 1);
    ctx.fillStyle = wd.hi ? accent : ink(config);
    ctx.fillText(wd.word.toUpperCase(), 0, 0);
    ctx.restore();
    return;
  }

  const size = 112;
  ctx.font = `700 ${size}px ${FONT_SANS}`;
  const lines = layoutLines(ctx, words, 1500);
  const lineH = size * 1.12;
  const blockH = lines.length * lineH + (d.subtitle ? 90 : 0);
  const top = (H - blockH) / 2;
  const perWord = Math.min(0.12, (duration * 0.4) / Math.max(1, words.length));

  lines.forEach((line, li) => {
    const lineW = line.length ? line[line.length - 1].x + line[line.length - 1].w : 0;
    const x0 = (W - lineW) / 2;
    const baseY = top + li * lineH;
    ctx.save();
    if (d.style === 'reveal') {
      // Masked slide-up per line
      ctx.beginPath();
      ctx.rect(0, baseY - 10, W, lineH + 20);
      ctx.clip();
    }
    for (const wd of line) {
      const start = 0.1 + wd.index * perWord;
      const p = d.style === 'reveal' ? easeOutQuint(invLerp(start, start + 0.7, t)) : spring(invLerp(start, start + 0.55, t));
      if (p <= 0) continue;
      ctx.save();
      ctx.font = `700 ${size}px ${FONT_SANS}`;
      ctx.textBaseline = 'top';
      ctx.fillStyle = wd.hi ? accent : ink(config);
      if (d.style === 'reveal') {
        ctx.fillText(wd.word, x0 + wd.x, baseY + lerp(lineH, 0, p));
      } else {
        const cx = x0 + wd.x + wd.w / 2;
        const cy = baseY + lineH / 2;
        ctx.translate(cx, cy);
        ctx.scale(lerp(0.6, 1, p), lerp(0.6, 1, p));
        ctx.globalAlpha *= clamp(invLerp(0, 0.35, p), 0, 1);
        ctx.fillText(wd.word, -wd.w / 2, -lineH / 2 + 4);
      }
      // Highlighted words get an accent underline that draws in
      if (wd.hi) {
        const u = easeOutCubic(invLerp(start + 0.35, start + 0.9, t));
        ctx.restore();
        ctx.save();
        ctx.fillStyle = rgba(accent, 0.9);
        roundRect(ctx, x0 + wd.x, baseY + size + 6, wd.w * u, 10, 5);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  });

  if (d.subtitle) {
    const p = easeOutCubic(invLerp(0.35 + words.length * perWord, 0.95 + words.length * perWord, t));
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.font = `500 40px ${FONT_SANS}`;
    ctx.fillStyle = inkSoft(config);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(d.subtitle, W / 2, top + lines.length * lineH + 40 + lerp(18, 0, p));
    ctx.restore();
  }
}

/* ───────────── 2. Barre de chapitres ───────────── */
export function renderChapterBar(ctx: CanvasRenderingContext2D, config: AssetConfig, t: number, duration: number) {
  const d = config.chapterBar;
  const accent = config.accentColor || '#0071E3';
  const chapters = d.chapters.filter((c) => c.trim()).slice(0, 8);
  const n = Math.max(1, chapters.length);
  const current = clamp(d.current, 0, n - 1);
  const barW = 1600;
  const x0 = (W - barW) / 2;
  const y = 960;
  const gap = 10;
  const segW = (barW - gap * (n - 1)) / n;
  const enter = easeOutCubic(invLerp(0, 0.5, t));
  const fill = easeInOutCubic(invLerp(0.4, duration * 0.85, t));
  const dark = config.theme === 'dark';

  ctx.save();
  ctx.globalAlpha *= enter;
  ctx.translate(0, lerp(30, 0, enter));

  for (let i = 0; i < n; i++) {
    const sx = x0 + i * (segW + gap);
    roundRect(ctx, sx, y, segW, 12, 6);
    ctx.fillStyle = dark ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.12)';
    ctx.fill();
    const f = i < current ? 1 : i === current ? fill : 0;
    if (f > 0) {
      roundRect(ctx, sx, y, Math.max(12, segW * f), 12, 6);
      ctx.fillStyle = i === current ? accent : dark ? 'rgba(255,255,255,0.85)' : 'rgba(29,29,31,0.75)';
      ctx.fill();
    }
    if (i === current && f > 0) {
      ctx.beginPath();
      ctx.arc(sx + segW * f, y + 6, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = 'rgba(0,0,0,0.3)';
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  // Current chapter label pill
  const label = `${d.prefix ? `${d.prefix} ${current + 1}` : ''}${d.prefix ? ' · ' : ''}${chapters[current] ?? ''}`;
  ctx.font = `600 34px ${FONT_SANS}`;
  const lw = ctx.measureText(label).width;
  const pillP = spring(invLerp(0.15, 0.75, t));
  const px = x0 + current * (segW + gap);
  const py = y - 84;
  ctx.save();
  ctx.translate(px, py + 30);
  ctx.scale(lerp(0.85, 1, pillP), lerp(0.85, 1, pillP));
  ctx.globalAlpha *= clamp(pillP, 0, 1);
  roundRect(ctx, 0, -30, lw + 48, 60, 30);
  ctx.fillStyle = dark ? 'rgba(28,28,32,0.92)' : 'rgba(255,255,255,0.96)';
  ctx.shadowColor = 'rgba(0,0,0,0.25)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = ink(config);
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 24, 1);
  ctx.restore();
  ctx.restore();
}

/* ───────────── 3. Compte à rebours ───────────── */
export function renderCountdown(ctx: CanvasRenderingContext2D, config: AssetConfig, t: number, duration: number) {
  const d = config.countdown;
  const accent = config.accentColor || '#0071E3';
  const from = clamp(Math.round(d.from), 1, 10);
  const span = (duration * 0.9) / from;
  const step = Math.min(from - 1, Math.floor(t / span));
  const local = clamp((t - step * span) / span, 0, 1);
  const value = from - step;
  const cx = W / 2;
  const cy = H / 2;
  const dark = config.theme === 'dark';

  if (d.style === 'leader') {
    // Classic film-leader: crosshair, rings and sweeping wedge
    ctx.save();
    ctx.globalAlpha *= 0.95;
    ctx.fillStyle = dark ? '#2A2A2E' : '#D8D8DC';
    ctx.beginPath();
    ctx.arc(cx, cy, 330, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 330, -Math.PI / 2, -Math.PI / 2 + local * Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = dark ? '#4A4A50' : '#B8B8BE';
    ctx.fill();
    ctx.strokeStyle = dark ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.75)';
    ctx.lineWidth = 6;
    for (const r of [330, 270]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 420, cy);
    ctx.lineTo(cx + 420, cy);
    ctx.moveTo(cx, cy - 420);
    ctx.lineTo(cx, cy + 420);
    ctx.stroke();
    ctx.font = `700 300px ${FONT_SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = dark ? '#FFFFFF' : '#111111';
    ctx.fillText(String(value), cx, cy + 14);
    ctx.restore();
  } else {
    // Apple ring: depleting arc + springy number
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 22;
    ctx.strokeStyle = dark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.08)';
    ctx.beginPath();
    ctx.arc(cx, cy, 250, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.shadowColor = rgba(accent, 0.5);
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.arc(cx, cy, 250, -Math.PI / 2, -Math.PI / 2 + (1 - local) * Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    const pop = spring(invLerp(0, 0.45, local));
    ctx.translate(cx, cy);
    ctx.scale(lerp(0.6, 1, pop), lerp(0.6, 1, pop));
    ctx.globalAlpha *= clamp(invLerp(0, 0.2, local), 0, 1);
    ctx.font = `700 250px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = ink(config);
    ctx.fillText(String(value), 0, 12);
    ctx.restore();
  }

  if (d.label) {
    ctx.save();
    ctx.font = `600 40px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = inkSoft(config);
    ctx.globalAlpha *= easeOutCubic(invLerp(0, 0.5, t));
    ctx.fillText(d.label.toUpperCase(), cx, cy + (d.style === 'leader' ? 400 : 320));
    ctx.restore();
  }
}

/* ───────────── 4. Citation ───────────── */
export function renderQuote(ctx: CanvasRenderingContext2D, config: AssetConfig, t: number, duration: number) {
  const d = config.quote;
  const accent = config.accentColor || '#0071E3';
  const words = parseWords(d.text || ' ');
  const size = 68;
  ctx.font = `500 ${size}px ${FONT_SERIF}`;
  const lines = layoutLines(ctx, words, 1260);
  const lineH = size * 1.32;
  const blockH = lines.length * lineH;
  const x0 = 330;
  const top = (H - blockH) / 2 - 30;
  const perWord = Math.min(0.08, (duration * 0.5) / Math.max(1, words.length));

  // Accent bar + giant quotation mark
  const bar = easeOutCubic(invLerp(0, 0.6, t));
  ctx.save();
  ctx.fillStyle = accent;
  roundRect(ctx, x0 - 70, top + 8, 10, (blockH + 110) * bar, 5);
  ctx.fill();
  ctx.globalAlpha *= 0.9 * bar;
  ctx.font = `700 260px ${FONT_SERIF}`;
  ctx.textBaseline = 'top';
  ctx.fillText('“', x0 - 210, top - 80);
  ctx.restore();

  for (const [li, line] of lines.entries()) {
    for (const wd of line) {
      const start = 0.25 + wd.index * perWord;
      const p = easeOutCubic(invLerp(start, start + 0.5, t));
      if (p <= 0) continue;
      ctx.save();
      ctx.globalAlpha *= p;
      ctx.font = `500 ${size}px ${FONT_SERIF}`; // same weight as layout measurement: no overlap
      ctx.fillStyle = wd.hi ? accent : ink(config);
      ctx.textBaseline = 'top';
      ctx.fillText(wd.word, x0 + wd.x, top + li * lineH + lerp(14, 0, p));
      ctx.restore();
    }
  }

  const ap = easeOutCubic(invLerp(0.45 + words.length * perWord, 1.0 + words.length * perWord, t));
  ctx.save();
  ctx.globalAlpha *= ap;
  ctx.textBaseline = 'top';
  ctx.font = `600 36px ${FONT_SANS}`;
  ctx.fillStyle = ink(config);
  ctx.fillText(`— ${d.author}`, x0, top + blockH + 46 + lerp(12, 0, ap));
  if (d.source) {
    ctx.font = `500 28px ${FONT_SANS}`;
    ctx.fillStyle = inkSoft(config);
    ctx.fillText(d.source, x0, top + blockH + 98 + lerp(12, 0, ap));
  }
  ctx.restore();
}

/* ───────────── 5. Light leaks / brûlure / flare ───────────── */
function pseudoNoise(x: number): number {
  return (Math.sin(x * 12.9898) * 43758.5453) % 1;
}

export function renderLightLeak(ctx: CanvasRenderingContext2D, config: AssetConfig, t: number, duration: number) {
  const d = config.lightLeak;
  const intensity = clamp(d.intensity, 0.1, 1.5);
  // Warmth 0 = cool cyan/blue, 1 = warm orange/red
  const warm = clamp(d.warmth, 0, 1);
  const palette = [
    `rgba(${Math.round(lerp(80, 255, warm))}, ${Math.round(lerp(170, 120, warm))}, ${Math.round(lerp(255, 40, warm))}`,
    `rgba(${Math.round(lerp(120, 255, warm))}, ${Math.round(lerp(220, 196, warm))}, ${Math.round(lerp(255, 90, warm))}`,
    `rgba(${Math.round(lerp(60, 230, warm))}, ${Math.round(lerp(90, 50, warm))}, ${Math.round(lerp(255, 60, warm))}`,
  ];
  const env = Math.sin(Math.PI * clamp(t / duration, 0, 1)); // swells in then out

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  if (d.style === 'flare') {
    // Anamorphic horizontal streak sweeping across the frame
    const x = lerp(-300, W + 300, easeInOutCubic(t / duration));
    const y = H * 0.42;
    const a = 0.85 * intensity * env;
    const streak = ctx.createLinearGradient(x - 1100, y, x + 1100, y);
    streak.addColorStop(0, `${palette[0]}, 0)`);
    streak.addColorStop(0.5, `${palette[1]}, ${a})`);
    streak.addColorStop(1, `${palette[0]}, 0)`);
    ctx.fillStyle = streak;
    ctx.fillRect(0, y - 6, W, 12);
    ctx.globalAlpha = 0.55;
    ctx.fillRect(0, y - 26, W, 52);
    ctx.globalAlpha = 1;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 260);
    glow.addColorStop(0, `rgba(255,255,255,${0.9 * a})`);
    glow.addColorStop(0.25, `${palette[1]}, ${0.5 * a})`);
    glow.addColorStop(1, `${palette[0]}, 0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(x - 300, y - 300, 600, 600);
    // Ghost orbs mirrored through the centre
    for (let k = 1; k <= 3; k++) {
      const gx = W / 2 + (W / 2 - x) * (0.3 * k);
      const gy = H / 2 + (H / 2 - y) * (0.3 * k);
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, 40 + k * 24);
      g.addColorStop(0, `${palette[k % 3]}, ${0.18 * a})`);
      g.addColorStop(1, `${palette[k % 3]}, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(gx - 140, gy - 140, 280, 280);
    }
  } else if (d.style === 'burn') {
    // Film burn: hot core eating in from the edge, with flicker
    const grow = easeInOutCubic(invLerp(0, duration * 0.6, t)) * (1 - easeInOutCubic(invLerp(duration * 0.6, duration, t)) * 0.7);
    const flicker = 0.85 + 0.15 * Math.abs(pseudoNoise(Math.floor(t * 24)));
    const cx = W * 0.82;
    const cy = H * 0.3;
    const r = lerp(150, 1500, grow);
    const a = intensity * flicker;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(255,255,240,${clamp(a, 0, 1)})`);
    g.addColorStop(0.18, `${palette[1]}, ${clamp(0.95 * a, 0, 1)})`);
    g.addColorStop(0.45, `${palette[0]}, ${clamp(0.75 * a, 0, 1)})`);
    g.addColorStop(0.75, `${palette[2]}, ${clamp(0.35 * a, 0, 1)})`);
    g.addColorStop(1, `${palette[2]}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  } else {
    // Soft leaks: large drifting blobs
    const blobs = [
      { x: 0.12, y: 0.25, r: 0.75, c: 0, sx: 0.18, sy: 0.05 },
      { x: 0.85, y: 0.7, r: 0.6, c: 2, sx: -0.14, sy: -0.06 },
      { x: 0.55, y: 0.1, r: 0.45, c: 1, sx: 0.1, sy: 0.12 },
    ];
    for (const [i, b] of blobs.entries()) {
      const p = t / duration;
      const bx = (b.x + b.sx * p) * W;
      const by = (b.y + b.sy * p) * H;
      const br = b.r * W * (0.9 + 0.1 * Math.sin(t * 0.9 + i));
      const a = intensity * env * (0.55 + 0.25 * Math.sin(t * 1.3 + i * 2));
      const g = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      g.addColorStop(0, `${palette[b.c]}, ${clamp(a, 0, 1)})`);
      g.addColorStop(0.5, `${palette[b.c]}, ${clamp(a * 0.35, 0, 1)})`);
      g.addColorStop(1, `${palette[b.c]}, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
  }
  ctx.restore();
}
