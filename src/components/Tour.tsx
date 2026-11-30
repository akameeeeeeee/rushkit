import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { X } from 'lucide-react';
import { L } from '../lib/i18n';

/**
 * First-visit guided tour: dims the page, highlights one element at a time
 * (found by its data-tour attribute) and explains it in a small card.
 * Shown once per page; can be replayed from the ••• menu.
 */

export interface TourStep {
  /** Value of the data-tour attribute to highlight (omit for a centered card). */
  target?: string;
  title: string;
  text: string;
}

const seenKey = (id: string) => `rushkit:tour:${id}`;
export const REPLAY_EVENT = 'rushkit:replay-tour';

function hasSeen(id: string) {
  try {
    return localStorage.getItem(seenKey(id)) === '1';
  } catch {
    return true; // no storage: never nag
  }
}

function markSeen(id: string) {
  try {
    localStorage.setItem(seenKey(id), '1');
  } catch {
    /* ignore */
  }
}

/** Ask the tour of the current page to start again (used by the ••• menu). */
export const replayTour = (id: string) => window.dispatchEvent(new CustomEvent(REPLAY_EVENT, { detail: id }));

const PAD = 8;
const CARD_W = 340;

export const Tour: React.FC<{ id: string; steps: TourStep[] }> = ({ id, steps }) => {
  const [index, setIndex] = useState<number | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);

  // Start automatically on the first visit, once the page has settled
  useEffect(() => {
    if (hasSeen(id)) return;
    const t = window.setTimeout(() => setIndex(0), 700);
    return () => window.clearTimeout(t);
  }, [id]);

  useEffect(() => {
    const onReplay = (e: Event) => {
      if ((e as CustomEvent<string>).detail === id) setIndex(0);
    };
    window.addEventListener(REPLAY_EVENT, onReplay);
    return () => window.removeEventListener(REPLAY_EVENT, onReplay);
  }, [id]);

  const step = index !== null ? steps[index] : null;

  const measure = useCallback(() => {
    if (!step?.target) return setRect(null);
    const el = document.querySelector(`[data-tour="${step.target}"]`);
    setRect(el ? el.getBoundingClientRect() : null);
  }, [step]);

  // Bring the highlighted element into view, then follow it on scroll / resize
  useLayoutEffect(() => {
    if (!step) return;
    const el = step.target ? document.querySelector(`[data-tour="${step.target}"]`) : null;
    if (el) {
      // Instant jump ('instant' overrides the page's CSS smooth scrolling, so the
      // highlight is measured at its final place). On phones the card sits at the
      // bottom of the screen, so the element is kept in the upper part.
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const mobile = window.innerWidth < 640;
      const bottomLimit = mobile ? vh - 250 : vh - 16;
      const fits = r.top >= 64 && r.bottom <= bottomLimit;
      if (!fits) {
        const desiredTop = mobile || r.height > vh * 0.6 ? 72 : Math.max(72, (vh - r.height) / 2);
        window.scrollTo({ top: window.scrollY + r.top - desiredTop, behavior: 'instant' as ScrollBehavior });
      }
    }
    // Measure right away, then follow the element every frame (scroll, resize, layout shifts)
    measure();
    let raf = 0;
    let last = '';
    const loop = () => {
      const node = step.target ? document.querySelector(`[data-tour="${step.target}"]`) : null;
      const r = node ? node.getBoundingClientRect() : null;
      const key = r ? `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}` : '';
      if (key !== last) {
        last = key;
        setRect(r);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [step, measure]);

  const close = useCallback(() => {
    markSeen(id);
    setIndex(null);
  }, [id]);

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight' || e.key === 'Enter') setIndex((i) => (i === null ? i : Math.min(steps.length - 1, i + 1)));
      if (e.key === 'ArrowLeft') setIndex((i) => (i === null ? i : Math.max(0, i - 1)));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, close, steps.length]);

  if (index === null || !step) return null;
  const last = index === steps.length - 1;

  // Card position: under the target if there is room, otherwise above; centered without target
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const mobile = vw < 640;
  let cardStyle: React.CSSProperties;
  if (mobile) {
    // Bottom sheet, unless the highlighted element sits in the lower half (end of page)
    const targetLow = rect && rect.top > vh * 0.45;
    cardStyle = targetLow ? { left: 12, right: 12, top: 64 } : { left: 12, right: 12, bottom: 16 };
  } else if (rect) {
    const left = Math.min(Math.max(16, rect.left + rect.width / 2 - CARD_W / 2), vw - CARD_W - 16);
    const below = rect.bottom + PAD + 14;
    const spaceBelow = vh - below;
    cardStyle =
      spaceBelow > 230
        ? { left, top: below, width: CARD_W }
        : rect.top - PAD - 14 > 230
          ? { left, bottom: vh - rect.top + PAD + 14, width: CARD_W }
          : { left: Math.min(rect.right + 20, vw - CARD_W - 16), top: Math.max(76, Math.min(rect.top, vh - 260)), width: CARD_W };
  } else {
    cardStyle = { left: vw / 2 - CARD_W / 2, top: vh / 2 - 110, width: CARD_W };
  }

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={step.title}>
      {/* Click outside does nothing (avoid losing the tour by accident); Passer closes it */}
      {rect ? (
        <div
          className="absolute rounded-[22px] pointer-events-none transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            left: rect.left - PAD,
            top: rect.top - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.55), 0 0 0 2px rgba(41, 151, 255, 0.9)',
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-black/55" />
      )}

      <div
        key={index}
        className="apple-toast-in absolute rounded-[22px] bg-white text-[#1d1d1f] border border-black/[0.08] shadow-[0_30px_70px_-20px_rgba(0,0,0,0.5)] p-5"
        style={cardStyle}
      >
        <div className="flex items-start justify-between gap-3">
          <span className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#0071e3] apple-num">
            {index + 1} / {steps.length}
          </span>
          <button
            type="button"
            onClick={close}
            aria-label={L('Fermer le tutoriel', 'Close the tutorial')}
            className="-mt-1 -mr-1 w-7 h-7 rounded-full flex items-center justify-center text-[#86868b] hover:bg-[#f5f5f7] hover:text-[#1d1d1f] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <h3 className="mt-1.5 text-[17px] font-semibold tracking-[-0.02em]">{step.title}</h3>
        <p className="mt-1.5 text-[14px] leading-relaxed text-[#6e6e73]">{step.text}</p>

        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {steps.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${i === index ? 'w-4 bg-[#0071e3]' : 'w-1.5 bg-black/15'}`}
              />
            ))}
          </div>
          <div className="flex items-center gap-1">
            {!last && (
              <button
                type="button"
                onClick={close}
                className="rounded-full px-3 h-8 text-[13px] font-medium text-[#6e6e73] hover:text-[#1d1d1f] cursor-pointer"
              >
                {L('Passer', 'Skip')}
              </button>
            )}
            <button
              type="button"
              autoFocus
              onClick={() => (last ? close() : setIndex(index + 1))}
              className="rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white px-4 h-8 text-[13px] font-medium cursor-pointer"
            >
              {last ? L('C’est parti', 'Let’s go') : L('Suivant', 'Next')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
