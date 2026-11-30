export interface HistogramData {
  r: Uint32Array;
  g: Uint32Array;
  b: Uint32Array;
  luma: Uint32Array;
  max: number;
}

/**
 * Renders a DaVinci Resolve-inspired dark RGB + Luma overlapping filled-area
 * histogram scope with subtle 25% / 50% / 75% graticule grid lines.
 */
export function drawHistogramScope(
  canvas: HTMLCanvasElement,
  data: HistogramData
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  if (w < 4 || h < 4) return;

  const bins = Math.min(data.r.length, data.g.length, data.b.length, data.luma.length);
  if (bins < 2) return;

  // 1. Dark studio scope backdrop
  ctx.save();
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#07090e');
  bg.addColorStop(1, '#0b0e16');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const padTop = 6;
  const padBottom = 4;
  const plotH = Math.max(4, h - padTop - padBottom);

  // 2. Subtle 25% / 50% / 75% horizontal & vertical graticule grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i <= 3; i += 1) {
    const frac = i * 0.25;
    const gx = Math.round(w * frac) + 0.5;
    const gy = Math.round(padTop + plotH * frac) + 0.5;
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
  }
  ctx.stroke();

  // Subtle baseline
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.beginPath();
  ctx.moveTo(0, h - padBottom + 0.5);
  ctx.lineTo(w, h - padBottom + 0.5);
  ctx.stroke();

  // Tiny IRE labels when there is vertical room
  if (h >= 72 && w >= 140) {
    ctx.fillStyle = 'rgba(148, 163, 184, 0.36)';
    ctx.font = '600 9px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('75', 4, padTop + plotH * 0.25);
    ctx.fillText('50', 4, padTop + plotH * 0.5);
    ctx.fillText('25', 4, padTop + plotH * 0.75);
  }

  // 3. Robust peak normalization (ignore extreme 0/255 clipping spikes if possible)
  let robustMax = 1;
  const startIdx = bins > 8 ? 1 : 0;
  const endIdx = bins > 8 ? bins - 1 : bins;
  for (let i = startIdx; i < endIdx; i += 1) {
    if (data.r[i] > robustMax) robustMax = data.r[i];
    if (data.g[i] > robustMax) robustMax = data.g[i];
    if (data.b[i] > robustMax) robustMax = data.b[i];
  }
  const peak = Math.max(1, robustMax, data.max * 0.35);

  const drawChannel = (
    values: Uint32Array,
    fillStyle: string,
    strokeStyle: string,
    lineWidth: number
  ) => {
    const baseY = padTop + plotH;
    const stepX = w / (bins - 1);

    ctx.beginPath();
    ctx.moveTo(0, baseY);

    for (let i = 0; i < bins; i += 1) {
      // Gentle perceptual curve keeps subtle color detail legible
      const norm = Math.min(1, values[i] / peak);
      const shaped = Math.pow(norm, 0.72);
      const x = i * stepX;
      const y = baseY - shaped * plotH;

      if (i === 0) {
        ctx.lineTo(x, y);
      } else {
        const prevNorm = Math.min(1, values[i - 1] / peak);
        const prevY = baseY - Math.pow(prevNorm, 0.72) * plotH;
        const midX = (i - 0.5) * stepX;
        const midY = (prevY + y) * 0.5;
        ctx.quadraticCurveTo((i - 1) * stepX, prevY, midX, midY);
        if (i === bins - 1) {
          ctx.lineTo(x, y);
        }
      }
    }

    ctx.lineTo(w, baseY);
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();

    // Crisp top trace line
    ctx.beginPath();
    for (let i = 0; i < bins; i += 1) {
      const norm = Math.min(1, values[i] / peak);
      const x = i * stepX;
      const y = baseY - Math.pow(norm, 0.72) * plotH;
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        const prevNorm = Math.min(1, values[i - 1] / peak);
        const prevY = baseY - Math.pow(prevNorm, 0.72) * plotH;
        const midX = (i - 0.5) * stepX;
        const midY = (prevY + y) * 0.5;
        ctx.quadraticCurveTo((i - 1) * stepX, prevY, midX, midY);
        if (i === bins - 1) {
          ctx.lineTo(x, y);
        }
      }
    }
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  };

  // 4. Additive RGB overlapping fills (naturally blend into yellow/cyan/magenta/white)
  ctx.globalCompositeOperation = 'screen';
  drawChannel(data.r, 'rgba(239, 68, 68, 0.42)', 'rgba(248, 113, 113, 0.92)', 1.25);
  drawChannel(data.g, 'rgba(34, 197, 94, 0.40)', 'rgba(74, 222, 128, 0.90)', 1.25);
  drawChannel(data.b, 'rgba(59, 130, 246, 0.44)', 'rgba(96, 165, 250, 0.94)', 1.25);

  // 5. Crisp translucent Luma envelope overlay
  ctx.globalCompositeOperation = 'source-over';
  drawChannel(data.luma, 'rgba(248, 250, 252, 0.08)', 'rgba(241, 245, 249, 0.58)', 1.1);

  ctx.restore();
}
