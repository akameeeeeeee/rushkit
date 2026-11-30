import React from 'react';
import type { ExportTarget } from '../types/forge';

interface LogoProps {
  size?: number;
  className?: string;
}

/**
 * Minimalist monochrome prism/aperture mark for RushKit branding.
 */
export const RushKitMark: React.FC<LogoProps> = ({ size = 20, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect x="2" y="2" width="20" height="20" rx="6" fill="currentColor" />
    <path
      d="M7.5 16.25L12 7.25L16.5 16.25H7.5Z"
      style={{ stroke: 'var(--rk-mark-ink, #fff)' }}
      strokeWidth="1.75"
      strokeLinejoin="round"
    />
    {/* Blue dot: the brand accent, readable on both appearances */}
    <circle cx="12" cy="13.5" r="1.4" fill="#0a84ff" />
  </svg>
);

/**
 * Official app logos, served from /public/logos (Wikimedia Commons, public domain / CC0).
 * Trademarks of their respective owners — shown only to indicate compatibility.
 */
const OfficialLogo: React.FC<LogoProps & { src: string; alt: string }> = ({
  size = 44,
  className = '',
  src,
  alt,
}) => (
  <img
    src={src}
    alt={alt}
    width={size}
    height={size}
    draggable={false}
    className={`block object-contain select-none ${className}`}
    style={{ width: size, height: size }}
  />
);

export const PremiereLogo: React.FC<LogoProps> = (props) => (
  <OfficialLogo {...props} src="/logos/premiere-pro.svg" alt="Adobe Premiere Pro" />
);

export const AfterEffectsLogo: React.FC<LogoProps> = (props) => (
  <OfficialLogo {...props} src="/logos/after-effects.svg" alt="Adobe After Effects" />
);

export const ResolveLogo: React.FC<LogoProps> = (props) => (
  <OfficialLogo {...props} src="/logos/davinci-resolve.svg" alt="DaVinci Resolve" />
);

export const FinalCutLogo: React.FC<LogoProps> = (props) => (
  <OfficialLogo {...props} src="/logos/final-cut-pro.png" alt="Final Cut Pro" />
);

export const CapCutLogo: React.FC<LogoProps> = (props) => (
  <OfficialLogo {...props} src="/logos/capcut.svg" alt="CapCut" />
);

/**
 * Iconic DaVinci Fusion macOS squircle tile (obsidian amber tile + interlocking golden & cyan node rings).
 */
export const FusionLogo: React.FC<LogoProps> = ({ size = 44, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="DaVinci Fusion"
  >
    <defs>
      <linearGradient id="ff-fus-bg" x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#262018" />
        <stop offset="100%" stopColor="#14110D" />
      </linearGradient>
      <linearGradient id="ff-fus-amber" x1="14" y1="16" x2="40" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FCD34D" />
        <stop offset="100%" stopColor="#F59E0B" />
      </linearGradient>
      <linearGradient id="ff-fus-cyan" x1="26" y1="16" x2="50" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#7DD3FC" />
        <stop offset="100%" stopColor="#0EA5E9" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="60" height="60" rx="14" fill="url(#ff-fus-bg)" />
    <rect
      x="3"
      y="3"
      width="58"
      height="58"
      rx="13"
      stroke="#F59E0B"
      strokeOpacity="0.24"
      strokeWidth="1.2"
    />
    {/* Interlocking node rings */}
    <circle
      cx="25.5"
      cy="32"
      r="11.5"
      stroke="url(#ff-fus-amber)"
      strokeWidth="3.6"
    />
    <circle
      cx="38.5"
      cy="32"
      r="11.5"
      stroke="url(#ff-fus-cyan)"
      strokeWidth="3.6"
    />
    {/* Node connector beads */}
    <circle cx="14" cy="32" r="2.6" fill="#FDE68A" />
    <circle cx="50" cy="32" r="2.6" fill="#BAE6FD" />
    <circle cx="32" cy="32" r="3" fill="white" />
  </svg>
);

/**
 * Iconic Universal 3D LUT macOS squircle tile (obsidian tile + crisp isometric 3D RGB color cube).
 */
export const LutLogo: React.FC<LogoProps> = ({ size = 44, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="LUT 3D Universelle"
  >
    <defs>
      <linearGradient id="ff-lut-bg" x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#242429" />
        <stop offset="100%" stopColor="#121216" />
      </linearGradient>
      <linearGradient id="ff-lut-top" x1="16" y1="14" x2="48" y2="30" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FF7E67" />
        <stop offset="100%" stopColor="#FFB84D" />
      </linearGradient>
      <linearGradient id="ff-lut-left" x1="16" y1="24" x2="32" y2="50" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#34D399" />
        <stop offset="100%" stopColor="#059669" />
      </linearGradient>
      <linearGradient id="ff-lut-right" x1="32" y1="24" x2="48" y2="50" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#60A5FA" />
        <stop offset="100%" stopColor="#2563EB" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="60" height="60" rx="14" fill="url(#ff-lut-bg)" />
    <rect
      x="3"
      y="3"
      width="58"
      height="58"
      rx="13"
      stroke="white"
      strokeOpacity="0.14"
      strokeWidth="1.2"
    />
    {/* 3D Isometric RGB Cube */}
    <polygon points="32,14 48,23 32,32 16,23" fill="url(#ff-lut-top)" />
    <polygon points="16,23 32,32 32,50 16,41" fill="url(#ff-lut-left)" />
    <polygon points="48,23 32,32 32,50 48,41" fill="url(#ff-lut-right)" />
    {/* Crisp wireframe highlight */}
    <path
      d="M32 14L48 23V41L32 50L16 41V23L32 14ZM32 32V50M32 32L16 23M32 32L48 23"
      stroke="white"
      strokeOpacity="0.45"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
  </svg>
);

export const SoftwareLogo: React.FC<{
  target: ExportTarget;
  size?: number;
  className?: string;
}> = ({ target, size = 44, className }) => {
  switch (target) {
    case 'premiere':
      return <PremiereLogo size={size} className={className} />;
    case 'afterEffects':
      return <AfterEffectsLogo size={size} className={className} />;
    case 'resolveDctl':
      return <ResolveLogo size={size} className={className} />;
    case 'resolveFusion':
      return <FusionLogo size={size} className={className} />;
    case 'lutCube':
      return <LutLogo size={size} className={className} />;
  }
};
