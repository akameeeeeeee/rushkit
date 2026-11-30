import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Captions,
  ChevronDown,
  Download,
  Film,
  House,
  LayoutGrid,
  Loader2,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { RushKitMark } from './SoftwareLogos';
import { SettingsMenu } from './SettingsMenu';
import { L } from '../lib/i18n';

export type RushKitTab = 'home' | 'assets' | 'subtitles' | 'grading' | 'tools';

export interface ExportMenuItem {
  id: string;
  label: string;
  detail: string;
  icon: React.ReactNode;
  onSelect: () => void;
  emphasis?: boolean;
}

interface NavbarProps {
  activeTab: RushKitTab;
  onSelectTab: (tab: RushKitTab) => void;
  onPrimaryAction: () => void;
  primaryActionBusy?: boolean;
  /** When set, the blue CTA opens this export menu instead of running onPrimaryAction. */
  exportMenu?: ExportMenuItem[] | null;
}

export const NAV_ITEMS: Array<{
  id: RushKitTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'home', label: L('Accueil', 'Home'), icon: House },
  { id: 'assets', label: 'Assets', icon: Sparkles },
  { id: 'subtitles', label: L('Sous-titres', 'Subtitles'), icon: Captions },
  { id: 'grading', label: 'Color Grading', icon: Film },
  { id: 'tools', label: L('Outils', 'Tools'), icon: Wrench },
];

const CTA_LABELS: Record<
  RushKitTab,
  { label: string; short: string; icon: 'download' | 'arrow' | 'grid' }
> = {
  home: { label: L('Commencer', 'Get started'), short: L('Démarrer', 'Start'), icon: 'arrow' },
  assets: { label: L('Exporter la vidéo', 'Export video'), short: L('Exporter', 'Export'), icon: 'download' },
  subtitles: { label: L('Exporter (.srt)', 'Export (.srt)'), short: '.srt', icon: 'download' },
  grading: { label: L('Exporter', 'Export'), short: L('Exporter', 'Export'), icon: 'download' },
  tools: { label: L('Tous les outils', 'All tools'), short: L('Outils', 'Tools'), icon: 'grid' },
};

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onSelectTab,
  onPrimaryAction,
  primaryActionBusy = false,
  exportMenu = null,
}) => {
  const cta = CTA_LABELS[activeTab];
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => setMenuOpen(false), [activeTab]);
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-40 h-[52px] apple-glass border-b border-black/[0.08]">
      {/* 3-column grid: the centered tabs never move, whatever the CTA label length */}
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-full grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        {/* Left: Brand mark → Accueil */}
        <div className="justify-self-start flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="flex items-center gap-2.5 text-[#1d1d1f] hover:opacity-80 transition-opacity shrink-0 cursor-pointer"
            aria-label={L('RushKit — Accueil', 'RushKit — Home')}
          >
            <RushKitMark size={20} className="text-[#1d1d1f]" />
            <span className="text-[15px] font-semibold tracking-[-0.02em] hidden xl:inline">
              RushKit
            </span>
          </button>
        </div>

        {/* Center: Apple Segmented Pill — icons only below lg so its width never changes */}
        <nav
          aria-label={L('Navigation RushKit', 'RushKit navigation')}
          className="inline-flex items-center p-1 rounded-full bg-[#f5f5f7] border border-black/[0.05]"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                aria-label={item.label}
                title={item.label}
                className={`inline-flex items-center gap-1.5 px-2 sm:px-3 lg:px-3.5 py-1 rounded-full text-[12.5px] font-medium whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'bg-white text-[#1d1d1f] shadow-[0_1px_4px_rgba(0,0,0,0.09)]'
                    : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Context-aware Apple Blue CTA — fixed width so it never resizes between pages */}
        <div className="justify-self-end flex items-center gap-2 shrink-0">
          <SettingsMenu
            tourId={activeTab === 'assets' || activeTab === 'subtitles' || activeTab === 'grading' ? activeTab : null}
          />
        <div ref={menuRef} className="relative flex items-center shrink-0">
          <button
            type="button"
            data-tour="nav-export"
            onClick={() => (exportMenu ? setMenuOpen((o) => !o) : onPrimaryAction())}
            aria-haspopup={exportMenu ? 'menu' : undefined}
            aria-expanded={exportMenu ? menuOpen : undefined}
            disabled={primaryActionBusy}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#0071e3] hover:bg-[#0077ed] disabled:opacity-60 text-white w-[96px] sm:w-[156px] h-[31px] text-[12.5px] font-medium whitespace-nowrap transition-colors cursor-pointer"
            aria-label={cta.label}
          >
            {primaryActionBusy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : cta.icon === 'arrow' ? (
              <ArrowRight className="w-3.5 h-3.5 sm:order-2" />
            ) : cta.icon === 'grid' ? (
              <LayoutGrid className="w-3.5 h-3.5" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span className="sm:hidden">{cta.short}</span>
            <span className="hidden sm:inline">{cta.label}</span>
            {exportMenu && (
              <ChevronDown
                className={`hidden sm:inline w-3.5 h-3.5 -mr-1 transition-transform ${menuOpen ? 'rotate-180' : ''}`}
              />
            )}
          </button>

          {exportMenu && menuOpen && (
            <div
              role="menu"
              className="apple-toast-in absolute right-0 top-[calc(100%+10px)] w-[300px] rounded-[20px] bg-white/95 backdrop-blur-xl border border-black/[0.08] shadow-[0_24px_60px_-18px_rgba(0,0,0,0.35)] p-1.5"
            >
              {exportMenu.map((item, i) => (
                <React.Fragment key={item.id}>
                  {i === 1 && <div className="my-1 mx-3 h-px bg-black/[0.06]" />}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      item.onSelect();
                    }}
                    className="w-full flex items-center gap-3 rounded-[14px] px-2.5 py-2 text-left hover:bg-[#f5f5f7] transition-colors cursor-pointer"
                  >
                    <span className="shrink-0">{item.icon}</span>
                    <span className="min-w-0">
                      <span
                        className={`block text-[13.5px] font-semibold tracking-[-0.01em] ${
                          item.emphasis ? 'text-[#0071e3]' : 'text-[#1d1d1f]'
                        }`}
                      >
                        {item.label}
                      </span>
                      <span className="block text-[12px] text-[#86868b] truncate">{item.detail}</span>
                    </span>
                  </button>
                </React.Fragment>
              ))}
            </div>
          )}
        </div>
        </div>
      </div>
    </header>
  );
};
