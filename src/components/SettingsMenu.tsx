import React, { useEffect, useRef, useState } from 'react';
import { Check, CircleHelp, Ellipsis, Globe, Monitor, Moon, Sun } from 'lucide-react';
import { replayTour } from './Tour';
import { L, LANG, setLang, type Lang } from '../lib/i18n';
import { getThemePref, setThemePref, type ThemePref } from '../lib/theme';

/**
 * "•••" button in the navbar: language and appearance in a small Apple-style popover.
 */
export const SettingsMenu: React.FC<{ tourId?: string | null }> = ({ tourId = null }) => {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<ThemePref>(getThemePref);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const pickTheme = (t: ThemePref) => {
    setTheme(t);
    setThemePref(t);
  };

  const languages: Array<{ id: Lang; label: string; native: string }> = [
    { id: 'en', label: 'English', native: L('Anglais', 'English') },
    { id: 'fr', label: 'Français', native: L('Français', 'French') },
    { id: 'es', label: 'Español', native: L('Espagnol', 'Spanish') },
    { id: 'de', label: 'Deutsch', native: L('Allemand', 'German') },
  ];
  const themes: Array<{ id: ThemePref; label: string; icon: React.ReactNode }> = [
    { id: 'light', label: L('Clair', 'Light'), icon: <Sun className="w-4 h-4" /> },
    { id: 'dark', label: L('Sombre', 'Dark'), icon: <Moon className="w-4 h-4" /> },
    { id: 'auto', label: 'Auto', icon: <Monitor className="w-4 h-4" /> },
  ];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={L('Réglages : langue et apparence', 'Settings: language and appearance')}
        title={L('Langue et apparence', 'Language and appearance')}
        className={`w-[31px] h-[31px] rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
          open
            ? 'bg-[#1d1d1f] text-white border-[#1d1d1f]'
            : 'bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06]'
        }`}
      >
        <Ellipsis className="w-4 h-4" />
      </button>

      {open && (
        <div
          role="menu"
          className="apple-toast-in absolute right-0 top-[calc(100%+10px)] w-[260px] max-sm:fixed max-sm:left-3 max-sm:right-3 max-sm:top-[60px] max-sm:w-auto rounded-[20px] bg-white/95 backdrop-blur-xl border border-black/[0.08] shadow-[0_24px_60px_-18px_rgba(0,0,0,0.35)] p-1.5 z-50"
        >
          <div className="px-3 pt-2 pb-1.5 flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#86868b]">
            <Globe className="w-3.5 h-3.5" />
            {L('Langue', 'Language')}
          </div>
          {languages.map((l) => (
            <button
              key={l.id}
              type="button"
              role="menuitemradio"
              aria-checked={LANG === l.id}
              onClick={() => setLang(l.id)}
              className="w-full flex items-center justify-between rounded-[12px] px-3 py-2 text-left hover:bg-[#f5f5f7] transition-colors cursor-pointer"
            >
              <span className="text-[14px] font-medium text-[#1d1d1f]">{l.label}</span>
              {LANG === l.id ? (
                <Check className="w-4 h-4 text-[#0071e3]" />
              ) : (
                <span className="text-[12px] text-[#86868b]">{l.native}</span>
              )}
            </button>
          ))}

          <div className="my-1.5 mx-3 h-px bg-black/[0.06]" />

          <div className="px-3 pt-1 pb-2 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#86868b]">
            {L('Apparence', 'Appearance')}
          </div>
          <div className="px-1.5 pb-1.5 grid grid-cols-3 gap-1.5">
            {themes.map((t) => {
              const active = theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => pickTheme(t.id)}
                  className={`flex flex-col items-center gap-1 rounded-[12px] py-2.5 text-[12px] font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0071e3]/10 border-[#0071e3] text-[#0071e3]'
                      : 'bg-[#f5f5f7] border-transparent text-[#1d1d1f] hover:bg-[#e8e8ed]'
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              );
            })}
          </div>

          {tourId && (
            <>
              <div className="my-1.5 mx-3 h-px bg-black/[0.06]" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  replayTour(tourId);
                }}
                className="w-full flex items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-[14px] font-medium text-[#1d1d1f] hover:bg-[#f5f5f7] transition-colors cursor-pointer"
              >
                <CircleHelp className="w-4 h-4 text-[#0071e3]" />
                {L('Revoir le tutoriel de cette page', 'Replay this page’s tutorial')}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};
