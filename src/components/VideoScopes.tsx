import { L } from '../lib/i18n';
import React, { useEffect, useRef, useState } from 'react';
import { Segmented } from './ui';

/**
 * Broadcast-style scopes drawn from the graded preview:
 * luma waveform, RGB parade and a BT.709 vectorscope with the skin-tone line.
 */

type ScopeKind = 'waveform' | 'parade' | 'vector';

interface VideoScopesProps {
  sample: (width: number, height: number) => ImageData | null;
}

const W = 512;
const H = 200;

export const VideoScopes: React.FC<VideoScopesProps> = ({ sample }) => {
  const [kind, setKind] = useState<ScopeKind>('waveform');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const kindRef = useRef(kind);
  kindRef.current = kind;

  useEffect(() => {
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 120) return; // ~8 updates per second is plenty
      last = now;
      const c = canvasRef.current;
      const ctx = c?.getContext('2d');
      const vec = kindRef.current === 'vector';
      const img = vec ? sample(240, 135) : sample(kindRef.current === 'parade' ? 160 : 480, 150);
      if (!c || !ctx || !img) return;
      if (kindRef.current === 'vector') drawVectorscope(ctx, img);
      else drawWaveform(ctx, img, kindRef.current === 'parade');
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [sample]);

  return (
    <div className="rounded-[22px] bg-[#1d1d1f] p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-semibold text-white/70 pl-1">Scopes</span>
        <div className="[&_*]:!text-[11.5px]">
          <Segmented
            value={kind}
            onChange={setKind}
            options={[
              { id: 'waveform', label: L('Forme d’onde', 'Waveform') },
              { id: 'parade', label: L('Parade RVB', 'RGB parade') },
              { id: 'vector', label: 'Vectorscope' },
            ]}
          />
        </div>
      </div>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        className="w-full h-auto block rounded-[14px] bg-black"
        style={{ aspectRatio: `${W} / ${H}` }}
        aria-label={L('Scope vidéo', 'Video scope')}
      />
      <p className="text-[11px] leading-snug text-white/45 px-1">
        {kind === 'vector'
          ? L('Distance au centre = saturation. La ligne pointillée indique les tons chair.', 'Distance from center = saturation. The dotted line marks skin tones.')
          : L('Bas = noir (0 %), haut = blanc (100 %). Restez entre les deux lignes pour un rendu sans écrêtage.', 'Bottom = black (0%), top = white (100%). Stay between the two lines to avoid clipping.')}
      </p>
    </div>
  );
};

function drawGraticule(ctx: CanvasRenderingContext2D, top: number, bottom: number) {
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.font = '10px -apple-system, "Segoe UI", sans-serif';
  ctx.lineWidth = 1;
  for (const pct of [0, 25, 50, 75, 100]) {
    const y = Math.round(bottom - ((bottom - top) * pct) / 100) + 0.5;
    ctx.beginPath();
    ctx.moveTo(26, y);
    ctx.lineTo(W, y);
    ctx.stroke();
    ctx.fillText(String(pct), 4, y + 3);
  }
}

function drawWaveform(ctx: CanvasRenderingContext2D, img: ImageData, parade: boolean) {
  const top = 10;
  const bottom = H - 10;
  const span = bottom - top;
  const plotX = 28;
  const plotW = W - plotX - 4;
  const channels = parade ? 3 : 1;
  const colW = Math.floor(plotW / channels);
  const density = new Float32Array(W * H * channels);
  const { data, width: sw, height: sh } = img;

  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const i = (y * sw + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const values = parade ? [r, g, b] : [0.2126 * r + 0.7152 * g + 0.0722 * b];
      for (let c = 0; c < channels; c++) {
        const px = plotX + c * colW + Math.floor((x / sw) * (colW - (parade ? 6 : 0)));
        const py = Math.round(bottom - (values[c] / 255) * span);
        density[(c * H + py) * W + px] += 1;
      }
    }
  }

  const out = ctx.createImageData(W, H);
  const gain = 30 / sh;
  const tint: Array<[number, number, number]> = parade
    ? [
        [255, 70, 70],
        [70, 230, 110],
        [80, 140, 255],
      ]
    : [[150, 255, 170]];
  for (let c = 0; c < channels; c++) {
    for (let p = 0; p < W * H; p++) {
      const d = density[c * W * H + p];
      if (!d) continue;
      const a = 1 - Math.exp(-d * gain);
      const o = p * 4;
      out.data[o] = Math.min(255, out.data[o] + tint[c][0] * a);
      out.data[o + 1] = Math.min(255, out.data[o + 1] + tint[c][1] * a);
      out.data[o + 2] = Math.min(255, out.data[o + 2] + tint[c][2] * a);
      out.data[o + 3] = 255;
    }
  }
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  ctx.putImageData(out, 0, 0);
  drawGraticule(ctx, top, bottom);
}

function drawVectorscope(ctx: CanvasRenderingContext2D, img: ImageData) {
  const cx = W / 2;
  const cy = H / 2;
  const R = H / 2 - 10;
  const density = new Float32Array(W * H);
  const { data } = img;
  // BT.709 colour-difference, scaled so 100 % saturated primaries reach the edge
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] / 255;
    const g = data[i + 1] / 255;
    const b = data[i + 2] / 255;
    const u = -0.1146 * r - 0.3854 * g + 0.5 * b;
    const v = 0.5 * r - 0.4542 * g - 0.0458 * b;
    const x = Math.round(cx + u * 2 * R);
    const y = Math.round(cy - v * 2 * R);
    if (x >= 0 && x < W && y >= 0 && y < H) density[y * W + x] += 1;
  }
  const out = ctx.createImageData(W, H);
  for (let p = 0; p < W * H; p++) {
    const d = density[p];
    if (!d) continue;
    const a = 1 - Math.exp(-d * 0.35);
    out.data[p * 4] = 170 * a;
    out.data[p * 4 + 1] = 255 * a;
    out.data[p * 4 + 2] = 190 * a;
    out.data[p * 4 + 3] = 255;
  }
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  ctx.putImageData(out, 0, 0);

  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.moveTo(cx - R, cy);
  ctx.lineTo(cx + R, cy);
  ctx.moveTo(cx, cy - R);
  ctx.lineTo(cx, cy + R);
  ctx.stroke();

  // 75 % colour-bar targets
  ctx.font = '600 10px -apple-system, "Segoe UI", sans-serif';
  const targets: Array<[string, number, number, number]> = [
    ['R', 0.75, 0, 0],
    ['Mg', 0.75, 0, 0.75],
    ['B', 0, 0, 0.75],
    ['Cy', 0, 0.75, 0.75],
    ['V', 0, 0.75, 0],
    ['J', 0.75, 0.75, 0],
  ];
  for (const [label, r, g, b] of targets) {
    const u = -0.1146 * r - 0.3854 * g + 0.5 * b;
    const v = 0.5 * r - 0.4542 * g - 0.0458 * b;
    const x = cx + u * 2 * R;
    const y = cy - v * 2 * R;
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.strokeRect(x - 4, y - 4, 8, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillText(label, x + 7, y + 3);
  }

  // Skin-tone line (≈ 123° on a standard vectorscope)
  const skin = (123 * Math.PI) / 180;
  ctx.setLineDash([3, 4]);
  ctx.strokeStyle = 'rgba(255,190,140,0.55)';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(skin) * R, cy - Math.sin(skin) * R);
  ctx.stroke();
  ctx.setLineDash([]);
}
