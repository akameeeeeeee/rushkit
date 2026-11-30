import React from 'react';

/* macOS-style app icons for the RushKit tools: gradient squircle, soft top gloss,
   custom white glyph with depth. 64×64 artboard, any display size. */

export type ToolIconId =
  | 'zones-securite'
  | 'createur-lut'
  | 'convertisseur'
  | 'volume'
  | 'calculateurs'
  | 'extracteur';

const GRADIENTS: Record<ToolIconId, [string, string]> = {
  'zones-securite': ['#FF5E7E', '#E0124B'],
  'createur-lut': ['#C86BFA', '#6E3AF0'],
  convertisseur: ['#3AA0FF', '#0057D9'],
  volume: ['#4CE07A', '#17A34A'],
  calculateurs: ['#FFB340', '#F26B0A'],
  extracteur: ['#3FD8E8', '#0B8FB8'],
};

function Glyph({ id, uid }: { id: ToolIconId; uid: string }) {
  const shadow = `url(#ti-sh-${uid})`;
  switch (id) {
    case 'zones-securite':
      return (
        <g filter={shadow}>
          <rect x="20" y="10" width="24" height="44" rx="6" fill="white" />
          <rect x="22.5" y="12.5" width="19" height="39" rx="4" fill="#E0124B" fillOpacity="0.16" />
          <rect x="24.5" y="18" width="15" height="24" rx="2" fill="none" stroke="#E0124B" strokeWidth="1.8" strokeDasharray="3 2.2" />
          <circle cx="38.5" cy="34" r="1.6" fill="#E0124B" />
          <circle cx="38.5" cy="39" r="1.6" fill="#E0124B" />
          <rect x="24.5" y="45" width="10" height="2" rx="1" fill="#E0124B" fillOpacity="0.7" />
        </g>
      );
    case 'createur-lut':
      return (
        <g filter={shadow}>
          <path d="M32 12L50 22.5L32 33L14 22.5Z" fill="#FFFFFF" />
          <path d="M14 22.5L32 33V53L14 42.5Z" fill="#FFFFFF" fillOpacity="0.78" />
          <path d="M50 22.5L32 33V53L50 42.5Z" fill="#FFFFFF" fillOpacity="0.55" />
          <circle cx="32" cy="22.5" r="4" fill="#FF6B6B" />
          <circle cx="23" cy="38" r="3.6" fill="#34C759" />
          <circle cx="41" cy="38" r="3.6" fill="#0A84FF" />
        </g>
      );
    case 'convertisseur':
      return (
        <g filter={shadow}>
          <rect x="13" y="17" width="38" height="30" rx="5" fill="white" />
          {[0, 1, 2, 3].map((k) => (
            <React.Fragment key={k}>
              <rect x={16.5 + k * 9} y="19.5" width="4" height="3" rx="1" fill="#0057D9" fillOpacity="0.45" />
              <rect x={16.5 + k * 9} y="41.5" width="4" height="3" rx="1" fill="#0057D9" fillOpacity="0.45" />
            </React.Fragment>
          ))}
          <path d="M20 32H29M29 32L25.5 28.5M29 32L25.5 35.5" stroke="#0057D9" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M44 32H35M35 32L38.5 28.5M35 32L38.5 35.5" stroke="#0057D9" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case 'volume':
      return (
        <g filter={shadow}>
          {[10, 18, 26, 34, 22, 30, 14, 8].map((h, k) => (
            <rect key={k} x={14 + k * 4.8} y={32 - h / 2} width="3.2" height={h} rx="1.6" fill="white" />
          ))}
          <path d="M11 24H53" stroke="white" strokeOpacity="0.85" strokeWidth="1.6" strokeDasharray="3 2.4" />
        </g>
      );
    case 'calculateurs':
      return (
        <g filter={shadow}>
          <rect x="16" y="10" width="32" height="44" rx="6" fill="white" />
          <rect x="20" y="14" width="24" height="10" rx="2.5" fill="#F26B0A" fillOpacity="0.18" />
          <rect x="34" y="17.5" width="7" height="3" rx="1.5" fill="#F26B0A" />
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => (
              <rect
                key={`${r}${c}`}
                x={20 + c * 8.4}
                y={28 + r * 8.2}
                width="6.4"
                height="6.2"
                rx="2"
                fill={c === 2 ? '#F26B0A' : '#1D1D1F'}
                fillOpacity={c === 2 ? 1 : 0.14}
              />
            ))
          )}
        </g>
      );
    case 'extracteur':
      return (
        <g filter={shadow}>
          <rect x="18" y="13" width="32" height="24" rx="4" fill="white" fillOpacity="0.55" transform="rotate(8 34 25)" />
          <rect x="13" y="20" width="34" height="27" rx="4.5" fill="white" />
          <path d="M16.5 43L25 33.5L31 39.5L35 35.5L43.5 43Z" fill="#0B8FB8" />
          <circle cx="38" cy="27.5" r="3.2" fill="#FFCC00" />
        </g>
      );
  }
}

export const ToolIcon: React.FC<{ id: ToolIconId; size?: number; className?: string }> = ({
  id,
  size = 48,
  className = '',
}) => {
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const [from, to] = GRADIENTS[id];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`ti-bg-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={from} />
          <stop offset="100%" stopColor={to} />
        </linearGradient>
        <linearGradient id={`ti-gl-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.32" />
          <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <filter id={`ti-sh-${uid}`} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="1.6" stdDeviation="1.6" floodColor="#000000" floodOpacity="0.22" />
        </filter>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="14" fill={`url(#ti-bg-${uid})`} />
      <rect x="2" y="2" width="60" height="60" rx="14" fill={`url(#ti-gl-${uid})`} />
      <rect x="2.6" y="2.6" width="58.8" height="58.8" rx="13.4" fill="none" stroke="white" strokeOpacity="0.22" strokeWidth="1.2" />
      <Glyph id={id} uid={uid} />
    </svg>
  );
};
