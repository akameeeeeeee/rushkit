import { L, Lf } from '../lib/i18n';
import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Download, GripVertical, X } from 'lucide-react';
import type { ToolProps } from './ToolsTab';
import {
  DropZone,
  INPUT_CLS,
  LABEL_CLS,
  PrimaryButton,
  SliderRow,
  downloadBlob,
} from '../components/ui';
import {
  applyLut,
  bakeLut,
  computeLabStats,
  loadImagePixels,
  lutToCube,
  makeTransfer,
  type MatchSettings,
} from './lutMatch';

interface Slot {
  name: string;
  url: string;
  data: ImageData;
}

const ImageSlot: React.FC<{
  label: string;
  hint: string;
  slot: Slot | null;
  onFile: (f: File) => void;
  onClear: () => void;
}> = ({ label, hint, slot, onFile, onClear }) => (
  <div>
    <span className={LABEL_CLS}>{label}</span>
    {slot ? (
      <div className="relative rounded-[18px] overflow-hidden border border-black/[0.06] bg-black aspect-video">
        <img src={slot.url} alt="" className="w-full h-full object-cover" />
        <button
          type="button"
          onClick={onClear}
          aria-label={`${L('Retirer', 'Remove')} ${label}`}
          className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/55 backdrop-blur-md text-white flex items-center justify-center cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
        <span className="absolute bottom-2 left-2 max-w-[80%] truncate rounded-full bg-black/55 backdrop-blur-md px-2.5 py-0.5 text-[11px] font-medium text-white/95">
          {slot.name}
        </span>
      </div>
    ) : (
      <DropZone accept="image/*,video/*" title={label} hint={hint} onFile={onFile} compact />
    )}
  </div>
);

export const LutCreatorTool: React.FC<ToolProps> = ({ onNotify }) => {
  const [source, setSource] = useState<Slot | null>(null);
  const [reference, setReference] = useState<Slot | null>(null);
  const [settings, setSettings] = useState<MatchSettings>({ strength: 1, luminance: 0.6, color: 1 });
  const [lutName, setLutName] = useState(L('Mon look', 'My look'));
  const [split, setSplit] = useState(0.5);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);

  const load = async (f: File, set: (s: Slot) => void) => {
    try {
      const { data, url } = await loadImagePixels(f, 960);
      set({ name: f.name, url, data });
    } catch {
      onNotify(L('Impossible de lire cette image ou vidéo.', 'Could not read this image or video.'));
    }
  };

  // Sliders stay fluid: the LUT is recomputed from a deferred copy of the settings
  const deferredSettings = useDeferredValue(settings);
  const srcStats = useMemo(() => (source ? computeLabStats(source.data.data) : null), [source]);
  const refStats = useMemo(() => (reference ? computeLabStats(reference.data.data) : null), [reference]);
  const lut = useMemo(() => {
    if (!srcStats || !refStats) return null;
    return bakeLut(makeTransfer(srcStats, refStats, deferredSettings));
  }, [srcStats, refStats, deferredSettings]);

  // Preview = the source run through the exact LUT that will be exported
  const graded = useMemo(() => {
    if (!source || !lut) return null;
    const out = new ImageData(source.data.width, source.data.height);
    applyLut(source.data.data, out.data, lut);
    return out;
  }, [source, lut]);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !source) return;
    c.width = source.data.width;
    c.height = source.data.height;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.putImageData(source.data, 0, 0);
    if (graded) {
      const x = Math.round(split * c.width);
      const tmp = document.createElement('canvas');
      tmp.width = c.width;
      tmp.height = c.height;
      tmp.getContext('2d')?.putImageData(graded, 0, 0);
      ctx.drawImage(tmp, x, 0, c.width - x, c.height, x, 0, c.width - x, c.height);
    }
  }, [source, graded, split]);

  const updateSplit = (clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setSplit(Math.min(0.98, Math.max(0.02, (clientX - r.left) / r.width)));
  };

  const exportCube = () => {
    if (!lut) return;
    const slug =
      lutName
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'rushkit-lut';
    const name = `${slug}.cube`;
    downloadBlob(new Blob([lutToCube(lut, lutName || 'RushKit LUT')], { type: 'text/plain' }), name);
    onNotify(Lf('LUT exportée : {0}', 'LUT exported: {0}', name));
  };

  const set = (patch: Partial<MatchSettings>) => setSettings((s) => ({ ...s, ...patch }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-8 items-start">
      {/* Preview */}
      <div className="lg:sticky lg:top-[76px]">
        {source ? (
          <div
            ref={stageRef}
            onPointerDown={(e) => {
              dragging.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateSplit(e.clientX);
            }}
            onPointerMove={(e) => dragging.current && updateSplit(e.clientX)}
            onPointerUp={() => {
              dragging.current = false;
            }}
            className="relative rounded-[28px] overflow-hidden bg-black border border-black/10 shadow-[0_24px_80px_-20px_rgba(0,0,0,0.22)] cursor-ew-resize select-none"
          >
            <canvas ref={canvasRef} className="block w-full h-auto" />
            {graded && (
              <>
                <div
                  className="pointer-events-none absolute top-0 bottom-0 w-[1.5px] bg-white/95 shadow-[0_0_12px_rgba(0,0,0,0.45)]"
                  style={{ left: `${split * 100}%` }}
                >
                  <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-white/90 backdrop-blur-md text-[#1d1d1f] shadow-[0_4px_16px_rgba(0,0,0,0.3)] flex items-center justify-center">
                    <GripVertical className="w-4 h-4" />
                  </div>
                </div>
                <span className="pointer-events-none absolute bottom-4 left-4 rounded-full bg-black/55 backdrop-blur-md border border-white/15 px-3 py-1 text-[11.5px] font-semibold text-white/95">
                  {L('Avant', 'Before')}
                </span>
                <span className="pointer-events-none absolute bottom-4 right-4 rounded-full bg-black/55 backdrop-blur-md border border-white/15 px-3 py-1 text-[11.5px] font-semibold text-white/95">
                  {L('Avec la LUT', 'With the LUT')}
                </span>
              </>
            )}
          </div>
        ) : (
          <div className="rounded-[28px] bg-[#f5f5f7] border border-black/[0.04] aspect-video flex flex-col items-center justify-center text-center px-8">
            <div className="flex items-center gap-3 text-[#86868b]">
              <span className="rounded-xl bg-white border border-black/[0.06] px-3 py-2 text-[13px] font-medium text-[#1d1d1f]">
                {L('Votre plan', 'Your shot')}
              </span>
              <ArrowRight className="w-4 h-4" />
              <span className="rounded-xl bg-white border border-black/[0.06] px-3 py-2 text-[13px] font-medium text-[#1d1d1f]">
                {L('Image de référence', 'Reference image')}
              </span>
              <ArrowRight className="w-4 h-4" />
              <span className="rounded-xl bg-[#1d1d1f] px-3 py-2 text-[13px] font-medium text-white">
                .cube
              </span>
            </div>
            <p className="mt-5 text-[14px] text-[#6e6e73] max-w-[440px] leading-relaxed">
              {L('Ajoutez votre plan et une image dont vous aimez les couleurs (un film, une photo). RushKit calcule la LUT qui transforme l’un en l’autre.', 'Add your shot and an image whose colors you like (a film, a photo). RushKit computes the LUT that turns one into the other.')}
            </p>
          </div>
        )}
      </div>

      {/* Controls */}
      <aside className="bg-[#f5f5f7] rounded-[28px] p-6 border border-black/[0.05] space-y-5">
        <ImageSlot
          label={L('1. Votre plan', '1. Your shot')}
          hint={L('Image ou vidéo à étalonner', 'Image or video to grade')}
          slot={source}
          onFile={(f) => void load(f, setSource)}
          onClear={() => setSource(null)}
        />
        <ImageSlot
          label={L('2. Image de référence', '2. Reference image')}
          hint={L('Capture de film, photo, moodboard…', 'Film still, photo, moodboard…')}
          slot={reference}
          onFile={(f) => void load(f, setReference)}
          onClear={() => setReference(null)}
        />

        <div className={`space-y-4 pt-4 border-t border-black/[0.06] ${lut ? '' : 'opacity-45 pointer-events-none'}`}>
          <SliderRow
            label={L('Intensité', 'Strength')}
            value={settings.strength}
            min={0}
            max={1}
            step={0.01}
            format={(v) => `${Math.round(v * 100)} %`}
            onChange={(strength) => set({ strength })}
          />
          <SliderRow
            label={L('Couleurs', 'Colors')}
            value={settings.color}
            min={0}
            max={1}
            step={0.01}
            format={(v) => `${Math.round(v * 100)} %`}
            onChange={(color) => set({ color })}
          />
          <SliderRow
            label={L('Lumière et contraste', 'Light and contrast')}
            value={settings.luminance}
            min={0}
            max={1}
            step={0.01}
            format={(v) => `${Math.round(v * 100)} %`}
            onChange={(luminance) => set({ luminance })}
          />
          <label className="block">
            <span className={LABEL_CLS}>{L('Nom de la LUT', 'LUT name')}</span>
            <input value={lutName} onChange={(e) => setLutName(e.target.value)} className={INPUT_CLS} />
          </label>
          <PrimaryButton icon={<Download className="w-3.5 h-3.5" />} onClick={exportCube} disabled={!lut}>
            {L('Exporter la LUT (.cube)', 'Export the LUT (.cube)')}
          </PrimaryButton>
          <p className="text-[12px] text-[#86868b] leading-relaxed">
            {L('LUT 3D 33×33×33 compatible Premiere Pro (Lumetri), DaVinci Resolve, Final Cut Pro, CapCut et OBS. À appliquer sur des images en Rec.709.', '33×33×33 3D LUT for Premiere Pro (Lumetri), DaVinci Resolve, Final Cut Pro, CapCut and OBS. Apply it to Rec.709 footage.')}
          </p>
        </div>
      </aside>
    </div>
  );
};
