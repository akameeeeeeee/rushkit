import { L, NUM_LOCALE } from '../lib/i18n';
import React, { useMemo, useState } from 'react';
import { fr } from '../lib/formatFr';
import { Check, Copy, Download } from 'lucide-react';
import type {
  CompiledLanguage,
  EffectStack,
  ExportTarget,
} from '../types/forge';
import { EXPORT_TARGET_ORDER, TARGET_META } from '../lib/presets';
import { compileTarget, downloadCompiledOutput } from '../compilers';
import { SoftwareLogo } from './SoftwareLogos';

interface LiveCodeSectionProps {
  stack: EffectStack;
  activeTarget: ExportTarget;
  onSelectTarget: (target: ExportTarget) => void;
  onNotify: (msg: string) => void;
}

const MAX_DISPLAY_LINES = 180;

const C_KEYWORDS = new Set([
  'if',
  'else',
  'for',
  'while',
  'return',
  'const',
  'static',
  'struct',
  'define',
  '__DEVICE__',
  'DEFINE_UI_PARAMS',
]);

const C_TYPES = new Set([
  'float',
  'float2',
  'float3',
  'float4',
  'int',
  'void',
  'bool',
  '__TEXTURE__',
  'SLIDER_FLOAT',
  'SLIDER_INT',
  'CHECK_BOX',
]);

const JS_KEYWORDS = new Set([
  'var',
  'let',
  'const',
  'function',
  'return',
  'if',
  'else',
  'for',
  'while',
  'try',
  'catch',
  'new',
  'true',
  'false',
  'null',
  'undefined',
  'typeof',
  'break',
  'continue',
]);

const LUA_KEYWORDS = new Set([
  'local',
  'function',
  'end',
  'if',
  'then',
  'else',
  'elseif',
  'for',
  'in',
  'do',
  'return',
  'true',
  'false',
  'nil',
  'and',
  'or',
  'not',
]);

/**
 * Single-pass tokenizer returning pure React nodes (never mutates HTML strings).
 */
function tokenizeLine(line: string, lang: CompiledLanguage): React.ReactNode[] {
  if (!line) return [' '];

  // .cube LUT text
  if (lang === 'text') {
    const trimmed = line.trimStart();
    if (trimmed.startsWith('#')) {
      return [
        <span key="c" className="tok-comment">
          {line}
        </span>,
      ];
    }
    const regex =
      /("(?:[^"\\]|\\.)*")|(\b(?:TITLE|LUT_3D_SIZE|DOMAIN_MIN|DOMAIN_MAX)\b)|(-?\d+(?:\.\d+)?)/g;
    const nodes: React.ReactNode[] = [];
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(line)) !== null) {
      if (m.index > last) nodes.push(line.slice(last, m.index));
      const [full, str, kw, num] = m;
      if (str) {
        nodes.push(
          <span key={m.index} className="tok-string">
            {full}
          </span>
        );
      } else if (kw) {
        nodes.push(
          <span key={m.index} className="tok-keyword">
            {full}
          </span>
        );
      } else if (num) {
        nodes.push(
          <span key={m.index} className="tok-number">
            {full}
          </span>
        );
      }
      last = m.index + full.length;
    }
    if (last < line.length) nodes.push(line.slice(last));
    return nodes;
  }

  // XML (.prfpset)
  if (lang === 'xml') {
    const regex =
      /(<!--[\s\S]*?-->)|(<\?[\s\S]*?\?>)|(<\/?[A-Za-z_][\w:.-]*)|(\/?>)|([A-Za-z_][\w:.-]*)(=)("[^"]*")/g;
    const nodes: React.ReactNode[] = [];
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(line)) !== null) {
      if (m.index > last) nodes.push(line.slice(last, m.index));
      const [full, comment, pi, tag, close, attrName, eq, attrVal] = m;
      if (comment) {
        nodes.push(
          <span key={m.index} className="tok-comment">
            {full}
          </span>
        );
      } else if (pi) {
        nodes.push(
          <span key={m.index} className="tok-keyword">
            {full}
          </span>
        );
      } else if (tag) {
        nodes.push(
          <span key={m.index} className="tok-tag">
            {full}
          </span>
        );
      } else if (close) {
        nodes.push(
          <span key={m.index} className="tok-punct">
            {full}
          </span>
        );
      } else if (attrName) {
        nodes.push(
          <React.Fragment key={m.index}>
            <span className="tok-attr">{attrName}</span>
            <span className="tok-punct">{eq}</span>
            <span className="tok-string">{attrVal}</span>
          </React.Fragment>
        );
      }
      last = m.index + full.length;
    }
    if (last < line.length) nodes.push(line.slice(last));
    return nodes;
  }

  // C / DCTL, JavaScript / ExtendScript, Lua / Fusion
  const commentRegex =
    lang === 'lua'
      ? /(--.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b\d+(?:\.\d+)?f?\b)|(\b[A-Za-z_]\w*\b)(\s*\()?|[{}()[\].,;:=+\-*/<>!]/g
      : /(\/\/.*$|\/\*[\s\S]*?\*\/)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b\d+(?:\.\d+)?f?\b)|(\b[A-Za-z_]\w*\b)(\s*\()?|[{}()[\].,;:=+\-*/<>!]/g;

  const nodes: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;

  while ((m = commentRegex.exec(line)) !== null) {
    if (m.index > last) nodes.push(line.slice(last, m.index));
    const [full, comment, str, num, ident, paren] = m;

    if (comment) {
      nodes.push(
        <span key={m.index} className="tok-comment">
          {full}
        </span>
      );
    } else if (str) {
      nodes.push(
        <span key={m.index} className="tok-string">
          {full}
        </span>
      );
    } else if (num) {
      nodes.push(
        <span key={m.index} className="tok-number">
          {full}
        </span>
      );
    } else if (ident) {
      let cls = '';
      if (lang === 'c') {
        if (C_KEYWORDS.has(ident)) cls = 'tok-keyword';
        else if (C_TYPES.has(ident)) cls = 'tok-type';
        else if (paren) cls = 'tok-fn';
      } else if (lang === 'javascript') {
        if (JS_KEYWORDS.has(ident)) cls = 'tok-keyword';
        else if (paren) cls = 'tok-fn';
      } else if (lang === 'lua') {
        if (LUA_KEYWORDS.has(ident)) cls = 'tok-keyword';
        else if (paren) cls = 'tok-fn';
        else if (/^[A-Z]/.test(ident)) cls = 'tok-type';
      }

      if (cls) {
        nodes.push(
          <span key={m.index} className={cls}>
            {ident}
          </span>
        );
      } else {
        nodes.push(ident);
      }
      if (paren) {
        nodes.push(
          <span key={`${m.index}-p`} className="tok-punct">
            {paren}
          </span>
        );
      }
    } else {
      nodes.push(
        <span key={m.index} className="tok-punct">
          {full}
        </span>
      );
    }

    last = m.index + full.length;
  }

  if (last < line.length) nodes.push(line.slice(last));
  return nodes;
}

export const LiveCodeSection: React.FC<LiveCodeSectionProps> = ({
  stack,
  activeTarget,
  onSelectTarget,
  onNotify,
}) => {
  const [copied, setCopied] = useState(false);

  const compiled = useMemo(
    () => compileTarget(activeTarget, stack, { previewMode: true }),
    [activeTarget, stack]
  );

  const { visibleLines, totalLines, truncatedCount, sizeKb } = useMemo(() => {
    const all = compiled.content.split(/\r?\n/);
    const visible = all.slice(0, MAX_DISPLAY_LINES);
    const bytes = new Blob([compiled.content]).size;
    return {
      visibleLines: visible,
      totalLines: all.length,
      truncatedCount: Math.max(0, all.length - visible.length),
      sizeKb: fr(bytes / 1024, 1),
    };
  }, [compiled.content]);

  const handleCopy = async () => {
    const full = compileTarget(activeTarget, stack, { previewMode: false });
    try {
      await navigator.clipboard.writeText(full.content);
      setCopied(true);
      onNotify(L(`Code copié (${full.filename})`, `Code copied (${full.filename})`));
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify(L('Impossible de copier le code.', 'Could not copy the code.'));
    }
  };

  const handleDownload = () => {
    const full = compileTarget(activeTarget, stack, { previewMode: false });
    downloadCompiledOutput(full);
    onNotify(L(`Fichier téléchargé : ${full.filename}`, `File downloaded: ${full.filename}`));
  };

  return (
    <section id="code" className="py-24 bg-white scroll-mt-12">
      <div className="max-w-[1040px] mx-auto px-6">
        {/* Section Heading */}
        <div className="text-center max-w-[680px] mx-auto">
          <h2 className="text-[36px] sm:text-[48px] font-semibold tracking-[-0.035em] leading-[1.06] text-[#1d1d1f]">
            {L('Sous le capot, du vrai code natif.', 'Under the hood, real native code.')}
          </h2>
          <p className="mt-4 text-[17px] sm:text-[19px] text-[#6e6e73] leading-relaxed">
            {L('Ajustez un curseur dans le studio et observez le fichier XML, ExtendScript, DCTL ou Lua se recompiler instantanément.', 'Move a slider in the studio and watch the XML, ExtendScript, DCTL or Lua file recompile instantly.')}
          </p>
        </div>

        {/* Sleek macOS Window Card */}
        <div className="mt-12 rounded-[28px] bg-[#161618] text-white shadow-[0_30px_90px_-20px_rgba(0,0,0,0.35)] border border-black/10 overflow-hidden">
          {/* macOS Window Top Bar */}
          <div className="px-5 py-3.5 bg-[#1e1e21] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            {/* Traffic Lights */}
            <div className="flex items-center gap-2 shrink-0">
              <span className="w-3 h-3 rounded-full bg-[#ff5f57]" />
              <span className="w-3 h-3 rounded-full bg-[#febc2e]" />
              <span className="w-3 h-3 rounded-full bg-[#28c840]" />
            </div>

            {/* Segmented Target Tabs with Mini Software Logos */}
            <div className="inline-flex items-center flex-wrap gap-1 p-1 rounded-full bg-black/35">
              {EXPORT_TARGET_ORDER.map((target) => {
                const active = activeTarget === target;
                const meta = TARGET_META[target];
                return (
                  <button
                    key={target}
                    type="button"
                    onClick={() => onSelectTarget(target)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-medium transition-all cursor-pointer ${
                      active
                        ? 'bg-white/15 text-white shadow-sm'
                        : 'text-white/55 hover:text-white/85'
                    }`}
                  >
                    <SoftwareLogo target={target} size={16} />
                    <span>{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Copy & Download Pills */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/15 text-white/90 px-3.5 py-1.5 text-[12px] font-medium transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#34c759]" />
                    <span>{L('Copié', 'Copied')}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{L('Copier', 'Copy')}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white px-3.5 py-1.5 text-[12px] font-medium transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{L('Télécharger', 'Download')}</span>
              </button>
            </div>
          </div>

          {/* Code Viewport */}
          <div className="apple-dark-scroll max-h-[420px] overflow-auto py-4 bg-[#161618] font-mono text-[12.5px] leading-[1.68] text-white/85">
            <pre className="m-0">
              <code>
                {visibleLines.map((line, i) => (
                  <div key={i} className="flex px-4 hover:bg-white/[0.03]">
                    <span
                      className="w-10 pr-4 text-right text-white/25 select-none shrink-0 tabular-nums"
                      aria-hidden="true"
                    >
                      {i + 1}
                    </span>
                    <span className="whitespace-pre">
                      {tokenizeLine(line, compiled.language)}
                    </span>
                  </div>
                ))}
              </code>
            </pre>

            {truncatedCount > 0 && (
              <div className="mt-3 mx-6 rounded-xl bg-white/[0.05] border border-white/[0.08] px-4 py-2.5 text-[12px] text-white/60">
                … {truncatedCount.toLocaleString(NUM_LOCALE)}{' '}
                {L('lignes supplémentaires (grille 33³ complète générée au téléchargement).', 'more lines (full 33³ grid generated on download).')}
              </div>
            )}
          </div>

          {/* Subtle Status Footer */}
          <div className="px-5 py-2.5 bg-[#1a1a1d] border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-mono text-white/45">
            <span>{compiled.filename}</span>
            <span>
              {totalLines.toLocaleString(NUM_LOCALE)} {L('lignes', 'lines')} · {sizeKb} {L('Ko', 'KB')}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
