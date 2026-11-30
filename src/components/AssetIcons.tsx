import React from 'react';
import type { MotionAssetId } from '../assets/types';

export interface AssetIconProps {
  id: MotionAssetId;
  active?: boolean;
  size?: number;
  className?: string;
}

/**
 * Apple-minimalist custom SVG squircle icons for all 12 RushKit Motion Assets.
 * Uses solid Apple palette fills + subtle inner bevel for razor-sharp rendering at 20–32px
 * without SVG gradient ID collisions when rendered in multiple places simultaneously.
 */
export function AssetIcon({
  id,
  active = false,
  size = 24,
  className = '',
}: AssetIconProps): React.ReactElement {
  const sharedSvgProps = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    xmlns: 'http://www.w3.org/2000/svg',
    className: `shrink-0 ${className}`.trim(),
    'aria-hidden': true as const,
  };

  switch (id) {
    case 'imessage':
      // Official Apple Messages mark (Simple Icons, CC0)
      return (
        <svg {...sharedSvgProps}>
          <rect x="3" y="3" width="18" height="18" fill="white" />
          <path d="M5.285 0A5.273 5.273 0 0 0 0 5.285v13.43A5.273 5.273 0 0 0 5.285 24h13.43A5.273 5.273 0 0 0 24 18.715V5.285A5.273 5.273 0 0 0 18.715 0ZM12 4.154a8.809 7.337 0 0 1 8.809 7.338A8.809 7.337 0 0 1 12 18.828a8.809 7.337 0 0 1-2.492-.303A8.656 7.337 0 0 1 5.93 19.93a9.929 7.337 0 0 0 1.54-2.155 8.809 7.337 0 0 1-4.279-6.283A8.809 7.337 0 0 1 12 4.154" fill="#34DA50" />
        </svg>
      );

    case 'twitch':
      // Official Twitch glitch mark (Simple Icons, CC0)
      return (
        <svg {...sharedSvgProps}>
          <rect width="24" height="24" rx="6" fill="#9146FF" />
          <rect x="0.5" y="0.5" width="23" height="23" rx="5.5" stroke="white" strokeOpacity="0.18" />
          <g transform="translate(4.56 4.56) scale(0.62)">
            {/* Official Twitch glitch silhouette (Simple Icons, CC0): white body, purple eyes */}
            <path d="M6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0Z" fill="white" />
            <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714z" fill="#9146FF" />
          </g>
        </svg>
      );

    case 'discord':
      // Official Discord Clyde mark, optically centred (Simple Icons, CC0)
      return (
        <svg {...sharedSvgProps}>
          <rect width="24" height="24" rx="6" fill="#5865F2" />
          <rect x="0.5" y="0.5" width="23" height="23" rx="5.5" stroke="white" strokeOpacity="0.18" />
          <path transform="translate(4.32 4.32) scale(0.64)" d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z" fill="white" />
        </svg>
      );

    case 'tweet':
      // Official X mark (Simple Icons, CC0) — dark tile, white tile when active
      return (
        <svg {...sharedSvgProps}>
          <rect width="24" height="24" rx="6" fill={active ? '#FFFFFF' : '#000000'} />
          <rect x="0.5" y="0.5" width="23" height="23" rx="5.5" stroke={active ? '#000000' : '#FFFFFF'} strokeOpacity="0.14" />
          <path transform="translate(5.76 5.76) scale(0.52)" d="M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z" fill={active ? '#000000' : '#FFFFFF'} />
        </svg>
      );

    case 'notification':
      // Apple Notification bell with vivid red dot badge (#FF3B30)
      return (
        <svg {...sharedSvgProps}>
          <rect
            width="24"
            height="24"
            rx="6"
            fill={active ? '#2C2C2E' : '#FFFFFF'}
          />
          <rect
            x="0.5"
            y="0.5"
            width="23"
            height="23"
            rx="5.5"
            stroke={active ? '#FFFFFF' : '#000000'}
            strokeOpacity={active ? '0.14' : '0.08'}
          />
          <path
            d="M12 6.2C9.79 6.2 8 7.99 8 10.2V12.85C8 13.5 7.73 14.12 7.26 14.57L6.65 15.15C6.38 15.41 6.56 15.86 6.94 15.86H17.06C17.44 15.86 17.62 15.41 17.35 15.15L16.74 14.57C16.27 14.12 16 13.5 16 12.85V10.2C16 7.99 14.21 6.2 12 6.2Z"
            fill={active ? '#FFFFFF' : '#1D1D1F'}
          />
          <path
            d="M10.45 16.9C10.75 17.58 11.33 18.02 12 18.02C12.67 18.02 13.25 17.58 13.55 16.9H10.45Z"
            fill={active ? '#FFFFFF' : '#1D1D1F'}
          />
          <circle
            cx="17.2"
            cy="6.8"
            r="3.2"
            fill="#FF3B30"
            stroke={active ? '#2C2C2E' : '#FFFFFF'}
            strokeWidth="1.5"
          />
        </svg>
      );

    case 'youtube-comment':
      // Official YouTube play button on a white tile (Simple Icons, CC0)
      return (
        <svg {...sharedSvgProps}>
          <rect width="24" height="24" rx="6" fill="#FFFFFF" />
          <rect x="0.5" y="0.5" width="23" height="23" rx="5.5" stroke="#000000" strokeOpacity="0.08" />
          <path transform="translate(3.36 3.36) scale(0.72)" d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" fill="#FF0000" />
        </svg>
      );

    case 'google-search':
      // Official four-colour Google “G” on a white tile
      return (
        <svg {...sharedSvgProps}>
          <rect width="24" height="24" rx="6" fill="#FFFFFF" />
          <rect x="0.5" y="0.5" width="23" height="23" rx="5.5" stroke="#000000" strokeOpacity="0.08" />
          <g transform="translate(4.2 4.2) scale(0.65)">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
          </g>
        </svg>
      );

    case 'press-article':
      // Editorial newspaper page with golden-yellow highlighter stroke
      return (
        <svg {...sharedSvgProps}>
          <rect width="24" height="24" rx="6" fill="#F59E0B" />
          <rect
            x="0.5"
            y="0.5"
            width="23"
            height="23"
            rx="5.5"
            stroke="white"
            strokeOpacity="0.22"
          />
          <rect x="5.5" y="5" width="13" height="14" rx="2" fill="white" />
          {/* Editorial masthead line */}
          <rect x="7.5" y="7.2" width="5.5" height="1.5" rx="0.6" fill="#1D1D1F" />
          {/* Golden highlighter bar across key sentence */}
          <rect x="7.2" y="10.3" width="9.6" height="2.8" rx="0.9" fill="#FDE047" />
          <rect x="7.8" y="11.2" width="8.2" height="1" rx="0.4" fill="#1D1D1F" />
          {/* Secondary body lines */}
          <rect x="7.5" y="14.5" width="9" height="1.1" rx="0.4" fill="#86868B" />
          <rect x="7.5" y="16.4" width="6.2" height="1.1" rx="0.4" fill="#86868B" />
        </svg>
      );

    case 'redacted':
      // Classified document / lock shield icon
      return (
        <svg {...sharedSvgProps}>
          <rect width="24" height="24" rx="6" fill="#EF4444" />
          <rect
            x="0.5"
            y="0.5"
            width="23"
            height="23"
            rx="5.5"
            stroke="white"
            strokeOpacity="0.18"
          />
          <path
            d="M12 5.2L6.5 7.4V11.8C6.5 15.15 8.85 17.95 12 18.8C15.15 17.95 17.5 15.15 17.5 11.8V7.4L12 5.2Z"
            fill="white"
          />
          <rect x="9.6" y="11" width="4.8" height="3.6" rx="0.9" fill="#EF4444" />
          <path
            d="M10.6 11V9.8C10.6 9.03 11.23 8.4 12 8.4C12.77 8.4 13.4 9.03 13.4 9.8V11"
            stroke="#EF4444"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'timeline':
      // Horizontal connected milestone nodes icon
      return (
        <svg {...sharedSvgProps}>
          <rect width="24" height="24" rx="6" fill="#0071E3" />
          <rect
            x="0.5"
            y="0.5"
            width="23"
            height="23"
            rx="5.5"
            stroke="white"
            strokeOpacity="0.2"
          />
          <path
            d="M5.5 12H18.5"
            stroke="white"
            strokeOpacity="0.55"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="6.8" cy="12" r="2.1" fill="white" />
          <circle
            cx="12"
            cy="12"
            r="2.8"
            fill="#0071E3"
            stroke="white"
            strokeWidth="2"
          />
          <circle cx="17.2" cy="12" r="2.1" fill="white" />
        </svg>
      );

    case 'counter':
      // Ascending data / stock chart curve icon
      return (
        <svg {...sharedSvgProps}>
          <rect width="24" height="24" rx="6" fill="#10B981" />
          <rect
            x="0.5"
            y="0.5"
            width="23"
            height="23"
            rx="5.5"
            stroke="white"
            strokeOpacity="0.2"
          />
          <path
            d="M5.5 16.5L9.5 12.6L12.5 14.3L17.8 8.2V17.5H5.5V16.5Z"
            fill="white"
            fillOpacity="0.22"
          />
          <path
            d="M5.6 16.2L9.6 12.4L12.5 14.1L17.6 8.3"
            stroke="white"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="17.6" cy="8.3" r="1.75" fill="white" />
        </svg>
      );

    case 'lower-third':
      // Minimalist cinema frame + lower-third caption bars icon
      return (
        <svg {...sharedSvgProps}>
          <rect width="24" height="24" rx="6" fill="#6366F1" />
          <rect
            x="0.5"
            y="0.5"
            width="23"
            height="23"
            rx="5.5"
            stroke="white"
            strokeOpacity="0.2"
          />
          <rect
            x="4.8"
            y="6.2"
            width="14.4"
            height="11.6"
            rx="2.3"
            stroke="white"
            strokeOpacity="0.55"
            strokeWidth="1.5"
          />
          <rect x="7" y="12.5" width="7.2" height="1.8" rx="0.8" fill="white" />
          <rect
            x="7"
            y="15.1"
            width="4.8"
            height="1.2"
            rx="0.6"
            fill="white"
            fillOpacity="0.82"
          />
        </svg>
      );

    case 'kinetic-title':
      // Bold "T" with motion streaks
      return (
        <svg {...sharedSvgProps}>
          <rect width="24" height="24" rx="6" fill="#FF375F" />
          <rect x="0.5" y="0.5" width="23" height="23" rx="5.5" stroke="white" strokeOpacity="0.2" />
          <path d="M8.2 6.5H17.8V8.9H14.3V17.5H11.7V8.9H8.2V6.5Z" fill="white" />
          <rect x="4.6" y="11" width="4.2" height="1.6" rx="0.8" fill="white" fillOpacity="0.6" />
          <rect x="5.6" y="14" width="3.4" height="1.6" rx="0.8" fill="white" fillOpacity="0.4" />
        </svg>
      );

    case 'chapter-bar':
      // Segmented chapter progress with playhead
      return (
        <svg {...sharedSvgProps}>
          <rect width="24" height="24" rx="6" fill="#0071E3" />
          <rect x="0.5" y="0.5" width="23" height="23" rx="5.5" stroke="white" strokeOpacity="0.2" />
          <rect x="5" y="8" width="8" height="2.6" rx="1.3" fill="white" fillOpacity="0.55" />
          <rect x="4.5" y="13.2" width="4.4" height="2.2" rx="1.1" fill="white" />
          <rect x="9.8" y="13.2" width="4.4" height="2.2" rx="1.1" fill="white" />
          <rect x="15.1" y="13.2" width="4.4" height="2.2" rx="1.1" fill="white" fillOpacity="0.4" />
          <circle cx="13.6" cy="14.3" r="2" fill="white" stroke="#0071E3" strokeWidth="1" />
        </svg>
      );

    case 'countdown':
      // Ring arc + number
      return (
        <svg {...sharedSvgProps}>
          <rect width="24" height="24" rx="6" fill="#FF9500" />
          <rect x="0.5" y="0.5" width="23" height="23" rx="5.5" stroke="white" strokeOpacity="0.2" />
          <circle cx="12" cy="12" r="6.6" stroke="white" strokeOpacity="0.35" strokeWidth="2" />
          <path d="M12 5.4A6.6 6.6 0 1 1 5.4 12" stroke="white" strokeWidth="2" strokeLinecap="round" />
          <text x="12" y="15.3" textAnchor="middle" fontSize="9" fontWeight="700" fill="white" fontFamily="-apple-system, BlinkMacSystemFont, 'SF Pro Display', Inter, sans-serif">3</text>
        </svg>
      );

    case 'quote':
      // Editorial quotation marks
      return (
        <svg {...sharedSvgProps}>
          <rect width="24" height="24" rx="6" fill="#AF52DE" />
          <rect x="0.5" y="0.5" width="23" height="23" rx="5.5" stroke="white" strokeOpacity="0.2" />
          <path d="M6.2 15.8V12.6C6.2 9.9 7.5 8.2 10 7.5L10.5 8.9C9.2 9.4 8.6 10.2 8.5 11.4H10.5V15.8H6.2Z" fill="white" />
          <path d="M13.2 15.8V12.6C13.2 9.9 14.5 8.2 17 7.5L17.5 8.9C16.2 9.4 15.6 10.2 15.5 11.4H17.5V15.8H13.2Z" fill="white" />
        </svg>
      );

    case 'light-leak':
      // Warm glow on dark tile
      return (
        <svg {...sharedSvgProps}>
          <defs>
            <radialGradient id={`ff-leak-${size}`} cx="72%" cy="28%" r="80%">
              <stop offset="0%" stopColor="#FFF4D6" />
              <stop offset="25%" stopColor="#FFB340" />
              <stop offset="60%" stopColor="#FF453A" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#1D1D1F" />
            </radialGradient>
          </defs>
          <rect width="24" height="24" rx="6" fill={`url(#ff-leak-${size})`} />
          <rect x="0.5" y="0.5" width="23" height="23" rx="5.5" stroke="white" strokeOpacity="0.18" />
        </svg>
      );
  }
}
