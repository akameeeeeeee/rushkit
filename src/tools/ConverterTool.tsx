import { L } from '../lib/i18n';
import React, { useRef, useState } from 'react';
import { Download, FileVideo, Loader2, RotateCcw, X } from 'lucide-react';
import type { ToolProps } from './ToolsTab';
import {
  DropZone,
  INPUT_CLS,
  LABEL_CLS,
  PrimaryButton,
  ProgressBar,
  SecondaryButton,
  Segmented,
  Toggle,
  downloadBlob,
} from '../components/ui';
import { fr } from '../lib/formatFr';

type Container = 'mp4' | 'webm';
type QualityMode = 'high' | 'medium' | 'low' | 'target';

interface MediaInfo {
  duration: number;
  width: number;
  height: number;
  videoCodec: string | null;
  audioCodec: string | null;
}

const CODEC_NAMES: Record<string, string> = {
  avc: 'H.264',
  hevc: 'H.265',
  vp9: 'VP9',
  vp8: 'VP8',
  av1: 'AV1',
  prores: 'ProRes',
  aac: 'AAC',
  opus: 'Opus',
  mp3: 'MP3',
  flac: 'FLAC',
};

const fmtSize = (bytes: number) =>
  bytes >= 1024 ** 3 ? `${fr(bytes / 1024 ** 3, 2)} ${L('Go', 'GB')}` : `${fr(bytes / 1024 ** 2, 1)} ${L('Mo', 'MB')}`;

const fmtTime = (s: number) => {
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return m > 0 ? `${m} min ${String(r).padStart(2, '0')} s` : `${fr(s, 1)} s`;
};

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

export const ConverterTool: React.FC<ToolProps> = ({ onNotify }) => {
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<MediaInfo | null>(null);
  const [container, setContainer] = useState<Container>('mp4');
  const [shortSide, setShortSide] = useState<number>(0); // 0 = original
  const [quality, setQuality] = useState<QualityMode>('medium');
  const [targetMb, setTargetMb] = useState(25);
  const [keepAudio, setKeepAudio] = useState(true);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null);
  const cancelRef = useRef<(() => Promise<void>) | null>(null);

  const reset = () => {
    setFile(null);
    setInfo(null);
    setResult(null);
    setProgress(null);
  };

  const inspect = async (f: File) => {
    reset();
    setFile(f);
    try {
      const mb = await import('mediabunny');
      const input = new mb.Input({ source: new mb.BlobSource(f), formats: mb.ALL_FORMATS });
      const video = await input.getPrimaryVideoTrack();
      const audio = await input.getPrimaryAudioTrack();
      const duration = await input.computeDuration();
      setInfo({
        duration,
        width: video ? await video.getDisplayWidth() : 0,
        height: video ? await video.getDisplayHeight() : 0,
        videoCodec: video ? await video.getCodec() : null,
        audioCodec: audio ? await audio.getCodec() : null,
      });
      input.dispose();
      if (!video) onNotify(L('Aucune piste vidéo détectée dans ce fichier.', 'No video track found in this file.'));
    } catch {
      onNotify(L('Format non reconnu. Essayez un MP4, MOV, MKV ou WebM.', 'Unrecognized format. Try an MP4, MOV, MKV or WebM.'));
      reset();
    }
  };

  const outputSize = () => {
    if (!info || !shortSide) return { width: info?.width ?? 0, height: info?.height ?? 0 };
    const portrait = info.height > info.width;
    const scale = shortSide / Math.min(info.width, info.height);
    if (scale >= 1) return { width: info.width, height: info.height };
    return portrait
      ? { width: even(shortSide), height: even(info.height * scale) }
      : { width: even(info.width * scale), height: even(shortSide) };
  };

  const convert = async () => {
    if (!file || !info) return;
    setResult(null);
    setProgress(0);
    try {
      const mb = await import('mediabunny');
      const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
      const format =
        container === 'mp4'
          ? new mb.Mp4OutputFormat({ fastStart: 'in-memory' })
          : new mb.WebMOutputFormat();
      const output = new mb.Output({ format, target: new mb.BufferTarget() });

      const videoCodec = await mb.getFirstEncodableVideoCodec(
        container === 'mp4' ? ['avc', 'hevc', 'av1'] : ['vp9', 'av1', 'vp8']
      );
      if (!videoCodec) throw new Error(L('Aucun encodeur vidéo disponible dans ce navigateur.', 'No video encoder available in this browser.'));

      const audioKbps = 128;
      const qualityValue =
        quality === 'high'
          ? mb.QUALITY_HIGH
          : quality === 'low'
            ? mb.QUALITY_LOW
            : quality === 'medium'
              ? mb.QUALITY_MEDIUM
              : undefined;
      const targetBitrate =
        quality === 'target'
          ? Math.max(150_000, (targetMb * 8 * 1_000_000 * 0.96) / info.duration - (keepAudio ? audioKbps * 1000 : 0))
          : undefined;

      const { width, height } = outputSize();
      const resize = shortSide && (width !== info.width || height !== info.height);

      const conversion = await mb.Conversion.init({
        input,
        output,
        video: {
          codec: videoCodec,
          ...(resize ? { width, height, fit: 'contain' as const } : {}),
          ...(targetBitrate ? { bitrate: targetBitrate } : { quality: qualityValue }),
          forceTranscode: true,
        },
        audio: keepAudio
          ? { codec: container === 'mp4' ? 'aac' : 'opus', bitrate: audioKbps * 1000 }
          : { discard: true },
      });
      if (!conversion.isValid) throw new Error(L('Conversion impossible avec ces réglages.', 'Conversion is not possible with these settings.'));
      if (keepAudio && conversion.discardedTracks.some((d) => d.track.type === 'audio')) {
        onNotify(L('L’audio n’a pas pu être réencodé dans ce navigateur : export sans son.', 'The audio could not be re-encoded in this browser: exporting without sound.'));
      }
      conversion.onProgress = (p) => setProgress(p);
      cancelRef.current = () => conversion.cancel();
      await conversion.execute();
      cancelRef.current = null;
      input.dispose();

      const buffer = (output.target as InstanceType<typeof mb.BufferTarget>).buffer;
      if (!buffer) throw new Error(L('Fichier vide', 'Empty file'));
      const base = file.name.replace(/\.[^.]+$/, '');
      const name = `${base}-rushkit${resize ? `-${Math.min(width, height)}p` : ''}.${container}`;
      const blob = new Blob([buffer], { type: container === 'mp4' ? 'video/mp4' : 'video/webm' });
      setResult({ blob, name });
      setProgress(1);
      onNotify(L(`Conversion terminée : ${fmtSize(blob.size)}`, `Conversion done: ${fmtSize(blob.size)}`));
    } catch (err) {
      setProgress(null);
      const canceled = err instanceof Error && err.name === 'ConversionCanceledError';
      onNotify(
        canceled
          ? L('Conversion annulée', 'Conversion canceled')
          : err instanceof Error
            ? err.message
            : L('La conversion a échoué.', 'Conversion failed.')
      );
    }
  };

  const busy = progress !== null && progress < 1 && !result;
  const out = outputSize();
  const sizeRatio = result && file ? result.blob.size / file.size : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-8 items-start">
      <div className="space-y-5">
        {!file ? (
          <DropZone
            accept="video/*,.mkv,.mov"
            title={L('Déposez une vidéo', 'Drop a video')}
            hint={L('MP4, MOV, MKV, WebM · conversion avec l’encodeur matériel de votre ordinateur', 'MP4, MOV, MKV, WebM · converted with your computer’s hardware encoder')}
            onFile={(f) => void inspect(f)}
          />
        ) : (
          <div className="rounded-[28px] bg-[#f5f5f7] border border-black/[0.04] p-7">
            <div className="flex items-start gap-4">
              <span className="w-12 h-12 rounded-[14px] bg-[#0071e3] text-white flex items-center justify-center shrink-0">
                <FileVideo className="w-6 h-6" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[17px] font-semibold tracking-[-0.02em] text-[#1d1d1f] truncate">{file.name}</div>
                {info ? (
                  <div className="mt-1 text-[13.5px] text-[#6e6e73] apple-num">
                    {fmtSize(file.size)} · {fmtTime(info.duration)} · {info.width}×{info.height}
                    {info.videoCodec ? ` · ${CODEC_NAMES[info.videoCodec] ?? info.videoCodec}` : ''}
                    {info.audioCodec ? ` / ${CODEC_NAMES[info.audioCodec] ?? info.audioCodec}` : L('· sans son', '· no audio')}
                  </div>
                ) : (
                  <div className="mt-1 text-[13.5px] text-[#86868b] inline-flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> {L('Lecture du fichier…', 'Reading file…')}
                  </div>
                )}
              </div>
              {!busy && (
                <button
                  type="button"
                  onClick={reset}
                  aria-label={L('Retirer le fichier', 'Remove file')}
                  className="w-8 h-8 rounded-full bg-white border border-black/[0.06] flex items-center justify-center text-[#6e6e73] hover:text-[#1d1d1f] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {progress !== null && (
              <div className="mt-7">
                <ProgressBar value={progress} label={result ? L('Terminé', 'Done') : L('Conversion en cours', 'Converting')} />
              </div>
            )}

            {result && (
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <PrimaryButton
                  icon={<Download className="w-3.5 h-3.5" />}
                  onClick={() => downloadBlob(result.blob, result.name)}
                >
                  {L('Télécharger', 'Download')} · {fmtSize(result.blob.size)}
                </PrimaryButton>
                {sizeRatio !== null && (
                  <span
                    className={`rounded-full px-3 py-1 text-[12.5px] font-semibold apple-num ${
                      sizeRatio < 1 ? 'bg-[#34c759]/12 text-[#1d7a37]' : 'bg-black/[0.05] text-[#6e6e73]'
                    }`}
                  >
                    {sizeRatio < 1 ? `−${Math.round((1 - sizeRatio) * 100)} %` : `+${Math.round((sizeRatio - 1) * 100)} %`}
                  </span>
                )}
              </div>
            )}
            {busy && (
              <div className="mt-5">
                <SecondaryButton
                  icon={<X className="w-3.5 h-3.5" />}
                  onClick={() => void cancelRef.current?.()}
                >
                  {L('Annuler', 'Cancel')}
                </SecondaryButton>
              </div>
            )}
          </div>
        )}
        <p className="text-[12.5px] text-[#86868b] leading-relaxed px-1">
          {L('Conversion faite par votre navigateur (WebCodecs) : rapide, privée, sans limite de taille imposée par un serveur. Fonctionne au mieux dans Chrome, Edge ou Safari récents.', 'Converted by your browser (WebCodecs): fast, private, no server-imposed size limit. Works best in recent Chrome, Edge or Safari.')}
        </p>
      </div>

      <aside
        className={`bg-[#f5f5f7] rounded-[28px] p-6 border border-black/[0.05] space-y-5 ${
          info ? '' : 'opacity-45 pointer-events-none'
        }`}
      >
        <div>
          <span className={LABEL_CLS}>Format</span>
          <Segmented
            value={container}
            onChange={setContainer}
            size="sm"
            options={[
              { id: 'mp4', label: 'MP4 · H.264' },
              { id: 'webm', label: 'WebM · VP9' },
            ]}
          />
        </div>

        <div>
          <span className={LABEL_CLS}>{L('Résolution', 'Resolution')}</span>
          <div className="flex flex-wrap gap-1.5">
            {[0, 2160, 1440, 1080, 720, 480].map((s) => {
              const disabled = !!info && s > 0 && s >= Math.min(info.width, info.height);
              return (
                <button
                  key={s}
                  type="button"
                  disabled={disabled}
                  onClick={() => setShortSide(s)}
                  className={`rounded-full px-3 py-1 text-[12px] font-medium apple-num border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                    shortSide === s
                      ? 'bg-[#1d1d1f] text-white border-[#1d1d1f]'
                      : 'bg-white text-[#1d1d1f] border-black/[0.06] hover:border-[#0071e3]/40'
                  }`}
                >
                  {s === 0 ? 'Originale' : `${s}p`}
                </button>
              );
            })}
          </div>
          {info && shortSide > 0 && (
            <p className="mt-2 text-[12px] text-[#86868b] apple-num">
              Sortie : {out.width}×{out.height}
            </p>
          )}
        </div>

        <div>
          <span className={LABEL_CLS}>{L('Qualité', 'Quality')}</span>
          <Segmented
            value={quality}
            onChange={setQuality}
            size="sm"
            full
            options={[
              { id: 'high', label: L('Haute', 'High') },
              { id: 'medium', label: L('Moyenne', 'Medium') },
              { id: 'low', label: L('Légère', 'Light') },
              { id: 'target', label: L('Taille', 'Size') },
            ]}
          />
          {quality === 'target' && (
            <label className="block mt-3">
              <span className={LABEL_CLS}>{L('Taille visée (Mo)', 'Target size (MB)')}</span>
              <input
                type="number"
                min={1}
                value={targetMb}
                onChange={(e) => setTargetMb(Math.max(1, parseFloat(e.target.value) || 1))}
                className={`${INPUT_CLS} apple-num`}
              />
            </label>
          )}
        </div>

        <Toggle label={L('Garder le son', 'Keep audio')} checked={keepAudio} onChange={setKeepAudio} />

        <div className="pt-4 border-t border-black/[0.06] flex flex-wrap gap-2">
          <PrimaryButton
            onClick={() => void convert()}
            disabled={!info || busy}
            icon={busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : undefined}
          >
            {busy ? L('Conversion…', 'Converting…') : L('Convertir', 'Convert')}
          </PrimaryButton>
          {result && (
            <SecondaryButton icon={<RotateCcw className="w-3.5 h-3.5" />} onClick={reset}>
              {L('Autre vidéo', 'Another video')}
            </SecondaryButton>
          )}
        </div>
      </aside>
    </div>
  );
};
