import { L } from '../lib/i18n';
import type { AssetConfig } from './types';
import {
  renderChapterBar,
  renderCountdown,
  renderKineticTitle,
  renderLightLeak,
  renderQuote,
} from './motionPack';

const BASE_W = 1920;
const BASE_H = 1080;

/**
 * Maps the logical 1920×1080 layout onto any output size. Narrow formats (9:16, 1:1, 4:5)
 * crop the empty sides of the layout so the card fills the width instead of shrinking
 * into a letterbox. Shared with the After Effects and Fusion exporters.
 */
export function assetLayout(
  assetId: AssetConfig['assetId'],
  width: number,
  height: number
): { scale: number; offsetX: number; offsetY: number } {
  const wide = width / height >= BASE_W / BASE_H - 0.01;
  let scale: number;
  let offsetX: number;
  if (assetId === 'light-leak') {
    scale = Math.max(width / BASE_W, height / BASE_H);
    offsetX = (width - BASE_W * scale) / 2;
  } else if (wide) {
    scale = Math.min(width / BASE_W, height / BASE_H);
    offsetX = (width - BASE_W * scale) / 2;
  } else {
    const visibleW = Math.min(BASE_W, NARROW_VISIBLE_W[assetId] ?? 1240);
    scale = Math.min(width / visibleW, height / BASE_H);
    offsetX = assetId === 'lower-third' ? -60 * scale : (width - BASE_W * scale) / 2;
  }
  return { scale, offsetX, offsetY: (height - BASE_H * scale) / 2 };
}

/** Logical width (out of 1920) kept visible when rendering to a narrow format. */
const NARROW_VISIBLE_W: Partial<Record<AssetConfig['assetId'], number>> = {
  timeline: 1640,
  'chapter-bar': 1720,
  'kinetic-title': 1600,
  quote: 1480,
  'press-article': 1260,
  redacted: 1220,
  'google-search': 1160,
  'lower-third': 1100,
};

const FONT_SANS =
  '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const FONT_SERIF =
  'Georgia, "New York", "Iowan Old Style", "Times New Roman", serif';
const FONT_MONO =
  '"SF Mono", "JetBrains Mono", Consolas, "Courier New", monospace';

// ─────────────────────────────────────────────────────────────
// Math & Apple Spring Physics Helpers
// ─────────────────────────────────────────────────────────────

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function invLerp(a: number, b: number, v: number): number {
  if (Math.abs(b - a) < 1e-6) return v >= b ? 1 : 0;
  return clamp((v - a) / (b - a), 0, 1);
}

function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutQuint(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 5);
}

function easeOutBack(t: number, overshoot = 1.65): number {
  const c = clamp(t, 0, 1);
  const c3 = overshoot + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + overshoot * Math.pow(c - 1, 2);
}

function springPop(t: number): number {
  const c = clamp(t, 0, 1);
  if (c <= 0) return 0;
  if (c >= 1) return 1;
  const raw = 1 - Math.exp(-7.2 * c) * Math.cos(10.5 * c);
  const end = 1 - Math.exp(-7.2) * Math.cos(10.5);
  return raw / end;
}

// ─────────────────────────────────────────────────────────────
// Color & Drawing Primitives
// ─────────────────────────────────────────────────────────────

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const cleaned = hex.replace('#', '').trim();
  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return { r, g, b };
    }
  }
  if (cleaned.length >= 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return { r, g, b };
    }
  }
  return { r: 0, g: 113, b: 227 };
}

function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number | [number, number, number, number]
): void {
  let tl: number;
  let tr: number;
  let br: number;
  let bl: number;
  if (typeof radius === 'number') {
    tl = tr = br = bl = radius;
  } else {
    [tl, tr, br, bl] = radius;
  }
  const maxR = Math.min(Math.abs(w) / 2, Math.abs(h) / 2);
  tl = Math.min(tl, maxR);
  tr = Math.min(tr, maxR);
  br = Math.min(br, maxR);
  bl = Math.min(bl, maxR);

  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl);
  ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

function drawElevatedCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
  borderColor: string,
  isDark: boolean,
  shadowScale = 1
): void {
  ctx.save();
  ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.58)' : 'rgba(15, 23, 42, 0.16)';
  ctx.shadowBlur = 54 * shadowScale;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 22 * shadowScale;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();

  // Crisp subtle second contact shadow
  ctx.save();
  roundRectPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function getInitials(name: string): string {
  const cleaned = name.replace(/^@/, '').trim();
  if (!cleaned) return 'FF';
  const parts = cleaned.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

function drawAvatar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  name: string,
  primaryHex: string,
  secondaryHex?: string
): void {
  const grad = ctx.createLinearGradient(
    cx - radius,
    cy - radius,
    cx + radius,
    cy + radius
  );
  grad.addColorStop(0, primaryHex);
  grad.addColorStop(1, secondaryHex ?? hexToRgba(primaryHex, 0.72));

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `600 ${Math.round(radius * 0.78)}px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(getInitials(name), cx, cy + 1);
  ctx.restore();
}

function drawVerifiedBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  type: 'blue' | 'gold'
): void {
  const color = type === 'gold' ? '#E5A910' : '#1D9BF0';
  const points = 8;
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.82;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();

  // Checkmark
  ctx.beginPath();
  ctx.moveTo(cx - radius * 0.36, cy + radius * 0.03);
  ctx.lineTo(cx - radius * 0.08, cy + radius * 0.3);
  ctx.lineTo(cx + radius * 0.4, cy - radius * 0.28);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(2, radius * 0.19);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

interface WrappedLine {
  text: string;
  startIndex: number;
  endIndex: number;
}

function wrapTextIndexed(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): WrappedLine[] {
  const lines: WrappedLine[] = [];
  if (!text) return [{ text: '', startIndex: 0, endIndex: 0 }];

  const paragraphs = text.split('\n');
  let cursor = 0;

  for (let p = 0; p < paragraphs.length; p++) {
    const para = paragraphs[p];
    if (para.length === 0) {
      lines.push({ text: '', startIndex: cursor, endIndex: cursor });
      cursor += 1;
      continue;
    }

    const words = para.split(/(\s+)/);
    let current = '';
    let lineStart = cursor;
    let paraOffset = 0;

    for (let i = 0; i < words.length; i++) {
      const token = words[i];
      if (!token) continue;
      const candidate = current + token;
      if (
        current.trim().length > 0 &&
        ctx.measureText(candidate.trimEnd()).width > maxWidth
      ) {
        const trimmed = current.trimEnd();
        lines.push({
          text: trimmed,
          startIndex: lineStart,
          endIndex: lineStart + trimmed.length,
        });
        if (/^\s+$/.test(token)) {
          paraOffset += token.length;
          current = '';
          lineStart = cursor + paraOffset;
        } else {
          current = token;
          lineStart = cursor + paraOffset;
          paraOffset += token.length;
        }
      } else {
        if (current.length === 0 && /^\s+$/.test(token)) {
          paraOffset += token.length;
          lineStart = cursor + paraOffset;
        } else {
          current = candidate;
          paraOffset += token.length;
        }
      }
    }

    if (current.trimEnd().length > 0) {
      const trimmed = current.trimEnd();
      lines.push({
        text: trimmed,
        startIndex: lineStart,
        endIndex: lineStart + trimmed.length,
      });
    }

    cursor += para.length + 1;
  }

  return lines.length > 0 ? lines : [{ text: '', startIndex: 0, endIndex: 0 }];
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  return wrapTextIndexed(ctx, text, maxWidth).map((l) => l.text);
}

/**
 * Draws wrapped text with an organic angled fluorescent highlighter brush stroke
 * sweeping smoothly across `highlightPhrase` (Vox / Johnny Harris signature style).
 */
function drawHighlightedTextBlock(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  fontSize: number,
  textColor: string,
  highlightPhrase: string,
  highlightColor: string,
  sweepProgress: number,
  isDark: boolean
): number {
  const lines = wrapTextIndexed(ctx, text, maxWidth);
  const phrase = highlightPhrase.trim();

  // 1. Compute highlight segments across wrapped lines
  if (phrase.length > 0 && sweepProgress > 0.001) {
    const matchIdx = text.toLowerCase().indexOf(phrase.toLowerCase());
    if (matchIdx !== -1) {
      const matchEnd = matchIdx + phrase.length;
      const segments: {
        lineIdx: number;
        sx: number;
        sw: number;
        sy: number;
      }[] = [];

      let totalHighlightWidth = 0;
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const overlapStart = Math.max(matchIdx, line.startIndex);
        const overlapEnd = Math.min(matchEnd, line.endIndex);
        if (overlapEnd > overlapStart) {
          const localStart = overlapStart - line.startIndex;
          const localEnd = overlapEnd - line.startIndex;
          const prefix = line.text.slice(0, localStart);
          const highlighted = line.text.slice(localStart, localEnd);
          const sx = x + ctx.measureText(prefix).width;
          const sw = ctx.measureText(highlighted).width;
          const sy = y + i * lineHeight;
          if (sw > 1) {
            segments.push({ lineIdx: i, sx, sw, sy });
            totalHighlightWidth += sw;
          }
        }
      }

      if (totalHighlightWidth > 0) {
        let remaining = totalHighlightWidth * easeInOutCubic(sweepProgress);
        const padX = 7;
        const padTop = fontSize * 0.14;
        const barH = fontSize * 1.18;

        for (const seg of segments) {
          if (remaining <= 0) break;
          const drawW = Math.min(seg.sw, remaining);
          remaining -= drawW;
          const slant = 6;
          const bx = seg.sx - padX * 0.6;
          const by = seg.sy - padTop;
          const bw = drawW + padX * 1.2;

          ctx.save();
          // Organic slanted highlighter stroke with slight top-edge sheen
          const alpha = isDark ? 0.42 : 0.72;
          const grad = ctx.createLinearGradient(bx, by, bx, by + barH);
          grad.addColorStop(0, hexToRgba(highlightColor, alpha * 0.88));
          grad.addColorStop(0.5, hexToRgba(highlightColor, alpha));
          grad.addColorStop(1, hexToRgba(highlightColor, alpha * 0.92));

          ctx.beginPath();
          ctx.moveTo(bx + slant, by);
          ctx.lineTo(bx + bw + slant * 0.4, by - 1.2);
          ctx.quadraticCurveTo(
            bx + bw + slant * 0.4 + 4,
            by + barH * 0.5,
            bx + bw - slant * 0.4,
            by + barH
          );
          ctx.lineTo(bx - slant * 0.3, by + barH + 1);
          ctx.quadraticCurveTo(bx - 3, by + barH * 0.5, bx + slant, by);
          ctx.closePath();

          ctx.fillStyle = grad;
          ctx.fill();

          // Subtle darker ink edge at the tip of the moving marker
          if (drawW < seg.sw - 2) {
            ctx.fillStyle = hexToRgba(highlightColor, Math.min(1, alpha + 0.25));
            ctx.fillRect(bx + bw - 6, by, 6, barH);
          }
          ctx.restore();
        }
      }
    }
  }

  // 2. Render crisp text lines on top of highlighter
  ctx.save();
  ctx.fillStyle = textColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i].text, x, y + i * lineHeight);
  }
  ctx.restore();

  return lines.length * lineHeight;
}

function formatFrenchNumber(val: number): string {
  const rounded = Math.round(val);
  const sign = rounded < 0 ? '−' : '';
  const absStr = Math.abs(rounded).toString();
  const formatted = absStr.replace(/\B(?=(\d{3})+(?!\d))/g, L(' ', ','));
  return sign + formatted;
}

// ─────────────────────────────────────────────────────────────
// Backdrop Renderer
// ─────────────────────────────────────────────────────────────

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  backdrop: AssetConfig['backdrop']
): void {
  if (backdrop === 'transparent') {
    ctx.clearRect(0, 0, width, height);
    return;
  }
  if (backdrop === 'green') {
    ctx.fillStyle = '#00FF00';
    ctx.fillRect(0, 0, width, height);
    return;
  }
  if (backdrop === 'dark') {
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      width * 0.05,
      width * 0.5,
      height * 0.5,
      width * 0.72
    );
    grad.addColorStop(0, '#17171D');
    grad.addColorStop(1, '#0B0B0E');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    return;
  }
  // 'light'
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#FAFAFC');
  grad.addColorStop(1, '#EFEFF4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

// ─────────────────────────────────────────────────────────────
// 1. iMessage Bubbles Renderer
// ─────────────────────────────────────────────────────────────

function renderIMessage(
  ctx: CanvasRenderingContext2D,
  config: AssetConfig,
  t: number,
  duration: number
): void {
  const isDark = config.theme === 'dark';
  const data = config.imessage;
  const msgs = data.messages.slice(0, 5);
  const cardW = 840;
  const headerH = 126;
  const padX = 36;
  const padY = 30;
  const maxBubbleW = 540;
  const msgFont = `400 28px ${FONT_SANS}`;
  const lineH = 38;

  ctx.font = msgFont;
  const measured = msgs.map((m) => {
    const lines = wrapText(ctx, m.text, maxBubbleW - 44);
    let maxLineW = 0;
    for (const ln of lines) {
      maxLineW = Math.max(maxLineW, ctx.measureText(ln).width);
    }
    const bw = clamp(maxLineW + 48, 110, maxBubbleW);
    const bh = Math.max(60, lines.length * lineH + 28);
    return { ...m, lines, bw, bh };
  });

  const typingH = data.showTyping ? 64 : 0;
  const gapY = 20;
  const bodyContentH =
    measured.reduce((acc, m) => acc + m.bh + gapY, 0) +
    (data.showTyping ? typingH + 14 : 0) +
    36;
  const cardH = clamp(headerH + padY * 2 + bodyContentH, 340, 920);
  const cardX = (BASE_W - cardW) / 2;
  const cardY = (BASE_H - cardH) / 2;

  const cardEnter = springPop(invLerp(0, 0.55, t));

  ctx.save();
  ctx.translate(BASE_W / 2, BASE_H / 2);
  ctx.scale(lerp(0.92, 1, cardEnter), lerp(0.92, 1, cardEnter));
  ctx.translate(-BASE_W / 2, -BASE_H / 2 + lerp(36, 0, easeOutCubic(invLerp(0, 0.45, t))));
  ctx.globalAlpha *= clamp(invLerp(0, 0.25, t), 0, 1);

  const cardFill = isDark ? '#1C1C1E' : '#FFFFFF';
  const borderColor = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)';
  drawElevatedCard(ctx, cardX, cardY, cardW, cardH, 40, cardFill, borderColor, isDark);

  // Header frosted strip
  ctx.save();
  roundRectPath(ctx, cardX, cardY, cardW, headerH, [40, 40, 0, 0]);
  ctx.fillStyle = isDark ? 'rgba(36, 36, 40, 0.94)' : 'rgba(248, 248, 250, 0.95)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cardX, cardY + headerH);
  ctx.lineTo(cardX + cardW, cardY + headerH);
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.07)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Back chevron
  ctx.beginPath();
  ctx.moveTo(cardX + 46, cardY + 52);
  ctx.lineTo(cardX + 34, cardY + 64);
  ctx.lineTo(cardX + 46, cardY + 76);
  ctx.strokeStyle = '#007AFF';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Centered contact avatar + name
  drawAvatar(
    ctx,
    cardX + cardW / 2,
    cardY + 46,
    26,
    data.contactName,
    '#6366F1',
    '#007AFF'
  );
  ctx.fillStyle = isDark ? '#F5F5F7' : '#1D1D1F';
  ctx.font = `600 22px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(data.contactName, cardX + cardW / 2, cardY + 78);

  // Subtle FaceTime camera outline right
  ctx.strokeStyle = '#007AFF';
  ctx.lineWidth = 2.4;
  roundRectPath(ctx, cardX + cardW - 74, cardY + 52, 28, 20, 5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cardX + cardW - 44, cardY + 57);
  ctx.lineTo(cardX + cardW - 34, cardY + 52);
  ctx.lineTo(cardX + cardW - 34, cardY + 72);
  ctx.lineTo(cardX + cardW - 44, cardY + 67);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // Status caption
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.42)';
  ctx.font = `500 18px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(data.statusText, cardX + cardW / 2, cardY + headerH + 18);

  // Bubbles
  let curY = cardY + headerH + 54;
  const staggerSpan = Math.min(duration * 0.52, Math.max(1.4, msgs.length * 0.72));
  const stepDelay = msgs.length > 1 ? staggerSpan / msgs.length : 0.4;

  let lastMeBottomY = 0;
  let lastMeAppear = 0;

  for (let i = 0; i < measured.length; i++) {
    const m = measured[i];
    const startT = 0.25 + i * stepDelay;
    const localP = invLerp(startT, startT + 0.52, t);
    if (localP <= 0.001) {
      curY += m.bh + gapY;
      continue;
    }

    const pop = springPop(localP);
    const isMe = m.sender === 'me';
    const bx = isMe ? cardX + cardW - padX - m.bw : cardX + padX;
    const by = curY;

    ctx.save();
    const anchorX = isMe ? bx + m.bw : bx;
    const anchorY = by + m.bh;
    ctx.translate(anchorX, anchorY);
    ctx.scale(lerp(0.74, 1, pop), lerp(0.74, 1, pop));
    ctx.translate(-anchorX, -anchorY);
    ctx.globalAlpha *= clamp(invLerp(0, 0.35, localP), 0, 1);

    const bubbleFill = isMe
      ? '#007AFF'
      : isDark
        ? '#2C2C2E'
        : '#E9E9EB';

    const radii: [number, number, number, number] = isMe
      ? [26, 26, 6, 26]
      : [26, 26, 26, 6];
    roundRectPath(ctx, bx, by, m.bw, m.bh, radii);
    ctx.fillStyle = bubbleFill;
    ctx.fill();

    // Subtle authentic iOS corner tail
    ctx.beginPath();
    if (isMe) {
      ctx.moveTo(bx + m.bw - 12, by + m.bh - 6);
      ctx.quadraticCurveTo(bx + m.bw + 2, by + m.bh, bx + m.bw + 8, by + m.bh - 1);
      ctx.quadraticCurveTo(bx + m.bw - 1, by + m.bh - 10, bx + m.bw - 2, by + m.bh - 20);
    } else {
      ctx.moveTo(bx + 12, by + m.bh - 6);
      ctx.quadraticCurveTo(bx - 2, by + m.bh, bx - 8, by + m.bh - 1);
      ctx.quadraticCurveTo(bx + 1, by + m.bh - 10, bx + 2, by + m.bh - 20);
    }
    ctx.closePath();
    ctx.fill();

    // Bubble text
    ctx.font = msgFont;
    ctx.fillStyle = isMe ? '#FFFFFF' : isDark ? '#F5F5F7' : '#1D1D1F';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    for (let li = 0; li < m.lines.length; li++) {
      ctx.fillText(m.lines[li], bx + 24, by + 15 + li * lineH);
    }

    // Optional time whisper beside bubble
    if (m.time) {
      ctx.font = `500 16px ${FONT_SANS}`;
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.34)' : 'rgba(0,0,0,0.34)';
      ctx.textAlign = isMe ? 'right' : 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(
        m.time,
        isMe ? bx - 14 : bx + m.bw + 14,
        by + m.bh - 6
      );
    }
    ctx.restore();

    if (isMe) {
      lastMeBottomY = by + m.bh + 6;
      lastMeAppear = localP;
    }
    curY += m.bh + gapY;
  }

  // "Distribué" label under last 'me' bubble
  if (lastMeBottomY > 0 && lastMeAppear > 0.6) {
    ctx.save();
    ctx.globalAlpha *= invLerp(0.6, 1, lastMeAppear);
    ctx.font = `500 16px ${FONT_SANS}`;
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.42)' : 'rgba(0,0,0,0.42)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(L('Distribué', 'Delivered'), cardX + cardW - padX - 6, lastMeBottomY);
    ctx.restore();
  }

  // Animated typing indicator bubble (•••)
  if (data.showTyping) {
    const typingStart = 0.25 + measured.length * stepDelay + 0.12;
    const tp = invLerp(typingStart, typingStart + 0.42, t);
    if (tp > 0.01) {
      const pop = springPop(tp);
      const tx = cardX + padX;
      const ty = curY + 4;
      const tw = 112;
      const th = 56;

      ctx.save();
      ctx.translate(tx, ty + th);
      ctx.scale(lerp(0.7, 1, pop), lerp(0.7, 1, pop));
      ctx.translate(-tx, -(ty + th));
      ctx.globalAlpha *= clamp(invLerp(0, 0.35, tp), 0, 1);

      roundRectPath(ctx, tx, ty, tw, th, [26, 26, 26, 8]);
      ctx.fillStyle = isDark ? '#2C2C2E' : '#E9E9EB';
      ctx.fill();

      for (let d = 0; d < 3; d++) {
        const wave = Math.sin(t * 7.5 - d * 1.15);
        const dotAlpha = lerp(0.35, 0.95, (wave + 1) / 2);
        const dotY = ty + th / 2 - Math.max(0, wave) * 4.5;
        ctx.beginPath();
        ctx.arc(tx + 34 + d * 22, dotY, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = isDark
          ? `rgba(255,255,255,${dotAlpha})`
          : `rgba(90,90,98,${dotAlpha})`;
        ctx.fill();
      }
      ctx.restore();
    }
  }

  ctx.restore();
}

// ─────────────────────────────────────────────────────────────
// 2. Twitch Chat Renderer
// ─────────────────────────────────────────────────────────────

function drawTwitchBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  badge: 'mod' | 'vip' | 'sub'
): void {
  const size = 26;
  const color =
    badge === 'mod' ? '#00AD03' : badge === 'vip' ? '#E005B9' : '#9146FF';
  ctx.save();
  roundRectPath(ctx, x, y, size, size, 6);
  ctx.fillStyle = color;
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#FFFFFF';
  const cx = x + size / 2;
  const cy = y + size / 2;
  if (badge === 'mod') {
    // Sword icon
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy + 6);
    ctx.lineTo(cx + 6, cy - 6);
    ctx.moveTo(cx - 5, cy + 1);
    ctx.lineTo(cx - 1, cy + 5);
    ctx.stroke();
  } else if (badge === 'vip') {
    // Diamond
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6.5);
    ctx.lineTo(cx + 6.5, cy);
    ctx.lineTo(cx, cy + 6.5);
    ctx.lineTo(cx - 6.5, cy);
    ctx.closePath();
    ctx.fill();
  } else {
    // Star
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 7 : 3.2;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function renderTwitch(
  ctx: CanvasRenderingContext2D,
  config: AssetConfig,
  t: number,
  duration: number
): void {
  const isDark = config.theme === 'dark';
  const data = config.twitch;
  const cardW = 680;
  const cardH = 780;
  const cardX = (BASE_W - cardW) / 2;
  const cardY = (BASE_H - cardH) / 2;
  const headerH = 78;
  const footerH = 88;

  const enter = springPop(invLerp(0, 0.5, t));

  ctx.save();
  ctx.translate(BASE_W / 2, BASE_H / 2);
  ctx.scale(lerp(0.92, 1, enter), lerp(0.92, 1, enter));
  ctx.translate(-BASE_W / 2, -BASE_H / 2);
  ctx.globalAlpha *= clamp(invLerp(0, 0.25, t), 0, 1);

  const bg = isDark ? '#18181B' : '#FFFFFF';
  const border = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.09)';
  drawElevatedCard(ctx, cardX, cardY, cardW, cardH, 28, bg, border, isDark);

  // Header
  ctx.save();
  roundRectPath(ctx, cardX, cardY, cardW, headerH, [28, 28, 0, 0]);
  ctx.fillStyle = isDark ? '#1F1F23' : '#F7F7F8';
  ctx.fill();

  // Pulsing LIVE pill
  const pulse = 0.65 + 0.35 * Math.sin(t * 5.2);
  roundRectPath(ctx, cardX + 26, cardY + 23, 82, 32, 8);
  ctx.fillStyle = `rgba(235, 4, 0, ${lerp(0.85, 1, pulse)})`;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cardX + 43, cardY + 39, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.font = `700 15px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('LIVE', cardX + 55, cardY + 39.5);

  ctx.fillStyle = isDark ? '#EFEFF1' : '#18181B';
  ctx.font = `600 22px ${FONT_SANS}`;
  ctx.fillText(`CHAT · ${data.channelName.toUpperCase()}`, cardX + 124, cardY + 39.5);

  ctx.beginPath();
  ctx.moveTo(cardX, cardY + headerH);
  ctx.lineTo(cardX + cardW, cardY + headerH);
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  // Clip message viewport
  const feedTop = cardY + headerH + 14;
  const feedH = cardH - headerH - footerH - 28;
  ctx.save();
  ctx.beginPath();
  ctx.rect(cardX + 12, feedTop, cardW - 24, feedH);
  ctx.clip();

  const msgs = data.messages;
  const span = Math.min(duration * 0.56, Math.max(1.8, msgs.length * 0.52));
  const step = msgs.length > 0 ? span / msgs.length : 0.4;

  // Measure every visible message first so chat naturally scrolls upward like real Twitch
  const bodyMaxW = cardW - 60;
  const lineH = 34;
  const textFont = `400 24px ${FONT_SANS}`;
  const userFont = `700 24px ${FONT_SANS}`;

  interface TwitchRow {
    lines: string[];
    badge?: 'mod' | 'vip' | 'sub' | 'none';
    user: string;
    color: string;
    height: number;
    appear: number;
  }

  const visibleRows: TwitchRow[] = [];
  for (let i = 0; i < msgs.length; i++) {
    const m = msgs[i];
    const startT = 0.2 + i * step;
    const p = invLerp(startT, startT + 0.35, t);
    if (p <= 0.001) continue;

    const badgeW = m.badge && m.badge !== 'none' ? 36 : 0;
    ctx.font = userFont;
    const userW = ctx.measureText(`${m.user}: `).width;
    ctx.font = textFont;
    // Wrap first line with indent, subsequent lines full width
    const words = m.text.split(' ');
    const lines: string[] = [];
    let current = '';
    let firstLine = true;
    for (const w of words) {
      const avail = firstLine ? bodyMaxW - badgeW - userW : bodyMaxW;
      const cand = current ? `${current} ${w}` : w;
      if (current && ctx.measureText(cand).width > avail) {
        lines.push(current);
        current = w;
        firstLine = false;
      } else {
        current = cand;
      }
    }
    if (current) lines.push(current);
    const rowH = Math.max(42, lines.length * lineH + 16);
    visibleRows.push({
      lines,
      badge: m.badge,
      user: m.user,
      color: m.color,
      height: rowH,
      appear: p,
    });
  }

  const totalH = visibleRows.reduce((acc, r) => acc + r.height + 10, 0);
  let curY = totalH > feedH ? feedTop + feedH - totalH : feedTop + 10;

  for (const row of visibleRows) {
    const slide = easeOutCubic(row.appear);
    const ry = curY + lerp(24, 0, slide);

    ctx.save();
    ctx.globalAlpha *= slide;

    // Subtle hover-like row tint on newest row
    roundRectPath(ctx, cardX + 20, ry - 4, cardW - 40, row.height + 2, 12);
    ctx.fillStyle = isDark
      ? 'rgba(255,255,255,0.03)'
      : 'rgba(145, 70, 255, 0.04)';
    ctx.fill();

    let cursorX = cardX + 32;
    if (row.badge && row.badge !== 'none') {
      drawTwitchBadge(ctx, cursorX, ry + 5, row.badge);
      cursorX += 36;
    }

    ctx.font = userFont;
    ctx.fillStyle = row.color || '#9146FF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(row.user, cursorX, ry + 6);
    const nameW = ctx.measureText(row.user).width;

    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.45)';
    ctx.fillText(':', cursorX + nameW + 1, ry + 6);

    ctx.font = textFont;
    ctx.fillStyle = isDark ? '#EFEFF1' : '#18181B';
    const firstTextX = cursorX + nameW + 14;
    if (row.lines.length > 0) {
      ctx.fillText(row.lines[0], firstTextX, ry + 6);
      for (let li = 1; li < row.lines.length; li++) {
        ctx.fillText(row.lines[li], cardX + 32, ry + 6 + li * lineH);
      }
    }

    ctx.restore();
    curY += row.height + 10;
  }

  ctx.restore();

  // Bottom chat input bar
  const footY = cardY + cardH - footerH + 12;
  roundRectPath(ctx, cardX + 24, footY, cardW - 150, 52, 14);
  ctx.fillStyle = isDark ? '#26262C' : '#EFEFF1';
  ctx.fill();
  ctx.font = `400 20px ${FONT_SANS}`;
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.42)' : 'rgba(0,0,0,0.42)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(L('Envoyer un message...', 'Send a message...'), cardX + 42, footY + 26);

  roundRectPath(ctx, cardX + cardW - 114, footY, 90, 52, 14);
  ctx.fillStyle = '#9146FF';
  ctx.fill();
  ctx.font = `600 20px ${FONT_SANS}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.fillText('Chat', cardX + cardW - 69, footY + 26);

  ctx.restore();
}

// ─────────────────────────────────────────────────────────────
// 3. Discord Message Renderer
// ─────────────────────────────────────────────────────────────

function renderDiscord(
  ctx: CanvasRenderingContext2D,
  config: AssetConfig,
  t: number
): void {
  const isDark = config.theme === 'dark';
  const data = config.discord;
  const cardW = 1040;
  const textMaxW = cardW - 180;
  const bodyFont = `400 29px ${FONT_SANS}`;
  const lineH = 42;

  ctx.font = bodyFont;
  const lines = wrapText(ctx, data.text, textMaxW);
  const headerH = 68;
  const reactionsH = data.reactions.length > 0 ? 74 : 0;
  const cardH = clamp(headerH + 92 + lines.length * lineH + reactionsH + 34, 290, 760);
  const cardX = (BASE_W - cardW) / 2;
  const cardY = (BASE_H - cardH) / 2;

  const enter = springPop(invLerp(0, 0.52, t));

  ctx.save();
  ctx.translate(BASE_W / 2, BASE_H / 2);
  ctx.scale(lerp(0.92, 1, enter), lerp(0.92, 1, enter));
  ctx.translate(-BASE_W / 2, -BASE_H / 2 + lerp(28, 0, easeOutCubic(invLerp(0, 0.45, t))));
  ctx.globalAlpha *= clamp(invLerp(0, 0.25, t), 0, 1);

  const bg = isDark ? '#313338' : '#FFFFFF';
  const border = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
  drawElevatedCard(ctx, cardX, cardY, cardW, cardH, 28, bg, border, isDark);

  // Channel header strip
  ctx.save();
  roundRectPath(ctx, cardX, cardY, cardW, headerH, [28, 28, 0, 0]);
  ctx.fillStyle = isDark ? '#2B2D31' : '#F2F3F5';
  ctx.fill();
  ctx.font = `700 26px ${FONT_SANS}`;
  ctx.fillStyle = isDark ? '#80848E' : '#6D6F78';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('#', cardX + 34, cardY + headerH / 2);
  ctx.font = `600 22px ${FONT_SANS}`;
  ctx.fillStyle = isDark ? '#F2F3F5' : '#060607';
  ctx.fillText(data.channel, cardX + 60, cardY + headerH / 2);
  ctx.restore();

  // Avatar + Online dot
  const avX = cardX + 76;
  const avY = cardY + headerH + 68;
  drawAvatar(ctx, avX, avY, 38, data.author, data.roleColor || '#5865F2', '#4752C4');
  ctx.beginPath();
  ctx.arc(avX + 26, avY + 26, 12, 0, Math.PI * 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(avX + 26, avY + 26, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#23A55A';
  ctx.fill();

  // Author, Role Badge, Timestamp
  const contentX = cardX + 140;
  const authorY = cardY + headerH + 34;

  ctx.font = `700 28px ${FONT_SANS}`;
  ctx.fillStyle = data.roleColor || '#5865F2';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(data.author, contentX, authorY);
  let metaX = contentX + ctx.measureText(data.author).width + 14;

  if (data.roleBadge.trim()) {
    ctx.font = `700 15px ${FONT_SANS}`;
    const badgeW = ctx.measureText(data.roleBadge.toUpperCase()).width + 20;
    roundRectPath(ctx, metaX, authorY + 4, badgeW, 26, 6);
    ctx.fillStyle = hexToRgba(data.roleColor || '#5865F2', isDark ? 0.26 : 0.14);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(data.roleColor || '#5865F2', 0.45);
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = data.roleColor || '#5865F2';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(data.roleBadge.toUpperCase(), metaX + badgeW / 2, authorY + 17.5);
    metaX += badgeW + 14;
  }

  ctx.font = `500 19px ${FONT_SANS}`;
  ctx.fillStyle = isDark ? '#949BA4' : '#5C5E66';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(data.timestamp, metaX, authorY + 7);

  // Message text with smooth fade-slide
  const textAppear = easeOutCubic(invLerp(0.18, 0.72, t));
  ctx.save();
  ctx.globalAlpha *= textAppear;
  ctx.font = bodyFont;
  ctx.fillStyle = isDark ? '#DBDEE1' : '#2E3338';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const bodyY = authorY + 48 + lerp(10, 0, textAppear);
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], contentX, bodyY + i * lineH);
  }
  ctx.restore();

  // Reaction pills popping sequentially
  const reactY = authorY + 48 + lines.length * lineH + 22;
  let rx = contentX;
  for (let i = 0; i < data.reactions.length; i++) {
    const r = data.reactions[i];
    const rStart = 0.7 + i * 0.22;
    const rp = invLerp(rStart, rStart + 0.42, t);
    if (rp <= 0.001) continue;

    const pop = springPop(rp);
    const pillW = 104;
    const pillH = 46;
    const isActive = i === 0;

    ctx.save();
    ctx.translate(rx + pillW / 2, reactY + pillH / 2);
    ctx.scale(lerp(0.6, 1, pop), lerp(0.6, 1, pop));
    ctx.translate(-(rx + pillW / 2), -(reactY + pillH / 2));
    ctx.globalAlpha *= clamp(invLerp(0, 0.35, rp), 0, 1);

    roundRectPath(ctx, rx, reactY, pillW, pillH, 12);
    ctx.fillStyle = isActive
      ? hexToRgba('#5865F2', isDark ? 0.28 : 0.14)
      : isDark
        ? '#2B2D31'
        : '#F2F3F5';
    ctx.fill();
    ctx.strokeStyle = isActive
      ? '#5865F2'
      : isDark
        ? 'rgba(255,255,255,0.08)'
        : 'rgba(0,0,0,0.07)';
    ctx.lineWidth = isActive ? 2 : 1.5;
    ctx.stroke();

    ctx.font = `500 22px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isActive ? '#8091FF' : isDark ? '#DBDEE1' : '#313338';
    ctx.fillText(r.emoji, rx + 16, reactY + pillH / 2 + 1);

    ctx.font = `700 20px ${FONT_SANS}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(r.count), rx + pillW - 18, reactY + pillH / 2 + 1);
    ctx.restore();

    rx += pillW + 14;
  }

  ctx.restore();
}

// ─────────────────────────────────────────────────────────────
// 4. Tweet / X Post Renderer
// ─────────────────────────────────────────────────────────────

function renderTweet(
  ctx: CanvasRenderingContext2D,
  config: AssetConfig,
  t: number,
  duration: number
): void {
  const isDark = config.theme === 'dark';
  const data = config.tweet;
  const cardW = 980;
  const pad = 48;
  const bodyFontSize = 33;
  const bodyFont = `400 ${bodyFontSize}px ${FONT_SANS}`;
  const lineH = 48;

  ctx.font = bodyFont;
  const lines = wrapText(ctx, data.text, cardW - pad * 2);
  const cardH = clamp(146 + lines.length * lineH + 142, 360, 820);
  const cardX = (BASE_W - cardW) / 2;
  const cardY = (BASE_H - cardH) / 2;

  const enter = springPop(invLerp(0, 0.55, t));

  ctx.save();
  ctx.translate(BASE_W / 2, BASE_H / 2);
  ctx.scale(lerp(0.92, 1, enter), lerp(0.92, 1, enter));
  ctx.translate(-BASE_W / 2, -BASE_H / 2 + lerp(24, 0, easeOutCubic(invLerp(0, 0.5, t))));
  ctx.globalAlpha *= clamp(invLerp(0, 0.25, t), 0, 1);

  const bg = isDark ? '#15181C' : '#FFFFFF';
  const border = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)';
  drawElevatedCard(ctx, cardX, cardY, cardW, cardH, 34, bg, border, isDark);

  // Header
  const avX = cardX + pad + 34;
  const avY = cardY + pad + 34;
  drawAvatar(ctx, avX, avY, 34, data.name, config.accentColor, '#1D9BF0');

  ctx.font = `700 26px ${FONT_SANS}`;
  ctx.fillStyle = isDark ? '#F5F5F7' : '#0F1419';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(data.name, avX + 52, cardY + pad + 6);
  const nameW = ctx.measureText(data.name).width;

  if (data.verified !== 'none') {
    drawVerifiedBadge(
      ctx,
      avX + 52 + nameW + 18,
      cardY + pad + 20,
      13,
      data.verified
    );
  }

  ctx.font = `400 21px ${FONT_SANS}`;
  ctx.fillStyle = isDark ? '#71767B' : '#536471';
  ctx.fillText(data.handle, avX + 52, cardY + pad + 40);

  // Minimalist X logo top right
  ctx.font = `700 34px ${FONT_SANS}`;
  ctx.fillStyle = isDark ? '#E7E9EA' : '#0F1419';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText('𝕏', cardX + cardW - pad, cardY + pad + 6);

  // Body with animated highlighter sweep
  ctx.font = bodyFont;
  const sweepStart = duration * 0.2;
  const sweepEnd = duration * 0.58;
  const sweepP = invLerp(sweepStart, sweepEnd, t);

  const bodyY = cardY + pad + 94;
  const textBlockH = drawHighlightedTextBlock(
    ctx,
    data.text,
    cardX + pad,
    bodyY,
    cardW - pad * 2,
    lineH,
    bodyFontSize,
    isDark ? '#F5F5F7' : '#0F1419',
    data.highlightPhrase,
    '#FACC15',
    sweepP,
    isDark
  );

  // Date & views line
  const dateY = bodyY + textBlockH + 22;
  ctx.font = `400 21px ${FONT_SANS}`;
  ctx.fillStyle = isDark ? '#71767B' : '#536471';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`${data.date}  ·  ${data.views} ${L('vues', 'views')}`, cardX + pad, dateY);

  // Hairline divider
  const divY = dateY + 42;
  ctx.beginPath();
  ctx.moveTo(cardX + pad, divY);
  ctx.lineTo(cardX + cardW - pad, divY);
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Bottom metrics row popping smoothly
  const statsY = divY + 24;
  const stats = [
    { icon: '💬', label: L('Réponses', 'Replies'), val: '412', color: '#1D9BF0' },
    { icon: '↻', label: 'Reposts', val: data.retweets, color: '#00BA7C' },
    { icon: '♥', label: L('J’aime', 'Likes'), val: data.likes, color: '#F91880' },
    { icon: '📊', label: L('Vues', 'Views'), val: data.views, color: isDark ? '#E7E9EA' : '#536471' },
  ];

  const colW = (cardW - pad * 2) / stats.length;
  for (let i = 0; i < stats.length; i++) {
    const st = stats[i];
    const sp = easeOutCubic(invLerp(0.35 + i * 0.1, 0.8 + i * 0.1, t));
    ctx.save();
    ctx.globalAlpha *= sp;
    const sx = cardX + pad + i * colW;
    ctx.font = `600 22px ${FONT_SANS}`;
    ctx.fillStyle = st.color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(st.icon, sx, statsY + lerp(8, 0, sp));

    ctx.fillStyle = isDark ? '#E7E9EA' : '#0F1419';
    ctx.fillText(st.val, sx + 34, statsY + lerp(8, 0, sp));
    ctx.restore();
  }

  ctx.restore();
}

// ─────────────────────────────────────────────────────────────
// 5. iOS Glass Notification Banner Renderer
// ─────────────────────────────────────────────────────────────

function drawNotificationAppIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  app: AssetConfig['notification']['app']
): void {
  ctx.save();
  roundRectPath(ctx, x, y, size, size, size * 0.24);
  const grad = ctx.createLinearGradient(x, y, x, y + size);

  if (app === 'Messages') {
    grad.addColorStop(0, '#5BF675');
    grad.addColorStop(1, '#24C844');
  } else if (app === 'X') {
    grad.addColorStop(0, '#27272A');
    grad.addColorStop(1, '#09090B');
  } else if (app === 'Mail') {
    grad.addColorStop(0, '#5AC8FA');
    grad.addColorStop(1, '#007AFF');
  } else if (app === 'YouTube') {
    grad.addColorStop(0, '#FF2D2D');
    grad.addColorStop(1, '#CC0000');
  } else {
    grad.addColorStop(0, '#10B981');
    grad.addColorStop(1, '#047857');
  }

  ctx.fillStyle = grad;
  ctx.fill();

  const cx = x + size / 2;
  const cy = y + size / 2;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#FFFFFF';

  if (app === 'Messages') {
    ctx.beginPath();
    ctx.ellipse(cx, cy - 2, size * 0.29, size * 0.23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.12, cy + size * 0.14);
    ctx.lineTo(cx - size * 0.26, cy + size * 0.27);
    ctx.lineTo(cx + size * 0.02, cy + size * 0.18);
    ctx.closePath();
    ctx.fill();
  } else if (app === 'X') {
    ctx.font = `700 ${Math.round(size * 0.56)}px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('𝕏', cx, cy + 2);
  } else if (app === 'Mail') {
    const ew = size * 0.54;
    const eh = size * 0.36;
    roundRectPath(ctx, cx - ew / 2, cy - eh / 2, ew, eh, 5);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - ew / 2 + 2, cy - eh / 2 + 2);
    ctx.lineTo(cx, cy + 2);
    ctx.lineTo(cx + ew / 2 - 2, cy - eh / 2 + 2);
    ctx.stroke();
  } else if (app === 'YouTube') {
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.13, cy - size * 0.17);
    ctx.lineTo(cx + size * 0.2, cy);
    ctx.lineTo(cx - size * 0.13, cy + size * 0.17);
    ctx.closePath();
    ctx.fill();
  } else {
    // Banque
    ctx.font = `700 ${Math.round(size * 0.52)}px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('€', cx, cy + 2);
  }

  ctx.restore();
}

function renderNotification(
  ctx: CanvasRenderingContext2D,
  config: AssetConfig,
  t: number,
  duration: number
): void {
  const isDark = config.theme === 'dark';
  const data = config.notification;
  const cardW = 920;
  const bodyFont = `400 26px ${FONT_SANS}`;
  ctx.font = bodyFont;
  const lines = wrapText(ctx, data.body, cardW - 180).slice(0, 3);
  const cardH = Math.max(176, 94 + lines.length * 36);
  const cardX = (BASE_W - cardW) / 2;
  const targetY = (BASE_H - cardH) / 2 - 40;

  const dropP = invLerp(0, 0.72, t);
  const springY = lerp(-240, targetY, springPop(dropP));
  const scalePop = lerp(0.88, 1, springPop(dropP));

  ctx.save();
  ctx.translate(BASE_W / 2, springY + cardH / 2);
  ctx.scale(scalePop, scalePop);
  ctx.translate(-BASE_W / 2, -(springY + cardH / 2));
  ctx.globalAlpha *= clamp(invLerp(0, 0.22, t), 0, 1);

  const glassGrad = ctx.createLinearGradient(cardX, springY, cardX, springY + cardH);
  if (isDark) {
    glassGrad.addColorStop(0, 'rgba(42, 42, 48, 0.94)');
    glassGrad.addColorStop(1, 'rgba(26, 26, 30, 0.96)');
  } else {
    glassGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    glassGrad.addColorStop(1, 'rgba(244, 244, 248, 0.95)');
  }

  const border = isDark ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.85)';
  drawElevatedCard(ctx, cardX, springY, cardW, cardH, 42, glassGrad, border, isDark, 1.15);

  // Subtle specular glass sheen sweep
  const sheenP = invLerp(duration * 0.22, duration * 0.62, t);
  if (sheenP > 0 && sheenP < 1) {
    ctx.save();
    roundRectPath(ctx, cardX, springY, cardW, cardH, 42);
    ctx.clip();
    const sx = lerp(cardX - 240, cardX + cardW + 240, easeInOutCubic(sheenP));
    const sheen = ctx.createLinearGradient(sx - 120, springY, sx + 120, springY + cardH);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, isDark ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.55)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(cardX, springY, cardW, cardH);
    ctx.restore();
  }

  // App squircle icon
  const iconSize = 86;
  drawNotificationAppIcon(
    ctx,
    cardX + 34,
    springY + (cardH - iconSize) / 2,
    iconSize,
    data.app
  );

  // Title & time
  const textX = cardX + 146;
  const titleY = springY + 36;
  ctx.font = `700 27px ${FONT_SANS}`;
  ctx.fillStyle = isDark ? '#F5F5F7' : '#1D1D1F';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(data.title, textX, titleY);

  ctx.font = `500 20px ${FONT_SANS}`;
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.48)' : 'rgba(0,0,0,0.45)';
  ctx.textAlign = 'right';
  ctx.fillText(data.timeLabel, cardX + cardW - 36, titleY + 4);

  // Body lines
  ctx.font = bodyFont;
  ctx.fillStyle = isDark ? 'rgba(245,245,247,0.86)' : 'rgba(29,29,31,0.82)';
  ctx.textAlign = 'left';
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], textX, titleY + 42 + i * 36);
  }

  ctx.restore();
}

// ─────────────────────────────────────────────────────────────
// 6. YouTube Comment Card Renderer
// ─────────────────────────────────────────────────────────────

function renderYouTubeComment(
  ctx: CanvasRenderingContext2D,
  config: AssetConfig,
  t: number
): void {
  const isDark = config.theme === 'dark';
  const data = config.youtubeComment;
  const cardW = 1000;
  const pad = 44;
  const textXOffset = 106;
  const bodyFont = `400 29px ${FONT_SANS}`;
  const lineH = 42;

  ctx.font = bodyFont;
  const lines = wrapText(ctx, data.text, cardW - pad * 2 - textXOffset);
  const pinnedH = data.pinned ? 36 : 0;
  const cardH = clamp(pad * 2 + pinnedH + 56 + lines.length * lineH + 62, 260, 740);
  const cardX = (BASE_W - cardW) / 2;
  const cardY = (BASE_H - cardH) / 2;

  const enter = springPop(invLerp(0, 0.52, t));

  ctx.save();
  ctx.translate(BASE_W / 2, BASE_H / 2);
  ctx.scale(lerp(0.92, 1, enter), lerp(0.92, 1, enter));
  ctx.translate(-BASE_W / 2, -BASE_H / 2 + lerp(24, 0, easeOutCubic(invLerp(0, 0.45, t))));
  ctx.globalAlpha *= clamp(invLerp(0, 0.25, t), 0, 1);

  const bg = isDark ? '#181818' : '#FFFFFF';
  const border = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)';
  drawElevatedCard(ctx, cardX, cardY, cardW, cardH, 30, bg, border, isDark);

  let topY = cardY + pad;

  if (data.pinned) {
    ctx.font = `500 19px ${FONT_SANS}`;
    ctx.fillStyle = isDark ? '#AAAAAA' : '#606060';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(L('📌  Épinglé par la chaîne', '📌  Pinned by the channel'), cardX + pad + textXOffset, topY);
    topY += pinnedH;
  }

  // Avatar
  drawAvatar(
    ctx,
    cardX + pad + 38,
    topY + 40,
    38,
    data.author,
    '#FF0033',
    '#D91B42'
  );

  // Author & timeAgo
  const contentX = cardX + pad + textXOffset;
  ctx.font = `700 23px ${FONT_SANS}`;
  ctx.fillStyle = isDark ? '#F1F1F1' : '#0F0F0F';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(data.author, contentX, topY + 6);
  const aw = ctx.measureText(data.author).width;

  ctx.font = `400 20px ${FONT_SANS}`;
  ctx.fillStyle = isDark ? '#AAAAAA' : '#606060';
  ctx.fillText(data.timeAgo, contentX + aw + 14, topY + 8);

  // Comment text
  ctx.font = bodyFont;
  ctx.fillStyle = isDark ? '#F1F1F1' : '#0F0F0F';
  const bodyY = topY + 48;
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], contentX, bodyY + i * lineH);
  }

  // Action row (thumbs up, likes, thumbs down, Répondre, Creator Heart)
  const actY = bodyY + lines.length * lineH + 22;
  ctx.font = `500 21px ${FONT_SANS}`;
  ctx.fillStyle = isDark ? '#D4D4D8' : '#3F3F46';
  ctx.textBaseline = 'middle';

  // Thumbs up
  ctx.fillText('👍', contentX, actY + 14);
  ctx.fillStyle = isDark ? '#AAAAAA' : '#606060';
  ctx.fillText(data.likes, contentX + 34, actY + 14);
  const likesW = ctx.measureText(data.likes).width;

  ctx.fillText('👎', contentX + 54 + likesW, actY + 14);

  ctx.font = `600 19px ${FONT_SANS}`;
  ctx.fillText(L('Répondre', 'Reply'), contentX + 114 + likesW, actY + 14);

  // Popping creator heart badge
  if (data.hearted) {
    const heartP = invLerp(0.75, 1.32, t);
    if (heartP > 0.01) {
      const pop = springPop(heartP);
      const hx = contentX + 242 + likesW;
      const hy = actY + 14;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.scale(lerp(0.3, 1, pop), lerp(0.3, 1, pop));
      ctx.translate(-hx, -hy);
      ctx.globalAlpha *= clamp(invLerp(0, 0.3, heartP), 0, 1);

      drawAvatar(ctx, hx, hy, 18, 'FF', '#1D1D1F', '#3A3A3C');
      // Red heart badge bottom-right
      ctx.beginPath();
      ctx.arc(hx + 13, hy + 11, 10, 0, Math.PI * 2);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.font = `700 16px ${FONT_SANS}`;
      ctx.fillStyle = '#FF0033';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('♥', hx + 13, hy + 12);
      ctx.restore();
    }
  }

  ctx.restore();
}

// ─────────────────────────────────────────────────────────────
// 7. Google Search Bar + Typewriter & Dropdown Renderer
// ─────────────────────────────────────────────────────────────

function renderGoogleSearch(
  ctx: CanvasRenderingContext2D,
  config: AssetConfig,
  t: number,
  duration: number
): void {
  const isDark = config.theme === 'dark';
  const data = config.googleSearch;
  const barW = 1080;
  const barH = 92;
  const rowH = 68;
  const suggestions = data.suggestions.slice(0, 4);

  const typeStart = 0.25;
  const typeEnd = Math.min(duration * 0.5, 2.35);
  const typeP = invLerp(typeStart, typeEnd, t);
  const charCount = Math.round(data.query.length * easeOutCubic(typeP));
  const typedText = data.query.slice(0, charCount);

  const dropStart = Math.max(0.7, typeEnd * 0.58);
  const dropP = easeOutCubic(invLerp(dropStart, dropStart + 0.55, t));
  const dropdownH = suggestions.length > 0 ? (suggestions.length * rowH + 24) * dropP : 0;

  const totalH = barH + dropdownH;
  const cardX = (BASE_W - barW) / 2;
  const cardY = (BASE_H - (barH + suggestions.length * rowH + 24)) / 2 + 20;

  const enter = springPop(invLerp(0, 0.45, t));

  ctx.save();
  ctx.translate(BASE_W / 2, cardY + barH / 2);
  ctx.scale(lerp(0.92, 1, enter), lerp(0.92, 1, enter));
  ctx.translate(-BASE_W / 2, -(cardY + barH / 2));
  ctx.globalAlpha *= clamp(invLerp(0, 0.22, t), 0, 1);

  const bg = isDark ? '#202124' : '#FFFFFF';
  const border = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.09)';
  const radius = lerp(46, 30, dropP);

  drawElevatedCard(ctx, cardX, cardY, barW, totalH, radius, bg, border, isDark);

  // Magnifying glass icon (left)
  const gx = cardX + 46;
  const gy = cardY + barH / 2;
  ctx.save();
  ctx.strokeStyle = '#4285F4';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.arc(gx - 3, gy - 3, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(gx + 6, gy + 6);
  ctx.lineTo(gx + 15, gy + 15);
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();

  // Typed query + blinking caret
  const textX = cardX + 86;
  ctx.font = `400 30px ${FONT_SANS}`;
  ctx.fillStyle = isDark ? '#E8EAED' : '#1F1F1F';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  // Clip text area so ultra-long queries never collide with right icons
  ctx.save();
  ctx.beginPath();
  ctx.rect(textX, cardY + 10, barW - 190, barH - 20);
  ctx.clip();
  ctx.fillText(typedText, textX, gy);

  const caretVisible = typeP < 1 || Math.floor(t * 2.2) % 2 === 0;
  if (caretVisible) {
    const tw = ctx.measureText(typedText).width;
    ctx.fillStyle = '#4285F4';
    ctx.fillRect(textX + tw + 4, gy - 19, 3, 38);
  }
  ctx.restore();

  // Subtle Google-style 4-color dots icon on right
  const dots = ['#4285F4', '#EA4335', '#FBBC05', '#34A853'];
  for (let d = 0; d < dots.length; d++) {
    ctx.beginPath();
    ctx.arc(cardX + barW - 88 + d * 16, gy, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = dots[d];
    ctx.fill();
  }

  // Suggestions dropdown
  if (dropP > 0.02 && suggestions.length > 0) {
    ctx.save();
    roundRectPath(ctx, cardX, cardY, barW, totalH, radius);
    ctx.clip();

    // Hairline divider
    ctx.beginPath();
    ctx.moveTo(cardX + 28, cardY + barH);
    ctx.lineTo(cardX + barW - 28, cardY + barH);
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    for (let i = 0; i < suggestions.length; i++) {
      const s = suggestions[i];
      const sp = easeOutCubic(invLerp(dropStart + i * 0.08, dropStart + 0.36 + i * 0.08, t));
      const ry = cardY + barH + 10 + i * rowH;

      ctx.save();
      ctx.globalAlpha *= sp;

      // Active hover highlight on suggestion #0 once typing completes
      if (i === 0 && typeP > 0.8) {
        const hoverA = invLerp(0.8, 1, typeP);
        roundRectPath(ctx, cardX + 16, ry + 4, barW - 32, rowH - 8, 14);
        ctx.fillStyle = isDark
          ? `rgba(255,255,255,${0.07 * hoverA})`
          : `rgba(66,133,244,${0.08 * hoverA})`;
        ctx.fill();
      }

      // Small glass icon
      ctx.strokeStyle = isDark ? '#9AA0A6' : '#70757A';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cardX + 46, ry + rowH / 2 - 2, 8.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cardX + 52, ry + rowH / 2 + 4);
      ctx.lineTo(cardX + 58, ry + rowH / 2 + 10);
      ctx.stroke();

      ctx.font = i === 0 ? `600 25px ${FONT_SANS}` : `400 25px ${FONT_SANS}`;
      ctx.fillStyle = isDark ? '#E8EAED' : '#202124';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(s, textX, ry + rowH / 2);
      ctx.restore();
    }
    ctx.restore();
  }

  ctx.restore();
}

// ─────────────────────────────────────────────────────────────
// 8. Editorial Press / Wikipedia Highlighted Article Renderer
// ─────────────────────────────────────────────────────────────

function renderPressArticle(
  ctx: CanvasRenderingContext2D,
  config: AssetConfig,
  t: number,
  duration: number
): void {
  const isDark = config.theme === 'dark';
  const data = config.pressArticle;
  const cardW = 1160;
  const padX = 76;
  const padY = 62;

  const headFont = `700 44px ${FONT_SERIF}`;
  const bodyFontSize = 29;
  const bodyFont = `400 ${bodyFontSize}px ${FONT_SERIF}`;
  const headLineH = 54;
  const bodyLineH = 48;

  ctx.font = headFont;
  const headLines = wrapText(ctx, data.headline, cardW - padX * 2);
  ctx.font = bodyFont;
  const bodyLines = wrapText(ctx, data.body, cardW - padX * 2);

  const cardH = clamp(
    padY * 2 + 78 + headLines.length * headLineH + 34 + bodyLines.length * bodyLineH + 20,
    420,
    920
  );
  const cardX = (BASE_W - cardW) / 2;
  const cardY = (BASE_H - cardH) / 2;

  const enter = easeOutCubic(invLerp(0, 0.55, t));
  const camP = clamp(t / Math.max(duration, 1), 0, 1);
  const zoom = data.cameraZoom ? lerp(0.98, 1.075, easeInOutCubic(camP)) : 1.0;
  const tilt = data.cameraZoom ? lerp(-0.016, 0.004, easeOutCubic(camP)) : 0;

  ctx.save();
  ctx.translate(BASE_W / 2, BASE_H / 2);
  ctx.rotate(tilt);
  ctx.scale(zoom * lerp(0.94, 1, enter), zoom * lerp(0.94, 1, enter));
  ctx.translate(-BASE_W / 2, -BASE_H / 2 + lerp(28, 0, enter));
  ctx.globalAlpha *= clamp(invLerp(0, 0.28, t), 0, 1);

  // Warm archival paper card
  const paperGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  if (isDark) {
    paperGrad.addColorStop(0, '#1C1C20');
    paperGrad.addColorStop(1, '#141417');
  } else {
    paperGrad.addColorStop(0, '#FCFBF7');
    paperGrad.addColorStop(1, '#F6F2E8');
  }
  const border = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(60, 48, 30, 0.14)';
  drawElevatedCard(ctx, cardX, cardY, cardW, cardH, 16, paperGrad, border, isDark, 1.25);

  // Subtle horizontal editorial texture rules
  ctx.save();
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.clip();
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.015)' : 'rgba(110, 90, 60, 0.025)';
  for (let ly = cardY + 24; ly < cardY + cardH; ly += 14) {
    ctx.fillRect(cardX, ly, cardW, 1);
  }
  ctx.restore();

  // Masthead row
  const topY = cardY + padY;
  ctx.font = `700 18px ${FONT_SANS}`;
  ctx.fillStyle = isDark ? '#E4E4E7' : '#1C1917';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(data.publication.toUpperCase(), cardX + padX, topY);

  ctx.font = `500 17px ${FONT_SANS}`;
  ctx.fillStyle = isDark ? '#A1A1AA' : '#78716C';
  ctx.textAlign = 'right';
  ctx.fillText(data.date.toUpperCase(), cardX + cardW - padX, topY + 1);

  // Classic newspaper double rule
  const ruleY = topY + 34;
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.72)' : '#1C1917';
  ctx.fillRect(cardX + padX, ruleY, cardW - padX * 2, 3);
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(28, 25, 23, 0.28)';
  ctx.fillRect(cardX + padX, ruleY + 6, cardW - padX * 2, 1);

  // Headline
  const headY = ruleY + 32;
  ctx.font = headFont;
  ctx.fillStyle = isDark ? '#FAFAF9' : '#111111';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  for (let i = 0; i < headLines.length; i++) {
    ctx.fillText(headLines[i], cardX + padX, headY + i * headLineH);
  }

  // Body + fluorescent highlighter sweep
  const bodyY = headY + headLines.length * headLineH + 28;
  ctx.font = bodyFont;
  const sweepStart = duration * 0.18;
  const sweepEnd = duration * 0.62;
  const sweepP = invLerp(sweepStart, sweepEnd, t);

  drawHighlightedTextBlock(
    ctx,
    data.body,
    cardX + padX,
    bodyY,
    cardW - padX * 2,
    bodyLineH,
    bodyFontSize,
    isDark ? '#E7E5E4' : '#292524',
    data.highlightPhrase,
    data.highlightColor || '#FACC15',
    sweepP,
    isDark
  );

  ctx.restore();
}

// ─────────────────────────────────────────────────────────────
// 9. Redacted Classified Dossier Renderer
// ─────────────────────────────────────────────────────────────

interface RedactedSegment {
  text: string;
  secret: boolean;
}

function parseRedactedLine(line: string): RedactedSegment[] {
  const regex = /\[([^\]]+)\]/g;
  const segs: RedactedSegment[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null = regex.exec(line);
  while (match !== null) {
    if (match.index > lastIdx) {
      segs.push({ text: line.slice(lastIdx, match.index), secret: false });
    }
    segs.push({ text: match[1], secret: true });
    lastIdx = match.index + match[0].length;
    match = regex.exec(line);
  }
  if (lastIdx < line.length) {
    segs.push({ text: line.slice(lastIdx), secret: false });
  }
  // If user didn't put [brackets], redact the final 35% of the line automatically
  if (segs.length === 1 && !segs[0].secret && line.length > 14) {
    const splitAt = Math.floor(line.length * 0.58);
    return [
      { text: line.slice(0, splitAt), secret: false },
      { text: line.slice(splitAt), secret: true },
    ];
  }
  return segs;
}

function renderRedacted(
  ctx: CanvasRenderingContext2D,
  config: AssetConfig,
  t: number,
  duration: number
): void {
  const isDark = config.theme === 'dark';
  const data = config.redacted;
  const cardW = 1140;
  const padX = 72;
  const padY = 58;
  const lineH = 56;
  const lines = data.lines.slice(0, 6);
  const cardH = clamp(padY * 2 + 165 + lines.length * lineH + 54, 460, 860);
  const cardX = (BASE_W - cardW) / 2;
  const cardY = (BASE_H - cardH) / 2;

  // Stamp slam impact timing
  const stampStart = duration * 0.44;
  const stampP = invLerp(stampStart, stampStart + 0.24, t);
  const shakeDecay =
    stampP >= 1 ? Math.exp(-(t - (stampStart + 0.24)) * 14) : 0;
  const shakeX = Math.sin(t * 95) * 9 * shakeDecay;
  const shakeY = Math.cos(t * 82) * 7 * shakeDecay;

  const enter = easeOutCubic(invLerp(0, 0.45, t));

  ctx.save();
  ctx.translate(BASE_W / 2 + shakeX, BASE_H / 2 + shakeY);
  ctx.scale(lerp(0.94, 1, enter), lerp(0.94, 1, enter));
  ctx.translate(-BASE_W / 2, -BASE_H / 2);
  ctx.globalAlpha *= clamp(invLerp(0, 0.24, t), 0, 1);

  const bg = isDark ? '#151518' : '#F2ECE0';
  const border = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(40, 35, 25, 0.22)';
  drawElevatedCard(ctx, cardX, cardY, cardW, cardH, 10, bg, border, isDark, 1.2);

  // Corner registration crop marks
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(28, 25, 23, 0.28)';
  ctx.lineWidth = 2;
  const m = 22;
  const corners: [number, number, number, number][] = [
    [cardX + 18, cardY + 18, 1, 1],
    [cardX + cardW - 18, cardY + 18, -1, 1],
    [cardX + 18, cardY + cardH - 18, 1, -1],
    [cardX + cardW - 18, cardY + cardH - 18, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * m);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * m, cy);
    ctx.stroke();
  }

  // Top dossier bar
  const topY = cardY + padY;
  ctx.font = `700 19px ${FONT_MONO}`;
  ctx.fillStyle = isDark ? '#A1A1AA' : '#57534E';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(data.docCode, cardX + padX, topY);

  roundRectPath(ctx, cardX + cardW - padX - 188, topY - 6, 188, 34, 4);
  ctx.fillStyle = '#DC2626';
  ctx.fill();
  ctx.font = `700 16px ${FONT_MONO}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TOP SECRET // 04', cardX + cardW - padX - 94, topY + 11);

  // Title
  ctx.font = `700 32px ${FONT_MONO}`;
  ctx.fillStyle = isDark ? '#FAFAF9' : '#18181B';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(data.title, cardX + padX, topY + 52);

  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.28)' : '#18181B';
  ctx.fillRect(cardX + padX, topY + 102, cardW - padX * 2, 3);
  ctx.fillRect(cardX + padX, topY + 109, cardW - padX * 2, 1);

  // Classified lines with animating black redaction bars
  const bodyTop = topY + 144;
  ctx.font = `500 24px ${FONT_MONO}`;
  const maxW = cardW - padX * 2;

  for (let i = 0; i < lines.length; i++) {
    const segs = parseRedactedLine(lines[i]);
    const ly = bodyTop + i * lineH;
    let curX = cardX + padX;
    const animStart = duration * 0.14 + i * 0.24;
    const barAnim = easeInOutCubic(invLerp(animStart, animStart + 0.55, t));

    ctx.save();
    ctx.beginPath();
    ctx.rect(cardX + padX, ly - 10, maxW, lineH);
    ctx.clip();

    for (const seg of segs) {
      const sw = ctx.measureText(seg.text).width;
      if (!seg.secret) {
        ctx.fillStyle = isDark ? '#E4E4E7' : '#1C1917';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(seg.text, curX, ly);
      } else {
        // Subtle highlight behind revealed secret text
        if (data.revealMode && barAnim > 0.15) {
          ctx.fillStyle = isDark
            ? 'rgba(250, 204, 21, 0.18)'
            : 'rgba(250, 204, 21, 0.35)';
          ctx.fillRect(curX - 4, ly - 4, sw + 8, 34);
        }
        ctx.fillStyle = isDark ? '#FEF08A' : '#111111';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(seg.text, curX, ly);

        // Black censor bar: peels away when revealMode=true, sweeps in when revealMode=false
        const barCover = data.revealMode ? 1 - barAnim : barAnim;
        if (barCover > 0.005) {
          const bw = (sw + 10) * barCover;
          const bx = data.revealMode ? curX - 5 + (sw + 10 - bw) : curX - 5;
          ctx.fillStyle = isDark ? '#050506' : '#111113';
          ctx.fillRect(bx, ly - 6, bw, 38);
        }
      }
      curX += sw;
    }
    ctx.restore();
  }

  // Slamming angled red rubber stamp
  if (stampP > 0.001 && data.stampText.trim()) {
    const sScale = lerp(2.5, 1.0, easeOutBack(stampP, 1.1));
    const stampAlpha = clamp(invLerp(0, 0.35, stampP), 0, 1) * 0.88;
    const sx = cardX + cardW - padX - 180;
    const sy = cardY + cardH - 110;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.19);
    ctx.scale(sScale, sScale);
    ctx.globalAlpha *= stampAlpha;

    ctx.font = `800 38px ${FONT_MONO}`;
    const tw = ctx.measureText(data.stampText.toUpperCase()).width;
    const boxW = tw + 56;
    const boxH = 74;

    roundRectPath(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 8);
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 6;
    ctx.stroke();

    roundRectPath(ctx, -boxW / 2 + 7, -boxH / 2 + 7, boxW - 14, boxH - 14, 4);
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#DC2626';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(data.stampText.toUpperCase(), 0, 2);
    ctx.restore();
  }

  ctx.restore();
}

// ─────────────────────────────────────────────────────────────
// 10. Animated Horizontal Documentary Timeline Renderer
// ─────────────────────────────────────────────────────────────

function renderTimeline(
  ctx: CanvasRenderingContext2D,
  config: AssetConfig,
  t: number,
  duration: number
): void {
  const isDark = config.theme === 'dark';
  const data = config.timeline;
  const accent = config.accentColor || '#0071E3';
  const milestones = data.milestones.slice(0, 5);
  const count = Math.max(1, milestones.length);

  const stageW = 1600;
  const stageX = (BASE_W - stageW) / 2;
  const axisY = BASE_H * 0.56;

  // Heading
  const headP = easeOutCubic(invLerp(0, 0.5, t));
  ctx.save();
  ctx.globalAlpha *= headP;
  const headY = 190 + lerp(22, 0, headP);

  // Subtle accent pill above heading
  roundRectPath(ctx, BASE_W / 2 - 42, headY - 26, 84, 6, 3);
  ctx.fillStyle = accent;
  ctx.fill();

  ctx.font = `700 50px ${FONT_SANS}`;
  ctx.fillStyle = isDark ? '#F5F5F7' : '#1D1D1F';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(data.heading, BASE_W / 2, headY);
  ctx.restore();

  // Horizontal axis track
  const lineStartX = stageX + 110;
  const lineEndX = stageX + stageW - 110;
  const lineLen = lineEndX - lineStartX;
  const progress = easeInOutCubic(invLerp(0.2, duration * 0.68, t));

  // Background track
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(lineStartX, axisY);
  ctx.lineTo(lineEndX, axisY);
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(29,29,31,0.12)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Active glowing accent line
  const activeEndX = lineStartX + lineLen * progress;
  const lineGrad = ctx.createLinearGradient(lineStartX, axisY, activeEndX, axisY);
  lineGrad.addColorStop(0, hexToRgba(accent, 0.65));
  lineGrad.addColorStop(1, accent);
  ctx.beginPath();
  ctx.moveTo(lineStartX, axisY);
  ctx.lineTo(activeEndX, axisY);
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Playhead glow tip
  if (progress > 0.01 && progress < 0.995) {
    ctx.beginPath();
    ctx.arc(activeEndX, axisY, 15, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(accent, 0.25);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(activeEndX, axisY, 7, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();
  }
  ctx.restore();

  // Milestones
  const cardW = clamp((stageW - 100) / count - 28, 260, 350);
  for (let i = 0; i < milestones.length; i++) {
    const ms = milestones[i];
    const frac = count === 1 ? 0.5 : i / (count - 1);
    const nx = lineStartX + lineLen * frac;
    const nodeReach = invLerp(frac * 0.85, frac * 0.85 + 0.16, progress);
    if (nodeReach <= 0.001) continue;

    const pop = springPop(nodeReach);
    const isLatest =
      i === milestones.length - 1
        ? progress > 0.85
        : progress >= frac && progress < (i + 1) / (count - 1);

    // Expanding concentric ring
    ctx.save();
    ctx.beginPath();
    ctx.arc(nx, axisY, lerp(10, 26, pop), 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(accent, isLatest ? 0.24 : 0.12);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(nx, axisY, 12 * clamp(pop, 0, 1.15), 0, Math.PI * 2);
    ctx.fillStyle = isDark ? '#1D1D1F' : '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = accent;
    ctx.stroke();
    ctx.restore();

    // Year pill above node
    const pillY = axisY - 82 + lerp(16, 0, easeOutCubic(nodeReach));
    ctx.save();
    ctx.globalAlpha *= clamp(invLerp(0, 0.4, nodeReach), 0, 1);
    ctx.font = `700 26px ${FONT_SANS}`;
    const yw = ctx.measureText(ms.year).width + 36;
    roundRectPath(ctx, nx - yw / 2, pillY, yw, 46, 23);
    ctx.fillStyle = isLatest ? accent : isDark ? '#27272A' : '#1D1D1F';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ms.year, nx, pillY + 23.5);
    ctx.restore();

    // Detail card below node
    ctx.save();
    ctx.font = `400 20px ${FONT_SANS}`;
    const subLines = wrapText(ctx, ms.subtitle, cardW - 40).slice(0, 3);
    const ch = 78 + subLines.length * 28;
    const cx = nx - cardW / 2;
    const cy = axisY + 46 + lerp(26, 0, easeOutCubic(nodeReach));

    ctx.globalAlpha *= clamp(invLerp(0, 0.45, nodeReach), 0, 1);
    const cBg = isDark ? '#1C1C1F' : '#FFFFFF';
    const cBorder = isLatest
      ? hexToRgba(accent, 0.65)
      : isDark
        ? 'rgba(255,255,255,0.1)'
        : 'rgba(0,0,0,0.08)';
    drawElevatedCard(ctx, cx, cy, cardW, ch, 22, cBg, cBorder, isDark, 0.7);

    ctx.font = `700 23px ${FONT_SANS}`;
    ctx.fillStyle = isDark ? '#F5F5F7' : '#1D1D1F';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(ms.title, cx + 22, cy + 22);

    ctx.font = `400 19px ${FONT_SANS}`;
    ctx.fillStyle = isDark ? 'rgba(245,245,247,0.68)' : 'rgba(29,29,31,0.64)';
    for (let li = 0; li < subLines.length; li++) {
      ctx.fillText(subLines[li], cx + 22, cy + 56 + li * 28);
    }
    ctx.restore();
  }
}

// ─────────────────────────────────────────────────────────────
// 11. Animated Counter + Glowing Bezier Sparkline Renderer
// ─────────────────────────────────────────────────────────────

function renderCounter(
  ctx: CanvasRenderingContext2D,
  config: AssetConfig,
  t: number,
  duration: number
): void {
  const isDark = config.theme === 'dark';
  const data = config.counter;
  const trendColor = data.chartPositive ? '#34C759' : '#FF3B30';

  const cardW = 1040;
  const cardH = data.showChart ? 580 : 340;
  const cardX = (BASE_W - cardW) / 2;
  const cardY = (BASE_H - cardH) / 2;

  const enter = springPop(invLerp(0, 0.5, t));

  ctx.save();
  ctx.translate(BASE_W / 2, BASE_H / 2);
  ctx.scale(lerp(0.92, 1, enter), lerp(0.92, 1, enter));
  ctx.translate(-BASE_W / 2, -BASE_H / 2 + lerp(24, 0, easeOutCubic(invLerp(0, 0.45, t))));
  ctx.globalAlpha *= clamp(invLerp(0, 0.22, t), 0, 1);

  const bg = isDark ? '#141418' : '#FFFFFF';
  const border = isDark ? 'rgba(255,255,255,0.11)' : 'rgba(0,0,0,0.08)';
  drawElevatedCard(ctx, cardX, cardY, cardW, cardH, 38, bg, border, isDark, 1.15);

  const padX = 64;
  const padY = 54;

  // Label
  ctx.font = `600 20px ${FONT_SANS}`;
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.54)' : 'rgba(29,29,31,0.52)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(data.label.toUpperCase(), cardX + padX, cardY + padY);

  // Rolling counter value
  const countP = easeOutQuint(invLerp(0.15, duration * 0.65, t));
  const currentVal = lerp(data.startValue, data.endValue, countP);
  const displayStr = `${data.prefix}${formatFrenchNumber(currentVal)}${data.suffix}`;

  ctx.font = `700 96px ${FONT_SANS}`;
  // Auto-shrink slightly if string is very long
  const maxNumW = cardW - padX * 2;
  let fontSize = 96;
  while (ctx.measureText(displayStr).width > maxNumW && fontSize > 48) {
    fontSize -= 6;
    ctx.font = `700 ${fontSize}px ${FONT_SANS}`;
  }
  ctx.fillStyle = isDark ? '#F5F5F7' : '#1D1D1F';
  ctx.fillText(displayStr, cardX + padX, cardY + padY + 42);

  // Delta badge
  if (data.deltaText.trim()) {
    const dp = springPop(invLerp(0.42, 0.95, t));
    const arrow = data.chartPositive ? '▲ ' : '▼ ';
    const pillText = arrow + data.deltaText;
    ctx.font = `600 22px ${FONT_SANS}`;
    const pw = ctx.measureText(pillText).width + 34;
    const px = cardX + padX;
    const py = cardY + padY + 48 + fontSize + 18;

    ctx.save();
    ctx.translate(px + pw / 2, py + 22);
    ctx.scale(lerp(0.75, 1, dp), lerp(0.75, 1, dp));
    ctx.translate(-(px + pw / 2), -(py + 22));
    ctx.globalAlpha *= clamp(invLerp(0, 0.4, dp), 0, 1);

    roundRectPath(ctx, px, py, pw, 44, 22);
    ctx.fillStyle = hexToRgba(trendColor, isDark ? 0.2 : 0.13);
    ctx.fill();

    ctx.fillStyle = trendColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillText, px + pw / 2, py + 22.5);
    ctx.restore();
  }

  // Glowing smooth Bezier sparkline chart
  if (data.showChart) {
    const chartX = cardX + padX;
    const chartW = cardW - padX * 2;
    const chartY = cardY + cardH - 210;
    const chartH = 152;

    // Subtle horizontal gridlines
    ctx.save();
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    ctx.lineWidth = 1.5;
    for (let g = 0; g <= 3; g++) {
      const gy = chartY + (chartH / 3) * g;
      ctx.beginPath();
      ctx.moveTo(chartX, gy);
      ctx.lineTo(chartX + chartW, gy);
      ctx.stroke();
    }
    ctx.restore();

    const normPts = data.chartPositive
      ? [0.12, 0.22, 0.18, 0.36, 0.31, 0.54, 0.48, 0.72, 0.68, 0.88, 0.96]
      : [0.92, 0.84, 0.87, 0.71, 0.75, 0.58, 0.62, 0.41, 0.45, 0.24, 0.14];

    const pts = normPts.map((ny, i) => ({
      x: chartX + (chartW / (normPts.length - 1)) * i,
      y: chartY + chartH - ny * chartH,
    }));

    const drawP = easeInOutCubic(invLerp(0.22, duration * 0.68, t));
    const clipW = chartW * drawP;

    if (clipW > 2) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(chartX - 4, chartY - 24, clipW + 8, chartH + 48);
      ctx.clip();

      // Build smooth curve path
      const traceCurve = (): void => {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 0; i < pts.length - 1; i++) {
          const p0 = pts[i];
          const p1 = pts[i + 1];
          const mx = (p0.x + p1.x) / 2;
          ctx.bezierCurveTo(mx, p0.y, mx, p1.y, p1.x, p1.y);
        }
      };

      // Area fill underneath
      traceCurve();
      ctx.lineTo(pts[pts.length - 1].x, chartY + chartH);
      ctx.lineTo(pts[0].x, chartY + chartH);
      ctx.closePath();
      const areaGrad = ctx.createLinearGradient(0, chartY, 0, chartY + chartH);
      areaGrad.addColorStop(0, hexToRgba(trendColor, isDark ? 0.32 : 0.22));
      areaGrad.addColorStop(1, hexToRgba(trendColor, 0));
      ctx.fillStyle = areaGrad;
      ctx.fill();

      // Glowing stroke
      traceCurve();
      ctx.shadowColor = hexToRgba(trendColor, 0.65);
      ctx.shadowBlur = 18;
      ctx.strokeStyle = trendColor;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();

      // Interpolate live tip position for glowing tracking dot
      const exactIdx = drawP * (pts.length - 1);
      const i0 = Math.min(pts.length - 2, Math.floor(exactIdx));
      const frac = exactIdx - i0;
      const p0 = pts[i0];
      const p1 = pts[i0 + 1];
      const tipX = lerp(p0.x, p1.x, frac);
      // Smooth cubic hermite Y matching our horizontal-tangent Bezier
      const s = frac * frac * (3 - 2 * frac);
      const tipY = lerp(p0.y, p1.y, s);

      const pulse = 1 + 0.18 * Math.sin(t * 6.5);
      ctx.beginPath();
      ctx.arc(tipX, tipY, 18 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(trendColor, 0.24);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(tipX, tipY, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = trendColor;
      ctx.stroke();
    }
  }

  ctx.restore();
}

// ─────────────────────────────────────────────────────────────
// 12. Minimalist Lower Third + Hand-Drawn Callout Arrow
// ─────────────────────────────────────────────────────────────

function renderLowerThird(
  ctx: CanvasRenderingContext2D,
  config: AssetConfig,
  t: number,
  duration: number
): void {
  const isDark = config.theme === 'dark';
  const data = config.lowerThird;
  const accent = config.accentColor || '#0071E3';

  const anchorX = 150;
  const anchorY = 820;

  ctx.font = `700 42px ${FONT_SANS}`;
  const nameW = ctx.measureText(data.name).width;
  ctx.font = `500 24px ${FONT_SANS}`;
  const roleW = ctx.measureText(data.role).width;
  const contentW = Math.max(nameW, roleW);

  const barP = easeOutCubic(invLerp(0, 0.42, t));
  const cardP = easeOutCubic(invLerp(0.1, 0.62, t));
  const nameP = easeOutCubic(invLerp(0.2, 0.72, t));
  const roleP = easeOutCubic(invLerp(0.32, 0.85, t));

  ctx.save();

  if (data.style === 'apple') {
    const padL = 44;
    const padR = 48;
    const cardW = clamp(contentW + padL + padR, 360, 960);
    const cardH = 136;

    // Frosted Keynote pill card
    ctx.save();
    ctx.globalAlpha *= cardP;
    const bg = isDark ? 'rgba(26, 26, 30, 0.94)' : 'rgba(255, 255, 255, 0.95)';
    const border = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.08)';
    drawElevatedCard(
      ctx,
      anchorX + lerp(-24, 0, cardP),
      anchorY,
      cardW,
      cardH,
      26,
      bg,
      border,
      isDark
    );
    ctx.restore();

    // Growing left accent vertical bar
    const barH = 82 * barP;
    roundRectPath(ctx, anchorX + 20, anchorY + (cardH - barH) / 2, 7, barH, 4);
    ctx.fillStyle = accent;
    ctx.fill();

    // Masked crisp Name reveal
    ctx.save();
    ctx.beginPath();
    ctx.rect(anchorX + padL, anchorY + 18, cardW - padL - 20, 56);
    ctx.clip();
    ctx.font = `700 40px ${FONT_SANS}`;
    ctx.fillStyle = isDark ? '#F5F5F7' : '#1D1D1F';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.globalAlpha *= nameP;
    ctx.fillText(data.name, anchorX + padL, anchorY + 26 + lerp(44, 0, nameP));
    ctx.restore();

    // Masked crisp Role reveal
    ctx.save();
    ctx.beginPath();
    ctx.rect(anchorX + padL, anchorY + 76, cardW - padL - 20, 44);
    ctx.clip();
    ctx.font = `500 23px ${FONT_SANS}`;
    ctx.fillStyle = isDark ? 'rgba(245,245,247,0.68)' : 'rgba(29,29,31,0.62)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.globalAlpha *= roleP;
    ctx.fillText(data.role, anchorX + padL, anchorY + 80 + lerp(32, 0, roleP));
    ctx.restore();
  } else if (data.style === 'documentary') {
    const boxW = clamp(contentW + 72, 380, 980);
    // Bold editorial block + hairline rule
    ctx.save();
    const wipeW = boxW * cardP;
    ctx.fillStyle = isDark ? '#111114' : '#1D1D1F';
    ctx.fillRect(anchorX, anchorY, wipeW, 74);

    // Leading accent stripe
    ctx.fillStyle = accent;
    ctx.fillRect(anchorX, anchorY, 12, 74 * barP);

    // Name inside dark editorial ribbon
    ctx.save();
    ctx.beginPath();
    ctx.rect(anchorX + 28, anchorY, Math.max(0, wipeW - 36), 74);
    ctx.clip();
    ctx.font = `700 38px ${FONT_SANS}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha *= nameP;
    ctx.fillText(data.name.toUpperCase(), anchorX + 32, anchorY + 38);
    ctx.restore();

    // Expanding hairline rule + Role strip underneath
    const subW = clamp(roleW + 52, 260, boxW);
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.92)' : '#FFFFFF';
    ctx.fillRect(anchorX, anchorY + 74, subW * roleP, 48);

    ctx.save();
    ctx.beginPath();
    ctx.rect(anchorX + 24, anchorY + 74, Math.max(0, subW * roleP - 28), 48);
    ctx.clip();
    ctx.font = `600 22px ${FONT_SANS}`;
    ctx.fillStyle = '#1D1D1F';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(data.role, anchorX + 28, anchorY + 99);
    ctx.restore();
    ctx.restore();
  } else {
    // 'podcast' rounded studio capsule with live mic waveform bars
    const cardW = clamp(contentW + 170, 420, 980);
    const cardH = 128;

    ctx.save();
    ctx.globalAlpha *= cardP;
    const bg = isDark ? '#1C1C21' : '#FFFFFF';
    const border = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)';
    drawElevatedCard(
      ctx,
      anchorX + lerp(-20, 0, cardP),
      anchorY,
      cardW,
      cardH,
      64,
      bg,
      border,
      isDark
    );

    // Circular waveform badge left
    const bx = anchorX + 64;
    const by = anchorY + cardH / 2;
    ctx.beginPath();
    ctx.arc(bx, by, 40, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();

    // 5 animated live audio bars
    for (let b = 0; b < 5; b++) {
      const h = 14 + 22 * Math.abs(Math.sin(t * 6.4 + b * 1.1));
      roundRectPath(ctx, bx - 22 + b * 10, by - h / 2, 5.5, h, 3);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    }

    ctx.font = `700 36px ${FONT_SANS}`;
    ctx.fillStyle = isDark ? '#F5F5F7' : '#1D1D1F';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.globalAlpha *= nameP;
    ctx.fillText(data.name, anchorX + 126, anchorY + 26 + lerp(16, 0, nameP));

    ctx.font = `600 21px ${FONT_SANS}`;
    ctx.fillStyle = accent;
    ctx.globalAlpha *= roleP;
    ctx.fillText(data.role, anchorX + 126, anchorY + 74 + lerp(12, 0, roleP));
    ctx.restore();
  }

  // Optional hand-drawn animated callout arrow + subtle sketch arc
  if (data.showCalloutArrow) {
    const arrowStart = Math.min(0.65, duration * 0.22);
    const arrowP = easeOutCubic(invLerp(arrowStart, arrowStart + 0.85, t));
    if (arrowP > 0.01) {
      const startX = anchorX + Math.min(contentW + 150, 560);
      const startY = anchorY + 46;
      const ctrlX = startX + 140;
      const ctrlY = startY - 22;
      const endX = startX + 210;
      const endY = startY - 195;

      ctx.save();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = hexToRgba(accent, 0.35);
      ctx.shadowBlur = 12;

      // Progressive curved shaft using dash reveal
      const approxLen = 360;
      ctx.setLineDash([approxLen]);
      ctx.lineDashOffset = approxLen * (1 - arrowP);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
      ctx.stroke();

      // Hand-drawn arrowhead draws in final 30%
      const headP = invLerp(0.68, 1, arrowP);
      if (headP > 0.01) {
        ctx.setLineDash([]);
        ctx.globalAlpha *= headP;
        ctx.beginPath();
        ctx.moveTo(endX - 30, endY + 22);
        ctx.lineTo(endX, endY);
        ctx.lineTo(endX + 18, endY + 34);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  ctx.restore();
}

// ─────────────────────────────────────────────────────────────
// Main Exported 60 FPS Frame Renderer
// ─────────────────────────────────────────────────────────────

export function renderAssetFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  config: AssetConfig,
  timeSec: number
): void {
  if (width <= 0 || height <= 0) return;

  const duration = clamp(config.durationSec || 5, 1, 30);
  const t = clamp(timeSec, 0, duration);

  // 1. Render backdrop (supports true transparent alpha!)
  drawBackdrop(ctx, width, height, config.backdrop);

  // 2. Smooth exit fade in the final 0.32s so video exports never hard-cut on a timeline
  const exitWindow = Math.min(0.32, duration * 0.12);
  const exitAlpha =
    t > duration - exitWindow
      ? easeOutCubic(invLerp(duration, duration - exitWindow, t))
      : 1;

  // 3. Transform from logical 1920x1080 space to target canvas size + user scale
  const { scale: fitScale, offsetX, offsetY } = assetLayout(config.assetId, width, height);
  const userScale = clamp(config.scale || 1.0, 0.5, 1.5);

  ctx.save();
  ctx.globalAlpha = exitAlpha;
  ctx.translate(offsetX, offsetY);
  ctx.scale(fitScale, fitScale);

  // Apply user scale around the focal point (lower-left anchor for lower-third, center for others)
  const pivotX = config.assetId === 'lower-third' ? 360 : BASE_W / 2;
  const pivotY = config.assetId === 'lower-third' ? 880 : BASE_H / 2;
  ctx.translate(pivotX, pivotY);
  ctx.scale(userScale, userScale);
  ctx.translate(-pivotX, -pivotY);

  switch (config.assetId) {
    case 'imessage':
      renderIMessage(ctx, config, t, duration);
      break;
    case 'twitch':
      renderTwitch(ctx, config, t, duration);
      break;
    case 'discord':
      renderDiscord(ctx, config, t);
      break;
    case 'tweet':
      renderTweet(ctx, config, t, duration);
      break;
    case 'notification':
      renderNotification(ctx, config, t, duration);
      break;
    case 'youtube-comment':
      renderYouTubeComment(ctx, config, t);
      break;
    case 'google-search':
      renderGoogleSearch(ctx, config, t, duration);
      break;
    case 'press-article':
      renderPressArticle(ctx, config, t, duration);
      break;
    case 'redacted':
      renderRedacted(ctx, config, t, duration);
      break;
    case 'timeline':
      renderTimeline(ctx, config, t, duration);
      break;
    case 'counter':
      renderCounter(ctx, config, t, duration);
      break;
    case 'lower-third':
      renderLowerThird(ctx, config, t, duration);
      break;
    case 'kinetic-title':
      renderKineticTitle(ctx, config, t, duration);
      break;
    case 'chapter-bar':
      renderChapterBar(ctx, config, t, duration);
      break;
    case 'countdown':
      renderCountdown(ctx, config, t, duration);
      break;
    case 'quote':
      renderQuote(ctx, config, t, duration);
      break;
    case 'light-leak':
      renderLightLeak(ctx, config, t, duration);
      break;
  }

  ctx.restore();
}
