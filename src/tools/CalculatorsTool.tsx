import { L, NUM_LOCALE } from '../lib/i18n';
import React, { useMemo, useState } from 'react';
import type { ToolProps } from './ToolsTab';
import { INPUT_CLS, LABEL_CLS, Segmented } from '../components/ui';
import { fr } from '../lib/formatFr';

const FPS_OPTIONS = [23.976, 24, 25, 29.97, 30, 48, 50, 59.94, 60, 100, 120, 240];

const Card: React.FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({
  title,
  subtitle,
  children,
}) => (
  <div className="rounded-[28px] bg-[#f5f5f7] border border-black/[0.04] p-7">
    <h2 className="text-[20px] font-semibold tracking-[-0.025em] text-[#1d1d1f]">{title}</h2>
    <p className="mt-1 text-[13.5px] text-[#6e6e73]">{subtitle}</p>
    <div className="mt-6 space-y-4">{children}</div>
  </div>
);

const Result: React.FC<{ label: string; value: string; big?: boolean }> = ({ label, value, big }) => (
  <div className="rounded-2xl bg-white border border-black/[0.05] px-4 py-3">
    <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#86868b]">{label}</div>
    <div
      className={`mt-0.5 apple-num font-semibold tracking-[-0.02em] text-[#1d1d1f] ${big ? 'text-[26px]' : 'text-[18px]'}`}
    >
      {value}
    </div>
  </div>
);

const NumberField: React.FC<{
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
  suffix?: string;
}> = ({ label, value, onChange, step = 1, suffix }) => (
  <label className="block">
    <span className={LABEL_CLS}>{label}</span>
    <div className="relative">
      <input
        type="number"
        value={Number.isFinite(value) ? value : 0}
        step={step}
        min={0}
        onChange={(e) => onChange(parseFloat(e.target.value.replace(',', '.')) || 0)}
        className={`${INPUT_CLS} apple-num ${suffix ? 'pr-14' : ''}`}
      />
      {suffix && (
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12.5px] text-[#86868b]">
          {suffix}
        </span>
      )}
    </div>
  </label>
);

const FpsSelect: React.FC<{ label: string; value: number; onChange: (v: number) => void }> = ({
  label,
  value,
  onChange,
}) => (
  <label className="block">
    <span className={LABEL_CLS}>{label}</span>
    <select
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className={`${INPUT_CLS} apple-num cursor-pointer`}
    >
      {FPS_OPTIONS.map((f) => (
        <option key={f} value={f}>
          {Number.isInteger(f) ? String(f) : fr(f, 3).replace(/0+$/, '')} {L('i/s', 'fps')}
        </option>
      ))}
    </select>
  </label>
);

function formatSize(mb: number): string {
  if (mb >= 1024) return `${fr(mb / 1024, 2)} ${L('Go', 'GB')}`;
  return `${fr(mb, mb < 10 ? 1 : 0)} ${L('Mo', 'MB')}`;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')} min`;
  if (m > 0) return `${m} min ${String(Math.round(r)).padStart(2, '0')} s`;
  return `${fr(r, 1)} s`;
}

/* ───────────── Poids ↔ débit ───────────── */
const SizeCalculator: React.FC = () => {
  const [mode, setMode] = useState<'size' | 'bitrate'>('size');
  const [minutes, setMinutes] = useState(3);
  const [seconds, setSeconds] = useState(0);
  const [videoMbps, setVideoMbps] = useState(12);
  const [audioKbps, setAudioKbps] = useState(192);
  const [targetMb, setTargetMb] = useState(25);

  const durationSec = minutes * 60 + seconds;
  const sizeMb = ((videoMbps * 1000 + audioKbps) * durationSec) / 8 / 1000;
  // Keep ~3 % for container overhead when computing a target bitrate
  const neededVideoMbps =
    durationSec > 0 ? Math.max(0, (targetMb * 8 * 1000 * 0.97) / durationSec - audioKbps) / 1000 : 0;

  return (
    <Card title={L('Poids et débit', 'File size & bitrate')} subtitle={L('Estimez la taille d’un export, ou le débit pour tenir dans une limite.', 'Estimate an export’s size, or the bitrate that fits a limit.')}>
      <Segmented
        value={mode}
        onChange={setMode}
        size="sm"
        options={[
          { id: 'size', label: L('Calculer le poids', 'Estimate size') },
          { id: 'bitrate', label: L('Viser une taille', 'Target a size') },
        ]}
      />
      <div className="grid grid-cols-2 gap-3">
        <NumberField label="Minutes" value={minutes} onChange={setMinutes} />
        <NumberField label={L('Secondes', 'Seconds')} value={seconds} onChange={setSeconds} />
      </div>
      {mode === 'size' ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <NumberField label={L('Débit vidéo', 'Video bitrate')} value={videoMbps} onChange={setVideoMbps} step={0.5} suffix="Mb/s" />
            <NumberField label={L('Débit audio', 'Audio bitrate')} value={audioKbps} onChange={setAudioKbps} step={32} suffix="kb/s" />
          </div>
          <Result label={L('Poids estimé', 'Estimated size')} value={formatSize(sizeMb)} big />
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <NumberField label={L('Taille visée', 'Target size')} value={targetMb} onChange={setTargetMb} suffix={L('Mo', 'MB')} />
            <NumberField label={L('Débit audio', 'Audio bitrate')} value={audioKbps} onChange={setAudioKbps} step={32} suffix="kb/s" />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { l: L('Discord 10 Mo', 'Discord 10 MB'), v: 10 },
              { l: L('E-mail 25 Mo', 'Email 25 MB'), v: 25 },
              { l: L('WhatsApp 100 Mo', 'WhatsApp 100 MB'), v: 100 },
            ].map((p) => (
              <button
                key={p.l}
                type="button"
                onClick={() => setTargetMb(p.v)}
                className="rounded-full bg-white border border-black/[0.06] px-3 py-1 text-[12px] font-medium text-[#1d1d1f] hover:border-[#0071e3]/40 cursor-pointer"
              >
                {p.l}
              </button>
            ))}
          </div>
          <Result
            label={L('Débit vidéo maximum', 'Max video bitrate')}
            value={neededVideoMbps > 0 ? `${fr(neededVideoMbps, 2)} Mb/s` : L('Durée trop longue', 'Too long')}
            big
          />
        </>
      )}
    </Card>
  );
};

/* ───────────── Timecode ───────────── */
function framesToTc(frames: number, fps: number): string {
  const base = Math.round(fps);
  const f = Math.max(0, Math.round(frames));
  const ff = f % base;
  const totalSec = Math.floor(f / base);
  const ss = totalSec % 60;
  const mm = Math.floor(totalSec / 60) % 60;
  const hh = Math.floor(totalSec / 3600);
  return [hh, mm, ss, ff].map((n) => String(n).padStart(2, '0')).join(':');
}

function tcToFrames(tc: string, fps: number): number | null {
  const parts = tc.trim().split(/[:;.]/).map((p) => parseInt(p, 10));
  if (parts.some((p) => Number.isNaN(p)) || parts.length === 0 || parts.length > 4) return null;
  while (parts.length < 4) parts.unshift(0);
  const [hh, mm, ss, ff] = parts;
  const base = Math.round(fps);
  return ((hh * 60 + mm) * 60 + ss) * base + ff;
}

const TimecodeCalculator: React.FC = () => {
  const [fps, setFps] = useState(25);
  const [tc, setTc] = useState('00:01:30:12');
  const [tcB, setTcB] = useState('00:00:45:00');

  const frames = tcToFrames(tc, fps);
  const framesB = tcToFrames(tcB, fps);
  const realSec = frames !== null ? frames / fps : null;

  return (
    <Card title="Timecode" subtitle={L('Convertissez un timecode en images et en secondes, additionnez des durées.', 'Convert a timecode to frames and seconds, add up durations.')}>
      <FpsSelect label={L('Cadence du projet', 'Project frame rate')} value={fps} onChange={setFps} />
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className={LABEL_CLS}>Timecode A</span>
          <input value={tc} onChange={(e) => setTc(e.target.value)} className={`${INPUT_CLS} apple-num`} />
        </label>
        <label className="block">
          <span className={LABEL_CLS}>Timecode B</span>
          <input value={tcB} onChange={(e) => setTcB(e.target.value)} className={`${INPUT_CLS} apple-num`} />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Result label={L('A en images', 'A in frames')} value={frames !== null ? frames.toLocaleString(NUM_LOCALE) : '—'} />
        <Result label={L('A en secondes', 'A in seconds')} value={realSec !== null ? `${fr(realSec, 3)} s` : '—'} />
        <Result
          label="A + B"
          value={frames !== null && framesB !== null ? framesToTc(frames + framesB, fps) : '—'}
        />
        <Result
          label="A − B"
          value={
            frames !== null && framesB !== null ? framesToTc(Math.abs(frames - framesB), fps) : '—'
          }
        />
      </div>
      <p className="text-[12px] text-[#86868b]">
        {L('Format HH:MM:SS:II, sans drop-frame. À 23,976 et 29,97 i/s, les secondes réelles tiennent compte de la cadence exacte.', 'HH:MM:SS:FF format, non-drop-frame. At 23.976 and 29.97 fps, real seconds use the exact frame rate.')}
      </p>
    </Card>
  );
};

/* ───────────── Ralenti / cadence ───────────── */
const SpeedCalculator: React.FC = () => {
  const [shotFps, setShotFps] = useState(120);
  const [timelineFps, setTimelineFps] = useState(24);
  const [clipSec, setClipSec] = useState(4);

  const speed = timelineFps / shotFps;
  const resultSec = clipSec / speed;

  return (
    <Card title={L('Ralenti', 'Slow motion')} subtitle={L('Quelle vitesse appliquer pour un ralenti parfaitement fluide ?', 'What speed gives perfectly smooth slow motion?')}>
      <div className="grid grid-cols-2 gap-3">
        <FpsSelect label={L('Filmé à', 'Shot at')} value={shotFps} onChange={setShotFps} />
        <FpsSelect label={L('Timeline à', 'Timeline at')} value={timelineFps} onChange={setTimelineFps} />
      </div>
      <NumberField label={L('Durée du plan filmé', 'Clip length')} value={clipSec} onChange={setClipSec} step={0.5} suffix="s" />
      <div className="grid grid-cols-2 gap-3">
        <Result label={L('Vitesse à régler', 'Speed to set')} value={`${fr(speed * 100, speed * 100 < 10 ? 2 : 1)} %`} big />
        <Result label={L('Durée du ralenti', 'Slow-motion length')} value={formatDuration(resultSec)} big />
      </div>
      <p className="text-[12px] text-[#86868b]">
        {speed > 1
          ? L('La cadence filmée est plus basse que celle de la timeline : le plan sera accéléré.', 'The shooting frame rate is lower than the timeline’s: the clip will play faster.')
          : L(`Ralenti ×${fr(1 / speed, 1)} sans image dupliquée ni interpolation.`, `${fr(1 / speed, 1)}× slow motion with no duplicated or interpolated frames.`)}
      </p>
    </Card>
  );
};

/* ───────────── Format d’image ───────────── */
const RATIOS = [
  { l: '16:9', w: 16, h: 9 },
  { l: '9:16', w: 9, h: 16 },
  { l: '1:1', w: 1, h: 1 },
  { l: '4:5', w: 4, h: 5 },
  { l: '2.39:1', w: 2.39, h: 1 },
  { l: '4:3', w: 4, h: 3 },
];

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

const AspectCalculator: React.FC = () => {
  const [ratio, setRatio] = useState(RATIOS[0]);
  const [width, setWidth] = useState(1920);
  const [srcW, setSrcW] = useState(3840);
  const [srcH, setSrcH] = useState(1600);

  const height = Math.round((width * ratio.h) / ratio.w / 2) * 2;
  const simplified = useMemo(() => {
    const w = Math.round(srcW);
    const h = Math.round(srcH);
    if (!w || !h) return '—';
    const g = gcd(w, h);
    const decimal = w / h;
    return `${w / g}:${h / g} · ${fr(decimal, 2)}:1`;
  }, [srcW, srcH]);

  return (
    <Card title={L('Format d’image', 'Aspect ratio')} subtitle={L('Calculez une hauteur à partir d’un ratio, ou identifiez le ratio d’une résolution.', 'Get a height from a ratio, or find the ratio of a resolution.')}>
      <div className="flex flex-wrap gap-1.5">
        {RATIOS.map((r) => (
          <button
            key={r.l}
            type="button"
            onClick={() => setRatio(r)}
            className={`rounded-full px-3 py-1 text-[12px] font-medium apple-num border cursor-pointer transition-colors ${
              ratio.l === r.l
                ? 'bg-[#1d1d1f] text-white border-[#1d1d1f]'
                : 'bg-white text-[#1d1d1f] border-black/[0.06] hover:border-[#0071e3]/40'
            }`}
          >
            {r.l}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <NumberField label={L('Largeur', 'Width')} value={width} onChange={setWidth} suffix="px" />
        <Result label={L('Hauteur', 'Height')} value={`${height} px`} />
      </div>
      <div className="pt-4 border-t border-black/[0.06] grid grid-cols-2 gap-3">
        <NumberField label={L('Résolution · largeur', 'Resolution · width')} value={srcW} onChange={setSrcW} suffix="px" />
        <NumberField label={L('Résolution · hauteur', 'Resolution · height')} value={srcH} onChange={setSrcH} suffix="px" />
      </div>
      <Result label="Ratio" value={simplified} />
    </Card>
  );
};

export const CalculatorsTool: React.FC<ToolProps> = () => (
  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
    <SizeCalculator />
    <TimecodeCalculator />
    <SpeedCalculator />
    <AspectCalculator />
  </div>
);
