import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { CREATOR } from '../lib/creator';
import { L } from '../lib/i18n';

/** Discreet "Créé par …" line under the footer, with the creator's links (src/lib/creator.ts). */
export const CreatorCredit: React.FC = () => {
  if (!CREATOR.name.trim()) return null;
  const links = [
    { label: 'Portfolio', href: CREATOR.portfolio },
    { label: 'GitHub', href: CREATOR.github },
    { label: 'X', href: CREATOR.x },
    { label: L('Contact', 'Contact'), href: CREATOR.contact },
  ].filter((l) => l.href.trim());

  return (
    <div className="max-w-[1280px] mx-auto px-6">
      <div className="border-t border-black/[0.06] py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-[12.5px] text-[#6e6e73]">
        <p>
          {L('Conçu et développé par', 'Designed and built by')}{' '}
          <span className="font-semibold text-[#1d1d1f]">{CREATOR.name}</span>
        </p>
        {links.length > 0 && (
          <nav aria-label={L('Liens du créateur', 'Creator links')} className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            {links.map((l) => (
              <a
                key={l.label}
                href={l.href}
                target={l.href.startsWith('mailto:') ? undefined : '_blank'}
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-0.5 text-[#0071e3] hover:underline underline-offset-4"
              >
                {l.label}
                {!l.href.startsWith('mailto:') && (
                  <ArrowUpRight className="w-3 h-3 transition-transform group-hover:-translate-y-px group-hover:translate-x-px" />
                )}
              </a>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
};
