import React, { useRef, useState } from 'react';
import { Upload } from 'lucide-react';

/* Shared Apple-style building blocks for the RushKit pages (Sous-titres, Outils…).
   Same paddings, sizes and colours as the Assets / Color Grading heroes so pages never shift. */

export const INPUT_CLS =
  'w-full rounded-xl bg-white border border-black/[0.08] px-3 py-2 text-[13px] text-[#1d1d1f] placeholder:text-[#86868b] focus:border-[#0071e3] focus:outline-none transition-colors';

export const LABEL_CLS =
  'block text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#6e6e73] mb-1.5';

export const PageHero: React.FC<{
  pill: string;
  title: React.ReactNode;
  subtitle: React.ReactNode;
  children?: React.ReactNode;
}> = ({ pill, title, subtitle, children }) => (
  <section className="pt-14 pb-8 text-center max-w-[820px] mx-auto px-6">
    <div className="inline-flex items-center gap-2 rounded-full bg-[#f5f5f7] border border-black/[0.05] px-3.5 py-1 text-[12px] font-medium text-[#6e6e73]">
      <span className="w-1.5 h-1.5 rounded-full bg-[#0071e3]" />
      <span>{pill}</span>
    </div>
    <h1 className="mt-4 text-[40px] sm:text-[52px] font-semibold tracking-[-0.04em] leading-[1.06] text-[#1d1d1f]">
      {title}
    </h1>
    <p className="mt-4 text-[16.5px] sm:text-[18px] text-[#6e6e73] leading-relaxed max-w-[660px] mx-auto">
      {subtitle}
    </p>
    {children}
  </section>
);

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  size = 'md',
  full = false,
}: {
  value: T;
  options: ReadonlyArray<{ id: T; label: React.ReactNode }>;
  onChange: (v: T) => void;
  size?: 'sm' | 'md';
  full?: boolean;
}) {
  return (
    <div
      role="tablist"
      className={`${full ? 'flex w-full' : 'inline-flex'} items-center p-1 rounded-full bg-black/[0.055] border border-black/[0.04]`}
    >
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.id)}
            className={`${full ? 'flex-1' : ''} inline-flex items-center justify-center gap-1.5 rounded-full font-medium whitespace-nowrap transition-all cursor-pointer ${
              size === 'sm' ? 'px-3 py-1 text-[12px]' : 'px-4 py-1.5 text-[13px]'
            } ${
              active
                ? 'bg-white text-[#1d1d1f] shadow-[0_1px_4px_rgba(0,0,0,0.09)]'
                : 'text-[#6e6e73] hover:text-[#1d1d1f]'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, format, onChange }) => {
  const pct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 mb-1.5">
        <span className="text-[13px] font-medium text-[#1d1d1f]">{label}</span>
        <span className="text-[13px] apple-num text-[#6e6e73]">{format(value)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{ '--range-progress': `${pct}%` } as React.CSSProperties}
        className="apple-slider w-full"
        aria-label={label}
      />
    </div>
  );
};

export const Toggle: React.FC<{
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}> = ({ label, checked, onChange }) => (
  <label className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
    <span className="text-[13px] font-medium text-[#1d1d1f]">{label}</span>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-[24px] w-[42px] items-center rounded-full transition-colors cursor-pointer shrink-0 ${
        checked ? 'bg-[#34c759]' : 'bg-black/15'
      }`}
    >
      <span
        className={`inline-block h-[20px] w-[20px] rounded-full bg-white shadow-sm transform transition-transform ${
          checked ? 'translate-x-[20px]' : 'translate-x-[2px]'
        }`}
      />
    </button>
  </label>
);

/** Click-or-drop file picker, Apple style. */
export const DropZone: React.FC<{
  accept: string;
  title: string;
  hint: string;
  onFile: (file: File) => void;
  compact?: boolean;
  dark?: boolean;
}> = ({ accept, title, hint, onFile, compact = false, dark = false }) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) onFile(f);
      }}
      className={`flex flex-col items-center justify-center text-center gap-2 rounded-[22px] border-2 border-dashed cursor-pointer transition-colors ${
        compact ? 'px-4 py-5' : 'px-6 py-12'
      } ${
        over
          ? 'border-[#0071e3] bg-[#0071e3]/[0.06]'
          : dark
            ? 'border-white/15 hover:border-white/30 bg-white/[0.03]'
            : 'border-black/[0.12] hover:border-[#0071e3]/50 bg-white'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = '';
        }}
      />
      <span className="w-10 h-10 rounded-2xl bg-[#0071e3] text-white flex items-center justify-center shadow-[0_8px_20px_-8px_rgba(0,113,227,0.6)]">
        <Upload className="w-5 h-5" />
      </span>
      <span className={`text-[14.5px] font-semibold tracking-[-0.01em] ${dark ? 'text-white' : 'text-[#1d1d1f]'}`}>
        {title}
      </span>
      <span className={`text-[12.5px] ${dark ? 'text-white/55' : 'text-[#86868b]'}`}>{hint}</span>
    </div>
  );
};

export const PrimaryButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: React.ReactNode }
> = ({ icon, children, className = '', ...rest }) => (
  <button
    type="button"
    {...rest}
    className={`inline-flex items-center justify-center gap-1.5 rounded-full bg-[#0071e3] hover:bg-[#0077ed] disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 h-9 text-[13px] font-medium transition-colors cursor-pointer ${className}`}
  >
    {icon}
    {children}
  </button>
);

export const SecondaryButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: React.ReactNode }
> = ({ icon, children, className = '', ...rest }) => (
  <button
    type="button"
    {...rest}
    className={`inline-flex items-center justify-center gap-1.5 rounded-full bg-white hover:bg-[#fafafa] border border-black/[0.08] disabled:opacity-50 disabled:cursor-not-allowed text-[#1d1d1f] px-4 h-9 text-[13px] font-medium transition-colors cursor-pointer ${className}`}
  >
    {icon}
    {children}
  </button>
);

/** Thin Apple progress bar. */
export const ProgressBar: React.FC<{ value: number; label?: string }> = ({ value, label }) => (
  <div>
    {label && (
      <div className="flex justify-between text-[12px] text-[#6e6e73] mb-1.5">
        <span>{label}</span>
        <span className="apple-num">{Math.round(value * 100)} %</span>
      </div>
    )}
    <div className="h-1.5 rounded-full bg-black/[0.08] overflow-hidden">
      <div
        className="h-full rounded-full bg-[#0071e3] transition-[width] duration-200"
        style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` }}
      />
    </div>
  </div>
);

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
