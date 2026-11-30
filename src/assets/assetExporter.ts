import { L, NUM_LOCALE } from '../lib/i18n';
import { ASSET_CATALOG } from './assetDefaults';
import { assetLayout, renderAssetFrame } from './assetRenderer';
import type { AssetConfig } from './types';
import { exportFrames, type ExportSignal, type VideoFormat } from '../lib/frameExport';

// ─────────────────────────────────────────────────────────────
// Shared Helpers
// ─────────────────────────────────────────────────────────────

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  triggerBlobDownload(blob, filename);
}

function hexToRgbNorm(hex: string): [number, number, number] {
  const cleaned = hex.replace('#', '').trim();
  let r = 0;
  let g = 113;
  let b = 227;
  if (cleaned.length === 3) {
    r = parseInt(cleaned[0] + cleaned[0], 16);
    g = parseInt(cleaned[1] + cleaned[1], 16);
    b = parseInt(cleaned[2] + cleaned[2], 16);
  } else if (cleaned.length >= 6) {
    r = parseInt(cleaned.slice(0, 2), 16);
    g = parseInt(cleaned.slice(2, 4), 16);
    b = parseInt(cleaned.slice(4, 6), 16);
  }
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return [0, 0.443, 0.89];
  }
  return [
    Number((r / 255).toFixed(4)),
    Number((g / 255).toFixed(4)),
    Number((b / 255).toFixed(4)),
  ];
}

function escapeEs3String(str: string): string {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r\n|\r|\n/g, '\\r');
}

function escapeLuaString(str: string): string {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r\n|\r|\n/g, '\\n');
}

interface AssetTextPayload {
  compTitle: string;
  eyebrow: string;
  headline: string;
  body: string;
  accentHex: string;
  cardWidth: number;
  cardHeight: number;
  isLowerThird: boolean;
}

function extractAssetPayload(config: AssetConfig): AssetTextPayload {
  const meta = ASSET_CATALOG.find((a) => a.id === config.assetId);
  const compTitle = `RushKit - ${meta ? meta.name : config.assetId}`;

  switch (config.assetId) {
    case 'imessage': {
      const lines = config.imessage.messages
        .map((m) => `${m.sender === 'me' ? 'Moi' : config.imessage.contactName}: ${m.text}`)
        .join('\n');
      return {
        compTitle,
        eyebrow: config.imessage.statusText,
        headline: config.imessage.contactName,
        body: lines,
        accentHex: '#007AFF',
        cardWidth: 840,
        cardHeight: 620,
        isLowerThird: false,
      };
    }
    case 'twitch': {
      const lines = config.twitch.messages
        .map((m) => `${m.user}: ${m.text}`)
        .join('\n');
      return {
        compTitle,
        eyebrow: 'LIVE CHAT',
        headline: `#${config.twitch.channelName}`,
        body: lines,
        accentHex: '#9146FF',
        cardWidth: 680,
        cardHeight: 780,
        isLowerThird: false,
      };
    }
    case 'discord':
      return {
        compTitle,
        eyebrow: `#${config.discord.channel} · ${config.discord.timestamp}`,
        headline: `${config.discord.author} [${config.discord.roleBadge}]`,
        body: config.discord.text,
        accentHex: config.discord.roleColor || '#5865F2',
        cardWidth: 1040,
        cardHeight: 420,
        isLowerThird: false,
      };
    case 'tweet':
      return {
        compTitle,
        eyebrow: `${config.tweet.handle} · ${config.tweet.date}`,
        headline: config.tweet.name,
        body: config.tweet.text,
        accentHex: '#1D9BF0',
        cardWidth: 980,
        cardHeight: 460,
        isLowerThird: false,
      };
    case 'notification':
      return {
        compTitle,
        eyebrow: `${config.notification.app} · ${config.notification.timeLabel}`,
        headline: config.notification.title,
        body: config.notification.body,
        accentHex: config.accentColor,
        cardWidth: 920,
        cardHeight: 200,
        isLowerThird: false,
      };
    case 'youtube-comment':
      return {
        compTitle,
        eyebrow: `${config.youtubeComment.timeAgo} · ${config.youtubeComment.likes} ${L('J’aime', 'likes')}`,
        headline: config.youtubeComment.author,
        body: config.youtubeComment.text,
        accentHex: '#FF0033',
        cardWidth: 1000,
        cardHeight: 360,
        isLowerThird: false,
      };
    case 'google-search':
      return {
        compTitle,
        eyebrow: L('RECHERCHE WEB', 'WEB SEARCH'),
        headline: config.googleSearch.query,
        body: config.googleSearch.suggestions.join('\n'),
        accentHex: '#4285F4',
        cardWidth: 1080,
        cardHeight: 420,
        isLowerThird: false,
      };
    case 'press-article':
      return {
        compTitle,
        eyebrow: `${config.pressArticle.publication} · ${config.pressArticle.date}`,
        headline: config.pressArticle.headline,
        body: config.pressArticle.body,
        accentHex: config.pressArticle.highlightColor || '#FACC15',
        cardWidth: 1160,
        cardHeight: 620,
        isLowerThird: false,
      };
    case 'redacted':
      return {
        compTitle,
        eyebrow: `${config.redacted.docCode} · ${config.redacted.stampText}`,
        headline: config.redacted.title,
        body: config.redacted.lines.join('\n'),
        accentHex: '#DC2626',
        cardWidth: 1140,
        cardHeight: 640,
        isLowerThird: false,
      };
    case 'timeline': {
      const msText = config.timeline.milestones
        .map((m) => `${m.year} — ${m.title}: ${m.subtitle}`)
        .join('\n');
      return {
        compTitle,
        eyebrow: L('FRISE CHRONOLOGIQUE', 'TIMELINE'),
        headline: config.timeline.heading,
        body: msText,
        accentHex: config.accentColor,
        cardWidth: 1520,
        cardHeight: 540,
        isLowerThird: false,
      };
    }
    case 'counter':
      return {
        compTitle,
        eyebrow: config.counter.label,
        headline: `${config.counter.prefix}${config.counter.endValue.toLocaleString(NUM_LOCALE)}${config.counter.suffix}`,
        body: config.counter.deltaText,
        accentHex: config.counter.chartPositive ? '#34C759' : '#FF3B30',
        cardWidth: 1040,
        cardHeight: 560,
        isLowerThird: false,
      };
    case 'lower-third':
      return {
        compTitle,
        eyebrow: config.lowerThird.style.toUpperCase(),
        headline: config.lowerThird.name,
        body: config.lowerThird.role,
        accentHex: config.accentColor,
        cardWidth: 740,
        cardHeight: 150,
        isLowerThird: true,
      };
    case 'kinetic-title':
      return {
        compTitle,
        eyebrow: config.kineticTitle.subtitle,
        headline: config.kineticTitle.text.replace(/\*/g, ''),
        body: '',
        accentHex: config.accentColor,
        cardWidth: 1500,
        cardHeight: 300,
        isLowerThird: false,
      };
    case 'chapter-bar':
      return {
        compTitle,
        eyebrow: `${config.chapterBar.prefix} ${config.chapterBar.current + 1}`.trim(),
        headline: config.chapterBar.chapters[config.chapterBar.current] ?? '',
        body: config.chapterBar.chapters.join(' · '),
        accentHex: config.accentColor,
        cardWidth: 1600,
        cardHeight: 140,
        isLowerThird: true,
      };
    case 'countdown':
      return {
        compTitle,
        eyebrow: config.countdown.label,
        headline: String(config.countdown.from),
        body: '',
        accentHex: config.accentColor,
        cardWidth: 600,
        cardHeight: 600,
        isLowerThird: false,
      };
    case 'quote':
      return {
        compTitle,
        eyebrow: config.quote.source,
        headline: config.quote.text.replace(/\*/g, ''),
        body: `— ${config.quote.author}`,
        accentHex: config.accentColor,
        cardWidth: 1400,
        cardHeight: 520,
        isLowerThird: false,
      };
    case 'light-leak':
      return {
        compTitle,
        eyebrow: 'LIGHT LEAK',
        headline: config.lightLeak.style,
        body: L('Mode de fusion : Écran', 'Blend mode: Screen'),
        accentHex: config.accentColor,
        cardWidth: 1920,
        cardHeight: 1080,
        isLowerThird: false,
      };
  }
}

// ─────────────────────────────────────────────────────────────
// 1. Video export (PNG sequence / alpha WebM / green MP4), rendered offline
// ─────────────────────────────────────────────────────────────

export interface AssetVideoOptions {
  format: VideoFormat;
  width: number;
  height: number;
  fps: number;
  signal: ExportSignal;
}

export async function exportAssetVideo(
  config: AssetConfig,
  opts: AssetVideoOptions,
  onProgress?: (p: number) => void
): Promise<{ blob: Blob; filename: string }> {
  const durationSec = Math.max(1, Math.min(30, config.durationSec || 5));
  const exportConfig: AssetConfig = { ...config, backdrop: 'transparent' };
  const { blob, name } = await exportFrames(
    opts.format,
    {
      width: opts.width,
      height: opts.height,
      duration: durationSec,
      fps: opts.fps,
      signal: opts.signal,
      onProgress: (p) => onProgress?.(p),
      draw: (ctx, w, h, t) =>
        renderAssetFrame(ctx as unknown as CanvasRenderingContext2D, w, h, exportConfig, t),
    },
    `rushkit-${config.assetId}`
  );
  triggerBlobDownload(blob, name);
  return { blob, filename: name };
}

// ─────────────────────────────────────────────────────────────
// 2. Transparent PNG still
// ─────────────────────────────────────────────────────────────

export function exportAssetPng(config: AssetConfig, timeSec?: number, width = 1920, height = 1080): void {
  const peakTime = timeSec ?? (config.durationSec || 5) * 0.72;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const exportConfig: AssetConfig = {
    ...config,
    backdrop: 'transparent',
  };

  renderAssetFrame(ctx, width, height, exportConfig, peakTime);

  const filename = `rushkit-${config.assetId}-${width}x${height}.png`;
  canvas.toBlob((blob) => {
    if (blob) triggerBlobDownload(blob, filename);
  }, 'image/png');
}

// ─────────────────────────────────────────────────────────────
// 3. Native After Effects ES3 ExtendScript (.jsx) Exporter
// ─────────────────────────────────────────────────────────────

export interface TemplateFormat {
  width: number;
  height: number;
  fps: number;
}

const DEFAULT_FORMAT: TemplateFormat = { width: 1920, height: 1080, fps: 25 };

export function exportAssetAfterEffectsJsx(
  config: AssetConfig,
  fmt: TemplateFormat = DEFAULT_FORMAT
): { filename: string; content: string } {
  const payload = extractAssetPayload(config);
  const lay = assetLayout(config.assetId, fmt.width, fmt.height);
  const isDark = config.theme === 'dark';
  const accentRgb = hexToRgbNorm(payload.accentHex);
  const cardRgb = isDark ? [0.11, 0.11, 0.13] : [0.985, 0.985, 0.99];
  const textRgb = isDark ? [0.96, 0.96, 0.97] : [0.114, 0.114, 0.122];
  const mutedRgb = isDark ? [0.68, 0.68, 0.72] : [0.44, 0.44, 0.48];
  const duration = Math.max(2, Math.min(30, config.durationSec || 5));

  const anchorX = Math.round(lay.offsetX + (payload.isLowerThird ? 520 : 960) * lay.scale);
  const anchorY = Math.round(lay.offsetY + (payload.isLowerThird ? 885 : 540) * lay.scale);
  const scalePct = Math.round((config.scale || 1.0) * lay.scale * 100);

  const lines: string[] = [
    '// ============================================================',
    '// RushKit — Native After Effects Motion Asset (.jsx)',
    '// Compatible Adobe After Effects CC 2018+ (ES3 ExtendScript)',
    '// ============================================================',
    '(function () {',
    '    app.beginUndoGroup("' + escapeEs3String(payload.compTitle) + '");',
    '    try {',
    '        var proj = app.project || app.newProject();',
    '        var compW = ' + fmt.width + ';',
    '        var compH = ' + fmt.height + ';',
    '        var fps = ' + fmt.fps.toFixed(3) + ';',
    '        var dur = ' + duration.toFixed(2) + ';',
    '        var comp = proj.items.addComp("' + escapeEs3String(payload.compTitle) + '", compW, compH, 1.0, dur, fps);',
    '        comp.openInViewer();',
    '',
    '        // Master Null Controller (Scale + Spring Entrance)',
    '        var ctrl = comp.layers.addNull(dur);',
    '        ctrl.name = "FF_Master_Control";',
    '        ctrl.property("Transform").property("Position").setValue([' + anchorX + ', ' + anchorY + ']);',
    '        var ctrlScale = ctrl.property("Transform").property("Scale");',
    '        ctrlScale.setValueAtTime(0, [' + Math.round(scalePct * 0.88) + ', ' + Math.round(scalePct * 0.88) + ']);',
    '        ctrlScale.setValueAtTime(0.45, [' + scalePct + ', ' + scalePct + ']);',
    '        ctrlScale.expression = "var amp=0.05; var freq=2.6; var decay=6.5; var n=0; if(numKeys>0){n=nearestKey(time).index; if(key(n).time>time) n--;} if(n==0){value;} else {var t=time-key(n).time; var v=velocityAtTime(key(n).time-thisComp.frameDuration/10); value + v*amp*Math.sin(freq*t*2*Math.PI)/Math.exp(decay*t);}";',
    '        var ctrlOpacity = ctrl.property("Transform").property("Opacity");',
    '        ctrlOpacity.setValueAtTime(0, 0);',
    '        ctrlOpacity.setValueAtTime(0.22, 100);',
    '        ctrlOpacity.setValueAtTime(Math.max(0.5, dur - 0.35), 100);',
    '        ctrlOpacity.setValueAtTime(dur, 0);',
    '',
    '        // 1. Rounded Card Shape Layer',
    '        var cardLayer = comp.layers.addShape();',
    '        cardLayer.name = "FF_Card_Background";',
    '        cardLayer.parent = ctrl;',
    '        cardLayer.property("Transform").property("Position").setValue([0, 0]);',
    '        var cardGroup = cardLayer.property("Contents").addProperty("ADBE Vector Group");',
    '        cardGroup.name = "Card_Rect";',
    '        var rect = cardGroup.property("Contents").addProperty("ADBE Vector Shape - Rect");',
    '        rect.property("Size").setValue([' + payload.cardWidth + ', ' + payload.cardHeight + ']);',
    '        rect.property("Roundness").setValue(28);',
    '        var cardFill = cardGroup.property("Contents").addProperty("ADBE Vector Graphic - Fill");',
    '        cardFill.property("Color").setValue([' + cardRgb.join(', ') + ']);',
    '        var dropShadow = cardLayer.property("Effects").addProperty("ADBE Drop Shadow");',
    '        if (dropShadow) {',
    '            dropShadow.property("Opacity").setValue(' + (isDark ? 140 : 48) + ');',
    '            dropShadow.property("Distance").setValue(22);',
    '            dropShadow.property("Softness").setValue(64);',
    '        }',
    '',
    '        // 2. Animated Accent / Highlighter Bar',
    '        var accentLayer = comp.layers.addShape();',
    '        accentLayer.name = "FF_Accent_Highlight";',
    '        accentLayer.parent = ctrl;',
    '        var accentGroup = accentLayer.property("Contents").addProperty("ADBE Vector Group");',
    '        var accentRect = accentGroup.property("Contents").addProperty("ADBE Vector Shape - Rect");',
    '        accentRect.property("Size").setValue([' + (payload.isLowerThird ? 10 : Math.round(payload.cardWidth * 0.86)) + ', ' + (payload.isLowerThird ? 96 : 10) + ']);',
    '        accentRect.property("Roundness").setValue(5);',
    '        var accentFill = accentGroup.property("Contents").addProperty("ADBE Vector Graphic - Fill");',
    '        accentFill.property("Color").setValue([' + accentRgb.join(', ') + ']);',
    '        accentLayer.property("Transform").property("Position").setValue([' + (payload.isLowerThird ? -Math.round(payload.cardWidth / 2) + 28 : 0) + ', ' + (payload.isLowerThird ? 0 : -Math.round(payload.cardHeight / 2) + 24) + ']);',
    '        var accentScale = accentLayer.property("Transform").property("Scale");',
    '        accentScale.setValueAtTime(0.15, [' + (payload.isLowerThird ? '100, 0' : '0, 100') + ']);',
    '        accentScale.setValueAtTime(0.75, [100, 100]);',
    '',
    '        // Helper to create styled editable text layers',
    '        function addStyledText(name, content, fontSize, colorArr, posX, posY, delaySec) {',
    '            var layer = comp.layers.addText(content);',
    '            layer.name = name;',
    '            layer.parent = ctrl;',
    '            var textProp = layer.property("Source Text");',
    '            var doc = textProp.value;',
    '            doc.fontSize = fontSize;',
    '            doc.fillColor = colorArr;',
    '            doc.justification = ParagraphJustification.LEFT_JUSTIFY;',
    '            textProp.setValue(doc);',
    '            var pos = layer.property("Transform").property("Position");',
    '            pos.setValueAtTime(delaySec, [posX, posY + 18]);',
    '            pos.setValueAtTime(delaySec + 0.42, [posX, posY]);',
    '            var op = layer.property("Transform").property("Opacity");',
    '            op.setValueAtTime(delaySec, 0);',
    '            op.setValueAtTime(delaySec + 0.32, 100);',
    '            return layer;',
    '        }',
    '',
    '        var leftX = ' + (-Math.round(payload.cardWidth / 2) + 56) + ';',
    '        var topY = ' + (-Math.round(payload.cardHeight / 2) + (payload.isLowerThird ? 58 : 74)) + ';',
    '        addStyledText("FF_Meta_Eyebrow", "' + escapeEs3String(payload.eyebrow) + '", 18, [' + mutedRgb.join(', ') + '], leftX, topY - 22, 0.08);',
    '        addStyledText("FF_Headline", "' + escapeEs3String(payload.headline) + '", ' + (payload.isLowerThird ? 42 : 36) + ', [' + textRgb.join(', ') + '], leftX, topY + 22, 0.16);',
    '        addStyledText("FF_Body_Text", "' + escapeEs3String(payload.body) + '", 24, [' + mutedRgb.join(', ') + '], leftX, topY + ' + (payload.isLowerThird ? 64 : 82) + ', 0.28);',
    '',
    L(
      '        alert("RushKit : Composition \\"" + comp.name + "\\" créée avec succès !");',
      '        alert("RushKit: composition \\"" + comp.name + "\\" created!");'
    ),
    '    } catch (err) {',
    '        alert("RushKit JSX Error: " + err.toString());',
    '    } finally {',
    '        app.endUndoGroup();',
    '    }',
    '})();',
    '',
  ];

  return {
    filename: `rushkit-${config.assetId}.jsx`,
    content: lines.join('\n'),
  };
}

// ─────────────────────────────────────────────────────────────
// 4. Native DaVinci Resolve Fusion (.setting) Macro Exporter
// ─────────────────────────────────────────────────────────────

export function exportAssetFusionSetting(
  config: AssetConfig,
  fmt: TemplateFormat = DEFAULT_FORMAT
): { filename: string; content: string } {
  const payload = extractAssetPayload(config);
  const lay = assetLayout(config.assetId, fmt.width, fmt.height);
  // Fusion uses normalised coordinates (0–1, origin bottom-left)
  const nx = (x: number) => Number(((lay.offsetX + x * lay.scale) / fmt.width).toFixed(4));
  const ny = (y: number) => Number((1 - (lay.offsetY + y * lay.scale) / fmt.height).toFixed(4));
  const textK = (lay.scale * 1920) / fmt.width;
  const isDark = config.theme === 'dark';
  const [ar, ag, ab] = hexToRgbNorm(payload.accentHex);
  const [cr, cg, cb] = isDark ? [0.11, 0.11, 0.13] : [0.985, 0.985, 0.99];
  const [tr, tg, tb] = isDark ? [0.96, 0.96, 0.97] : [0.114, 0.114, 0.122];
  const [mr, mg, mb] = isDark ? [0.68, 0.68, 0.72] : [0.42, 0.42, 0.46];

  const normW = Number(((payload.cardWidth * lay.scale) / fmt.width).toFixed(4));
  const normH = Number(((payload.cardHeight * lay.scale) / fmt.height).toFixed(4));
  const centerX = payload.isLowerThird ? nx(0.28 * 1920) : nx(960);
  const centerY = payload.isLowerThird ? ny(1080 - 0.18 * 1080) : ny(540);
  const userScale = Number((config.scale || 1.0).toFixed(3));
  const endFrame = Math.round((config.durationSec || 5) * fmt.fps);

  const macroName = `RushKit_${config.assetId.replace(/-/g, '_')}`;

  const content = `{
\tTools = ordered() {
\t\t${macroName} = GroupOperator {
\t\t\tCtrlWZoom = false,
\t\t\tCustomData = {
\t\t\t\tPath = {
\t\t\t\t\tMap = {
\t\t\t\t\t\t["Setting:"] = "Macros:\\\\",
\t\t\t\t\t},
\t\t\t\t},
\t\t\t},
\t\t\tInputs = ordered() {
\t\t\t\tHeadlineText = InstanceInput {
\t\t\t\t\tSourceOp = "FF_Headline",
\t\t\t\t\tSource = "StyledText",
\t\t\t\t\tName = "${L('Titre / Nom', 'Title / Name')}",
\t\t\t\t},
\t\t\t\tBodyText = InstanceInput {
\t\t\t\t\tSourceOp = "FF_Body",
\t\t\t\t\tSource = "StyledText",
\t\t\t\t\tName = "${L('Texte / Sous-titre', 'Body / Subtitle')}",
\t\t\t\t},
\t\t\t\tAccentColorR = InstanceInput {
\t\t\t\t\tSourceOp = "FF_AccentBar",
\t\t\t\t\tSource = "TopLeftRed",
\t\t\t\t\tName = "${L('Couleur d’accent', 'Accent color')}",
\t\t\t\t\tControlGroup = 1,
\t\t\t\t\tDefault = ${ar},
\t\t\t\t},
\t\t\t\tAccentColorG = InstanceInput {
\t\t\t\t\tSourceOp = "FF_AccentBar",
\t\t\t\t\tSource = "TopLeftGreen",
\t\t\t\t\tControlGroup = 1,
\t\t\t\t\tDefault = ${ag},
\t\t\t\t},
\t\t\t\tAccentColorB = InstanceInput {
\t\t\t\t\tSourceOp = "FF_AccentBar",
\t\t\t\t\tSource = "TopLeftBlue",
\t\t\t\t\tControlGroup = 1,
\t\t\t\t\tDefault = ${ab},
\t\t\t\t},
\t\t\t},
\t\t\tOutputs = {
\t\t\t\tMainOutput1 = InstanceOutput {
\t\t\t\t\tSourceOp = "FF_MasterTransform",
\t\t\t\t\tSource = "Output",
\t\t\t\t},
\t\t\t},
\t\t\tTools = ordered() {
\t\t\t\tFF_CardMask = RectangleMask {
\t\t\t\t\tInputs = {
\t\t\t\t\t\tMaskWidth = Input { Value = ${fmt.width}, },
\t\t\t\t\t\tMaskHeight = Input { Value = ${fmt.height}, },
\t\t\t\t\t\tPixelAspect = Input { Value = { 1, 1 }, },
\t\t\t\t\t\tCenter = Input { Value = { ${centerX}, ${centerY} }, },
\t\t\t\t\t\tWidth = Input { Value = ${normW}, },
\t\t\t\t\t\tHeight = Input { Value = ${normH}, },
\t\t\t\t\t\tCornerRadius = Input { Value = 0.08, },
\t\t\t\t\t},
\t\t\t\t},
\t\t\t\tFF_CardBg = Background {
\t\t\t\t\tInputs = {
\t\t\t\t\t\tEffectMask = Input {
\t\t\t\t\t\t\tSourceOp = "FF_CardMask",
\t\t\t\t\t\t\tSource = "Mask",
\t\t\t\t\t\t},
\t\t\t\t\t\tWidth = Input { Value = ${fmt.width}, },
\t\t\t\t\t\tHeight = Input { Value = ${fmt.height}, },
\t\t\t\t\t\tTopLeftRed = Input { Value = ${cr}, },
\t\t\t\t\t\tTopLeftGreen = Input { Value = ${cg}, },
\t\t\t\t\t\tTopLeftBlue = Input { Value = ${cb}, },
\t\t\t\t\t\tTopLeftAlpha = Input { Value = 0.96, },
\t\t\t\t\t},
\t\t\t\t},
\t\t\t\tFF_AccentMask = RectangleMask {
\t\t\t\t\tInputs = {
\t\t\t\t\t\tMaskWidth = Input { Value = ${fmt.width}, },
\t\t\t\t\t\tMaskHeight = Input { Value = ${fmt.height}, },
\t\t\t\t\t\tCenter = Input { Value = { ${Number((centerX - (payload.isLowerThird ? normW * 0.46 : 0)).toFixed(4))}, ${Number((centerY + (payload.isLowerThird ? 0 : normH * 0.44)).toFixed(4))} }, },
\t\t\t\t\t\tWidth = Input { Value = ${payload.isLowerThird ? 0.005 : Number((normW * 0.88).toFixed(4))}, },
\t\t\t\t\t\tHeight = Input { Value = ${payload.isLowerThird ? Number((normH * 0.66).toFixed(4)) : 0.008}, },
\t\t\t\t\t\tCornerRadius = Input { Value = 0.5, },
\t\t\t\t\t},
\t\t\t\t},
\t\t\t\tFF_AccentBar = Background {
\t\t\t\t\tInputs = {
\t\t\t\t\t\tEffectMask = Input {
\t\t\t\t\t\t\tSourceOp = "FF_AccentMask",
\t\t\t\t\t\t\tSource = "Mask",
\t\t\t\t\t\t},
\t\t\t\t\t\tWidth = Input { Value = ${fmt.width}, },
\t\t\t\t\t\tHeight = Input { Value = ${fmt.height}, },
\t\t\t\t\t\tTopLeftRed = Input { Value = ${ar}, },
\t\t\t\t\t\tTopLeftGreen = Input { Value = ${ag}, },
\t\t\t\t\t\tTopLeftBlue = Input { Value = ${ab}, },
\t\t\t\t\t\tTopLeftAlpha = Input { Value = 1, },
\t\t\t\t\t},
\t\t\t\t},
\t\t\t\tFF_Headline = TextPlus {
\t\t\t\t\tInputs = {
\t\t\t\t\t\tWidth = Input { Value = ${fmt.width}, },
\t\t\t\t\t\tHeight = Input { Value = ${fmt.height}, },
\t\t\t\t\t\tStyledText = Input { Value = "${escapeLuaString(payload.headline)}", },
\t\t\t\t\t\tFont = Input { Value = "Open Sans", },
\t\t\t\t\t\tStyle = Input { Value = "Bold", },
\t\t\t\t\t\tSize = Input { Value = ${Number(((payload.isLowerThird ? 0.044 : 0.038) * textK).toFixed(4))}, },
\t\t\t\t\t\tRed1 = Input { Value = ${tr}, },
\t\t\t\t\t\tGreen1 = Input { Value = ${tg}, },
\t\t\t\t\t\tBlue1 = Input { Value = ${tb}, },
\t\t\t\t\t\tCenter = Input { Value = { ${centerX}, ${Number((centerY + (payload.isLowerThird ? 0.022 : 0.08)).toFixed(4))} }, },
\t\t\t\t\t},
\t\t\t\t},
\t\t\t\tFF_Body = TextPlus {
\t\t\t\t\tInputs = {
\t\t\t\t\t\tWidth = Input { Value = ${fmt.width}, },
\t\t\t\t\t\tHeight = Input { Value = ${fmt.height}, },
\t\t\t\t\t\tStyledText = Input { Value = "${escapeLuaString(payload.body)}", },
\t\t\t\t\t\tFont = Input { Value = "Open Sans", },
\t\t\t\t\t\tStyle = Input { Value = "Regular", },
\t\t\t\t\t\tSize = Input { Value = ${Number((0.024 * textK).toFixed(4))}, },
\t\t\t\t\t\tRed1 = Input { Value = ${mr}, },
\t\t\t\t\t\tGreen1 = Input { Value = ${mg}, },
\t\t\t\t\t\tBlue1 = Input { Value = ${mb}, },
\t\t\t\t\t\tCenter = Input { Value = { ${centerX}, ${Number((centerY - (payload.isLowerThird ? 0.026 : 0.04)).toFixed(4))} }, },
\t\t\t\t\t},
\t\t\t\t},
\t\t\t\tFF_MergeAccent = Merge {
\t\t\t\t\tInputs = {
\t\t\t\t\t\tBackground = Input { SourceOp = "FF_CardBg", Source = "Output", },
\t\t\t\t\t\tForeground = Input { SourceOp = "FF_AccentBar", Source = "Output", },
\t\t\t\t\t},
\t\t\t\t},
\t\t\t\tFF_MergeHeadline = Merge {
\t\t\t\t\tInputs = {
\t\t\t\t\t\tBackground = Input { SourceOp = "FF_MergeAccent", Source = "Output", },
\t\t\t\t\t\tForeground = Input { SourceOp = "FF_Headline", Source = "Output", },
\t\t\t\t\t},
\t\t\t\t},
\t\t\t\tFF_MergeBody = Merge {
\t\t\t\t\tInputs = {
\t\t\t\t\t\tBackground = Input { SourceOp = "FF_MergeHeadline", Source = "Output", },
\t\t\t\t\t\tForeground = Input { SourceOp = "FF_Body", Source = "Output", },
\t\t\t\t\t},
\t\t\t\t},
\t\t\t\tFF_MasterTransform = Transform {
\t\t\t\t\tInputs = {
\t\t\t\t\t\tInput = Input { SourceOp = "FF_MergeBody", Source = "Output", },
\t\t\t\t\t\tSize = Input {
\t\t\t\t\t\t\tSourceOp = "FF_SizeAnim",
\t\t\t\t\t\t\tSource = "Value",
\t\t\t\t\t\t},
\t\t\t\t\t},
\t\t\t\t},
\t\t\t\tFF_SizeAnim = BezierSpline {
\t\t\t\t\tSplineColor = { Red = 0, Green = 113, Blue = 227 },
\t\t\t\t\tKeyFrames = {
\t\t\t\t\t\t[0] = { ${Number((userScale * 0.88).toFixed(3))}, RH = { 10, ${userScale} }, Flags = { Linear = true } },
\t\t\t\t\t\t[28] = { ${userScale}, LH = { 18, ${userScale} }, RH = { ${Math.max(30, endFrame - 20)}, ${userScale} } },
\t\t\t\t\t\t[${endFrame}] = { ${userScale}, LH = { ${Math.max(29, endFrame - 10)}, ${userScale} } },
\t\t\t\t\t},
\t\t\t\t},
\t\t\t},
\t\t},
\t},
}
`;

  return {
    filename: `rushkit-${config.assetId}.setting`,
    content,
  };
}
