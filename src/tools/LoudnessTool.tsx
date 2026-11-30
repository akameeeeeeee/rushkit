import { L } from '../lib/i18n';
import React, { useMemo, useState } from 'react';
import { Download, Loader2, RotateCcw } from 'lucide-react';
import type { ToolProps } from './ToolsTab';
import { DropZone, PrimaryButton, SecondaryButton, downloadBlob } from '../components/ui';
import { decodeAudioFile, encodeWav, measureLoudness, type LoudnessResult } from './loudness';
import { fr } from '../lib/formatFr';

const TARGETS = [
  { id: 'youtube', label: 'YouTube', lufs: -14, peak: -1 },
  { id: 'spotify', label: 'Spotify', lufs: -14, peak: -1 },
  { id: 'social', label: 'TikTok / Reels', lufs: -14, peak: -1 },
  { id: 'apple', label: 'Apple Music / Podcasts', lufs: -16, peak: -1 },
  { id: 'tv', label: L('TV France · EBU R128', 'TV Europe · EBU R128'), lufs: -23, peak: -1 },
  { id: 'atsc', label: 'TV US · ATSC A/85', lufs: -24, peak: -2 },
  { id: 'netflix', label: 'Netflix / Amazon', lufs: -27, peak: -2 },
] as const;

const fmtDb = (v: number, d = 1) => (Number.isFinite(v) ? `${v > 0 ? '+' : ''}${fr(v, d)}` : '−∞');

const Stat: React.FC<{ label: string; value: string; unit: string; tone?: 'ok' | 'warn' | 'bad' }> = ({
  label,
  value,
  unit,
  tone,
}) => (
  <div className="rounded-2xl bg-white border border-black/[0.05] px-4 py-3.5">
    <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#86868b]">{label}</div>
    <div className="mt-1 flex items-baseline gap-1.5">
      <span
        className={`apple-num text-[26px] font-semibold tracking-[-0.03em] ${
          tone === 'bad' ? 'text-[#ff3b30]' : tone === 'warn' ? 'text-[#ff9500]' : 'text-[#1d1d1f]'
        }`}
      >
        {value}
      </span>
      <span className="text-[13px] text-[#86868b]">{unit}</span>
    </div>
  </div>
);

/** Short-term loudness over time, with the target line. */
const LoudnessCurve: React.FC<{ curve: Float32Array; target: number; duration: number }> = ({
  curve,
  target,
  duration,
}) => {
  const W = 1000;
  const H = 220;
  const min = -50;
  const max = 0;
  const y = (l: number) => H - ((Math.max(min, Math.min(max, l)) - min) / (max - min)) * H;
  // Downsample to ≤ 500 points for a light SVG
  const stride = Math.max(1, Math.ceil(curve.length / 500));
  let d = '';
  for (let i = 0; i < curve.length; i += stride) {
    const x = (i / Math.max(1, curve.length - 1)) * W;
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y(curve[i]).toFixed(1)} `;
  }
  const minutes = duration / 60;
  return (
    <div className="rounded-2xl bg-white border border-black/[0.05] p-4">
      <div className="flex justify-between text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#86868b] mb-2">
        <span>{L('Volume court terme (3 s)', 'Short-term loudness (3 s)')}</span>
        <span className="apple-num normal-case tracking-normal font-normal">
          {minutes >= 1 ? `${fr(minutes, 1)} min` : `${fr(duration, 1)} s`}
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[180px]" preserveAspectRatio="none">
        {[-10, -20, -30, -40].map((g) => (
          <line key={g} x1={0} x2={W} y1={y(g)} y2={y(g)} stroke="rgba(0,0,0,0.06)" strokeWidth={1} />
        ))}
        <line x1={0} x2={W} y1={y(target)} y2={y(target)} stroke="#34c759" strokeWidth={2} strokeDasharray="8 6" />
        <path d={d} fill="none" stroke="#0071e3" strokeWidth={2.2} vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="mt-1 flex justify-between text-[11px] text-[#86868b] apple-num">
        <span>0</span>
        <span className="text-[#34c759]">Cible {fr(target, 0)} LUFS</span>
        <span>{L('fin', 'end')}</span>
      </div>
    </div>
  );
};

export const LoudnessTool: React.FC<ToolProps> = ({ onNotify }) => {
  const [file, setFile] = useState<File | null>(null);
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const [result, setResult] = useState<LoudnessResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [targetId, setTargetId] = useState<(typeof TARGETS)[number]['id']>('youtube');

  const target = TARGETS.find((t) => t.id === targetId) ?? TARGETS[0];

  const analyse = async (f: File) => {
    setFile(f);
    setResult(null);
    setBusy(true);
    try {
      const buf = await decodeAudioFile(f);
      // Let the spinner paint before the synchronous measurement
      await new Promise((r) => setTimeout(r, 30));
      setBuffer(buf);
      setResult(measureLoudness(buf));
    } catch {
      onNotify(L('Impossible de lire l’audio de ce fichier.', 'Could not read the audio of this file.'));
      setFile(null);
    } finally {
      setBusy(false);
    }
  };

  const gainToTarget = result && Number.isFinite(result.integrated) ? target.lufs - result.integrated : 0;
  const peakAfter = result ? result.truePeakDb + gainToTarget : 0;
  const delta = result ? result.integrated - target.lufs : 0;
  const tone: 'ok' | 'warn' | 'bad' = Math.abs(delta) <= 1 ? 'ok' : Math.abs(delta) <= 3 ? 'warn' : 'bad';

  const verdict = useMemo(() => {
    if (!result || !Number.isFinite(result.integrated)) return null;
    if (Math.abs(delta) <= 1) return L(`Parfait pour ${target.label} : rien à changer.`, `Perfect for ${target.label}: nothing to change.`);
    if (delta > 0)
      return L(`${fr(delta, 1)} LU trop fort pour ${target.label} : la plateforme baissera le son. Baissez de ${fr(delta, 1)} dB.`, `${fr(delta, 1)} LU too loud for ${target.label}: the platform will turn it down. Lower by ${fr(delta, 1)} dB.`);
    return L(`${fr(-delta, 1)} LU trop faible pour ${target.label} : votre vidéo sonnera moins fort que les autres. Montez de ${fr(-delta, 1)} dB.`, `${fr(-delta, 1)} LU too quiet for ${target.label}: your video will sound quieter than others. Raise by ${fr(-delta, 1)} dB.`);
  }, [result, delta, target.label]);

  const exportNormalized = () => {
    if (!buffer || !file) return;
    const base = file.name.replace(/\.[^.]+$/, '');
    const name = `${base}-${target.lufs}LUFS.wav`;
    downloadBlob(encodeWav(buffer, gainToTarget), name);
    onNotify(
      peakAfter > target.peak
        ? L(`WAV exporté : ${name} — attention, crêtes au-dessus de ${target.peak} dBTP, ajoutez un limiteur.`, `WAV exported: ${name} — careful, peaks above ${target.peak} dBTP, add a limiter.`)
        : L(`WAV normalisé exporté : ${name}`, `Normalized WAV exported: ${name}`)
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-8 items-start">
      <div className="space-y-5">
        {!file && (
          <DropZone
            accept="audio/*,video/*"
            title={L('Déposez une vidéo ou un fichier audio', 'Drop a video or an audio file')}
            hint={L('MP4, MOV, WebM, WAV, MP3… · analyse 100 % locale', 'MP4, MOV, WebM, WAV, MP3… · 100% local analysis')}
            onFile={analyse}
          />
        )}
        {busy && (
          <div className="rounded-[28px] bg-[#f5f5f7] p-12 flex flex-col items-center gap-3 text-[#6e6e73]">
            <Loader2 className="w-6 h-6 animate-spin text-[#0071e3]" />
            <span className="text-[14px]">{L('Analyse du volume en cours…', 'Analyzing loudness…')}</span>
          </div>
        )}
        {result && (
          <>
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
              <Stat label={L('Intégré', 'Integrated')} value={fmtDb(result.integrated)} unit="LUFS" tone={tone} />
              <Stat label={L('Court terme max', 'Short-term max')} value={fmtDb(result.shortTermMax)} unit="LUFS" />
              <Stat label={L('Plage (LRA)', 'Range (LRA)')} value={fr(result.range, 1)} unit="LU" />
              <Stat
                label={L('Crête réelle', 'True peak')}
                value={fmtDb(result.truePeakDb)}
                unit="dBTP"
                tone={result.truePeakDb > target.peak ? 'warn' : undefined}
              />
            </div>
            <LoudnessCurve curve={result.shortTermCurve} target={target.lufs} duration={result.duration} />
          </>
        )}
      </div>

      <aside className="bg-[#f5f5f7] rounded-[28px] p-6 border border-black/[0.05] space-y-5">
        <div>
          <span className="block text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#6e6e73] mb-2">
            {L('Plateforme cible', 'Target platform')}
          </span>
          <div className="space-y-1.5">
            {TARGETS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTargetId(t.id)}
                className={`w-full flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[13.5px] font-medium border transition-colors cursor-pointer ${
                  t.id === targetId
                    ? 'bg-[#1d1d1f] text-white border-[#1d1d1f]'
                    : 'bg-white text-[#1d1d1f] border-black/[0.06] hover:border-[#0071e3]/40'
                }`}
              >
                <span>{t.label}</span>
                <span className={`apple-num ${t.id === targetId ? 'text-white/70' : 'text-[#86868b]'}`}>
                  {fr(t.lufs, 0)} LUFS
                </span>
              </button>
            ))}
          </div>
        </div>

        {verdict && (
          <div
            className={`rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed ${
              tone === 'ok'
                ? 'bg-[#34c759]/12 text-[#1d7a37]'
                : tone === 'warn'
                  ? 'bg-[#ff9500]/12 text-[#9a5a00]'
                  : 'bg-[#ff3b30]/10 text-[#b0241b]'
            }`}
          >
            {verdict}
          </div>
        )}

        {result && file && (
          <div className="space-y-3 pt-4 border-t border-black/[0.06]">
            <p className="text-[12.5px] text-[#6e6e73] truncate" title={file.name}>
              {file.name} · {result.channels === 1 ? 'mono' : `${result.channels} canaux`} ·{' '}
              {fr(result.sampleRate / 1000, 1)} kHz
            </p>
            <div className="flex flex-wrap gap-2">
              <PrimaryButton icon={<Download className="w-3.5 h-3.5" />} onClick={exportNormalized}>
                {L('Audio normalisé (.wav)', 'Normalized audio (.wav)')}
              </PrimaryButton>
              <SecondaryButton
                icon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={() => {
                  setFile(null);
                  setResult(null);
                  setBuffer(null);
                }}
              >
                {L('Autre fichier', 'Another file')}
              </SecondaryButton>
            </div>
            {peakAfter > target.peak && Math.abs(gainToTarget) > 0.05 && (
              <p className="text-[12px] text-[#9a5a00]">
                Après normalisation, les crêtes atteindraient {fmtDb(peakAfter)} dBTP : passez un limiteur
                dans votre logiciel pour rester sous {target.peak} dBTP.
              </p>
            )}
          </div>
        )}
        <p className="text-[12px] text-[#86868b] leading-relaxed">
          {L('Mesure ITU-R BS.1770 / EBU R128 (filtre K, seuils −70 LUFS et −10 LU). Crête réelle (true peak) mesurée avec un suréchantillonnage 4×. Netflix mesure le volume des dialogues : ici c’est le mélange complet, une bonne approximation.', 'ITU-R BS.1770 / EBU R128 measurement (K-filter, −70 LUFS and −10 LU gates). True peak measured with 4× oversampling. Netflix measures dialogue loudness: this is the full mix, a good approximation.')}
        </p>
      </aside>
    </div>
  );
};
