import { L, Lf } from '../lib/i18n';
import React, { useEffect, useRef, useState } from 'react';
import { Download, ImageDown, RotateCcw } from 'lucide-react';
import type { ToolProps } from './ToolsTab';
import {
  DropZone,
  LABEL_CLS,
  PrimaryButton,
  SecondaryButton,
  SliderRow,
  Toggle,
  downloadBlob,
} from '../components/ui';

type PlatformId = 'tiktok' | 'reels' | 'shorts' | 'common' | 'broadcast';

interface Insets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/* Indicative UI overlays at native resolution (px). Platforms change their UI often:
   these values follow widely shared creator templates, not official specs. */
const VERTICAL: Record<Exclude<PlatformId, 'common' | 'broadcast'>, Insets> = {
  tiktok: { top: 150, bottom: 400, left: 60, right: 140 },
  reels: { top: 250, bottom: 440, left: 60, right: 120 },
  shorts: { top: 160, bottom: 400, left: 60, right: 140 },
};

const PLATFORMS: ReadonlyArray<{ id: PlatformId; label: string }> = [
  { id: 'tiktok', label: 'TikTok' },
  { id: 'reels', label: 'Reels' },
  { id: 'shorts', label: 'Shorts' },
  { id: 'common', label: L('Commun', 'All three') },
  { id: 'broadcast', label: '16:9 TV' },
];

function insetsFor(p: PlatformId): Insets {
  if (p === 'common') {
    const all = Object.values(VERTICAL);
    return {
      top: Math.max(...all.map((i) => i.top)),
      bottom: Math.max(...all.map((i) => i.bottom)),
      left: Math.max(...all.map((i) => i.left)),
      right: Math.max(...all.map((i) => i.right)),
    };
  }
  if (p === 'broadcast') return { top: 0, bottom: 0, left: 0, right: 0 };
  return VERTICAL[p];
}

const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif';

function drawGuides(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  platform: PlatformId,
  opts: { shade: number; showUi: boolean; showGrid: boolean; color: string }
): void {
  const { shade, showUi, showGrid, color } = opts;
  ctx.save();

  if (platform === 'broadcast') {
    // SMPTE-style action safe (93 %) and title safe (90 %)
    const zones = [
      { pct: 0.93, label: 'Action safe 93 %' },
      { pct: 0.9, label: 'Title safe 90 %' },
    ];
    ctx.fillStyle = `rgba(255, 59, 48, ${shade})`;
    const t = zones[1];
    const ix = (w * (1 - t.pct)) / 2;
    const iy = (h * (1 - t.pct)) / 2;
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.rect(ix, iy, w - ix * 2, h - iy * 2);
    ctx.fill('evenodd');
    for (const z of zones) {
      const x = (w * (1 - z.pct)) / 2;
      const y = (h * (1 - z.pct)) / 2;
      ctx.setLineDash(z.pct > 0.92 ? [18, 12] : []);
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.strokeRect(x, y, w - x * 2, h - y * 2);
      ctx.setLineDash([]);
      ctx.font = `600 26px ${FONT}`;
      ctx.fillStyle = color;
      ctx.textBaseline = 'top';
      ctx.fillText(z.label, x + 14, y + 12 + (z.pct > 0.92 ? 0 : 40));
    }
  } else {
    const i = insetsFor(platform);
    // Shaded unsafe area (even-odd: everything except the safe rectangle)
    ctx.fillStyle = `rgba(255, 59, 48, ${shade})`;
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.rect(i.left, i.top, w - i.left - i.right, h - i.top - i.bottom);
    ctx.fill('evenodd');

    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.setLineDash([22, 14]);
    ctx.strokeRect(i.left, i.top, w - i.left - i.right, h - i.top - i.bottom);
    ctx.setLineDash([]);

    ctx.font = `600 30px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textBaseline = 'top';
    ctx.fillText(L('Zone sûre', 'Safe zone'), i.left + 18, i.top + 16);

    if (showUi) drawMockUi(ctx, w, h, platform);
  }

  if (showGrid) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    for (let k = 1; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo((w / 3) * k, 0);
      ctx.lineTo((w / 3) * k, h);
      ctx.moveTo(0, (h / 3) * k);
      ctx.lineTo(w, (h / 3) * k);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Simplified, unbranded silhouettes of the platform UI to visualise what gets covered. */
function drawMockUi(ctx: CanvasRenderingContext2D, w: number, h: number, p: PlatformId): void {
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 8;

  // Top bar
  ctx.font = `600 34px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (p === 'tiktok' || p === 'common') ctx.fillText(L('Abonnements Pour toi', 'Following For You'), w / 2, 95);
  else if (p === 'reels') ctx.fillText('Reels', 150, 150);
  else ctx.fillText('', w / 2, 95);

  // Right action column
  const colX = w - 75;
  const startY = p === 'reels' ? h - 820 : h - 900;
  for (let k = 0; k < 5; k++) {
    ctx.beginPath();
    ctx.arc(colX, startY + k * 125, k === 0 ? 46 : 34, 0, Math.PI * 2);
    ctx.globalAlpha = k === 0 ? 0.95 : 0.85;
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Bottom caption block
  ctx.textAlign = 'left';
  ctx.font = `700 36px ${FONT}`;
  ctx.fillText('@votre_compte', 50, h - 330);
  ctx.font = `500 30px ${FONT}`;
  const lineW = [720, 560];
  lineW.forEach((lw, k) => {
    ctx.globalAlpha = 0.75;
    ctx.fillRect(50, h - 280 + k * 46, lw, 22);
  });
  ctx.globalAlpha = 1;
  // Bottom nav bar
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 0;
  ctx.fillRect(0, h - 150, w, 150);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let k = 0; k < 5; k++) {
    ctx.beginPath();
    ctx.arc((w / 5) * (k + 0.5), h - 80, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export const SafeZonesTool: React.FC<ToolProps> = ({ onNotify }) => {
  const [platform, setPlatform] = useState<PlatformId>('common');
  const [shade, setShade] = useState(0.32);
  const [showUi, setShowUi] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaKind, setMediaKind] = useState<'image' | 'video' | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const vertical = platform !== 'broadcast';
  const W = vertical ? 1080 : 1920;
  const H = vertical ? 1920 : 1080;

  useEffect(() => () => {
    if (mediaUrl) URL.revokeObjectURL(mediaUrl);
  }, [mediaUrl]);

  // Live render loop (handles playing video backgrounds)
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const c = canvasRef.current;
      const ctx = c?.getContext('2d');
      if (c && ctx) {
        ctx.clearRect(0, 0, W, H);
        // Background: user media (cover) or neutral gradient
        const src: CanvasImageSource | null =
          mediaKind === 'video' ? videoRef.current : mediaKind === 'image' ? imgRef.current : null;
        const sw = mediaKind === 'video' ? videoRef.current?.videoWidth ?? 0 : imgRef.current?.naturalWidth ?? 0;
        const sh = mediaKind === 'video' ? videoRef.current?.videoHeight ?? 0 : imgRef.current?.naturalHeight ?? 0;
        if (src && sw > 0 && sh > 0) {
          const s = Math.max(W / sw, H / sh);
          ctx.drawImage(src, (W - sw * s) / 2, (H - sh * s) / 2, sw * s, sh * s);
        } else {
          const g = ctx.createLinearGradient(0, 0, W, H);
          g.addColorStop(0, '#2c2c2e');
          g.addColorStop(1, '#1d1d1f');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, W, H);
        }
        drawGuides(ctx, W, H, platform, { shade, showUi, showGrid, color: '#FFFFFF' });
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [W, H, platform, shade, showUi, showGrid, mediaKind]);

  const handleFile = (file: File) => {
    const kind = file.type.startsWith('video') ? 'video' : file.type.startsWith('image') ? 'image' : null;
    if (!kind) {
      onNotify(L('Déposez une image ou une vidéo.', 'Drop an image or a video.'));
      return;
    }
    if (mediaUrl) URL.revokeObjectURL(mediaUrl);
    setMediaUrl(URL.createObjectURL(file));
    setMediaKind(kind);
  };

  const exportPng = (transparent: boolean) => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    if (!transparent && canvasRef.current) ctx.drawImage(canvasRef.current, 0, 0);
    else drawGuides(ctx, W, H, platform, { shade, showUi, showGrid, color: '#FFFFFF' });
    c.toBlob((blob) => {
      if (!blob) return;
      const name = `rushkit-zones-${platform}-${W}x${H}${transparent ? '-transparent' : ''}.png`;
      downloadBlob(blob, name);
      onNotify(Lf('PNG exporté : {0}', 'PNG exported: {0}', name));
    }, 'image/png');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-8 items-start">
      {/* Preview */}
      <div className="lg:sticky lg:top-[76px] flex justify-center rounded-[28px] bg-[#f5f5f7] border border-black/[0.04] p-6">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className={`block rounded-[18px] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.45)] ${
            vertical ? 'h-[min(72vh,720px)] w-auto' : 'w-full h-auto'
          }`}
        />
        {mediaKind === 'image' && mediaUrl && (
          <img ref={imgRef} src={mediaUrl} alt="" className="hidden" />
        )}
        {mediaKind === 'video' && mediaUrl && (
          <video ref={videoRef} src={mediaUrl} autoPlay muted loop playsInline className="hidden" />
        )}
      </div>

      {/* Controls */}
      <aside className="bg-[#f5f5f7] rounded-[28px] p-6 border border-black/[0.05] space-y-6">
        <div>
          <span className={LABEL_CLS}>{L('Plateforme', 'Platform')}</span>
          <div className="flex flex-wrap gap-1.5">
            {PLATFORMS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPlatform(p.id)}
                aria-pressed={platform === p.id}
                className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium border transition-colors cursor-pointer ${
                  platform === p.id
                    ? 'bg-[#1d1d1f] text-white border-[#1d1d1f]'
                    : 'bg-white text-[#1d1d1f] border-black/[0.06] hover:border-[#0071e3]/40'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <p className="mt-2.5 text-[12px] text-[#86868b] leading-relaxed">
            {platform === 'common'
              ? L('La zone la plus prudente : sûre sur TikTok, Reels et Shorts à la fois.', 'The most cautious zone: safe on TikTok, Reels and Shorts at once.')
              : platform === 'broadcast'
                ? L('Repères SMPTE : action safe 93 % et title safe 90 % pour le 16:9.', 'SMPTE guides: 93% action safe and 90% title safe for 16:9.')
                : L('Repères indicatifs : les interfaces des applications évoluent régulièrement.', 'Indicative guides: app interfaces change regularly.')}
          </p>
        </div>

        <DropZone
          accept="image/*,video/*"
          title={L('Tester avec votre plan', 'Test with your shot')}
          hint={L('Image ou vidéo · reste sur votre ordinateur', 'Image or video · stays on your computer')}
          onFile={handleFile}
          compact
        />
        {mediaUrl && (
          <SecondaryButton
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={() => {
              setMediaUrl(null);
              setMediaKind(null);
            }}
          >
            {L('Retirer le média', 'Remove media')}
          </SecondaryButton>
        )}

        <div className="space-y-4 pt-4 border-t border-black/[0.06]">
          <SliderRow
            label={L('Opacité des zones masquées', 'Covered-area opacity')}
            value={shade}
            min={0}
            max={0.8}
            step={0.01}
            format={(v) => `${Math.round(v * 100)} %`}
            onChange={setShade}
          />
          {vertical && (
            <Toggle label={L('Simuler l’interface', 'Simulate the app UI')} checked={showUi} onChange={setShowUi} />
          )}
          <Toggle label={L('Grille des tiers', 'Rule of thirds')} checked={showGrid} onChange={setShowGrid} />
        </div>

        <div className="pt-4 border-t border-black/[0.06] flex flex-wrap gap-2">
          <PrimaryButton icon={<Download className="w-3.5 h-3.5" />} onClick={() => exportPng(true)}>
            {L('Guides PNG transparent', 'Transparent PNG guides')}
          </PrimaryButton>
          <SecondaryButton
            icon={<ImageDown className="w-3.5 h-3.5" />}
            onClick={() => exportPng(false)}
          >
            {L('Capture avec le plan', 'Capture with the shot')}
          </SecondaryButton>
        </div>
        <p className="text-[12px] text-[#86868b] leading-relaxed">
          {L('Posez le PNG transparent sur une piste au-dessus de votre montage, puis désactivez-le avant l’export final.', 'Put the transparent PNG on a track above your edit, then disable it before the final export.')}
        </p>
      </aside>
    </div>
  );
};
