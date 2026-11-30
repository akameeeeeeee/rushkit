import { TARGET_META } from '../lib/presets';
import type { CompiledOutput, EffectStack } from '../types/forge';
import { escapeXml, fmtFloat, sanitizeFilename } from './colorMath';

const PREMIERE_TICKS_PER_SECOND = 254016000000;

interface PrParam {
  name: string;
  value: string;
  type?: number;
  keyframes?: string;
}

interface PrComponent {
  matchName: string;
  displayName: string;
  params: PrParam[];
}

/**
 * Deterministic RFC4122-style UUID generator seeded from string so repeated compiles
 * produce stable, diff-friendly .prfpset XML.
 */
function deterministicUuid(seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  const hex = (n: number, len: number) => (n >>> 0).toString(16).padStart(len, '0').slice(-len);
  const p1 = hex(h1, 8);
  const p2 = hex(h2, 4);
  const p3 = '4' + hex(h1 ^ h2, 3);
  const p4 = 'a' + hex((h1 + h2) >>> 0, 3);
  const p5 = hex(Math.imul(h1, 0x27d4eb2d), 8) + hex(Math.imul(h2, 0x165667b1), 4);
  return `${p1}-${p2}-${p3}-${p4}-${p5}`;
}

/**
 * Compile an EffectStack into a cleanly structured Adobe Premiere Pro
 * Effect Preset (.prfpset) XML document.
 */
export function compilePremierePrfpset(stack: EffectStack): CompiledOutput {
  const slug = sanitizeFilename(stack.name);
  const meta = TARGET_META.premiere;
  const presetNameXml = escapeXml(stack.name || 'RushKit Preset');
  const descXml = escapeXml(
    `RushKit Preset (${stack.name}) — pair with ${slug}.cube in Lumetri Creative for exact split toning.`
  );

  const c = stack.color;
  const o = stack.optics;
  const m = stack.motion;

  const f = (v: number, digits = 3) => fmtFloat(v, digits);
  const components: PrComponent[] = [];

  // 1. Lumetri Color (Color Grade + Fade + Vignette)
  if (c.enabled || (o.enabled && o.vignette > 0.005)) {
    const params: PrParam[] = [];
    if (c.enabled) {
      params.push(
        { name: 'Exposure', value: f(c.exposure, 3) },
        { name: 'Contrast', value: f(c.contrast * 85, 2) },
        { name: 'Highlights', value: f(c.highlights * 80, 2) },
        { name: 'Shadows', value: f(c.shadows * 80, 2) },
        { name: 'Saturation', value: f(100 + c.saturation * 100, 2) },
        { name: 'Temperature', value: f(c.temperature * 75, 2) },
        { name: 'Tint', value: f(c.tint * 75, 2) },
        { name: 'Faded Film', value: f(c.fade * 160, 2) }
      );
    }
    if (o.enabled && o.vignette > 0.005) {
      params.push({ name: 'Vignette Amount', value: f(-o.vignette * 3.5, 2) });
    }
    components.push({
      matchName: 'AE.ADBE Lumetri',
      displayName: 'Lumetri Color',
      params,
    });
  }

  // 2. Gaussian Blur (Soft Optical Blur / Dreamy Diffusion)
  if (o.enabled && o.blur > 0.005) {
    components.push({
      matchName: 'AE.ADBE Gaussian Blur 2',
      displayName: 'Gaussian Blur',
      params: [
        { name: 'Blurriness', value: f(o.blur * 22, 2) },
        { name: 'Repeat Edge Pixels', value: 'true', type: 1 },
      ],
    });
  }

  // 3. VR Chromatic Aberrations (GPU-accelerated native Premiere effect)
  if (o.enabled && o.chromaticAberration > 0.005) {
    const shift = o.chromaticAberration * 14;
    components.push({
      matchName: 'AE.ADBE VR Chromatic Aberrations',
      displayName: 'VR Chromatic Aberrations',
      params: [
        { name: 'Aberration (Red)', value: f(shift, 2) },
        { name: 'Aberration (Green)', value: '0.00' },
        { name: 'Aberration (Blue)', value: f(-shift, 2) },
        { name: 'Falloff Distance', value: '50.00' },
      ],
    });
  }

  // 4. Noise / Film Grain
  if (o.enabled && o.grain > 0.005) {
    components.push({
      matchName: 'AE.ADBE Noise',
      displayName: 'Noise',
      params: [
        { name: 'Amount of Noise', value: f(o.grain * 24, 2) },
        { name: 'Use Color Noise', value: 'false', type: 1 },
      ],
    });
  }

  // 5. Native Motion keyframes (Zoom Punch & Handheld Camera Shake in Premiere ticks)
  if (m.enabled && (m.zoomPunch > 0.005 || m.shakeAmount > 0.005 || m.whipPan > 0.005)) {
    const overscan = 100 + m.shakeAmount * 8;
    const peakScale = overscan + m.zoomPunch * 24;
    const t0 = 0;
    const tAttack = Math.round(PREMIERE_TICKS_PER_SECOND * 0.12);
    const tSettle = Math.round(PREMIERE_TICKS_PER_SECOND * 0.55);
    const tEnd = PREMIERE_TICKS_PER_SECOND;

    const scaleKeyframes = [
      `${t0},${f(overscan, 2)},0,0,0,0,0,0;`,
      `${tAttack},${f(peakScale, 2)},0,0,0,0,0,0;`,
      `${tSettle},${f(overscan + m.zoomPunch * 4, 2)},0,0,0,0,0,0;`,
      `${tEnd},${f(overscan, 2)},0,0,0,0,0,0;`,
    ].join('');

    const rotAmp = m.shakeAmount * 1.8;
    const rotKeyframes = [
      `${t0},0.00,0,0,0,0,0,0;`,
      `${Math.round(PREMIERE_TICKS_PER_SECOND * 0.2)},${f(rotAmp, 2)},0,0,0,0,0,0;`,
      `${Math.round(PREMIERE_TICKS_PER_SECOND * 0.45)},${f(-rotAmp * 0.85, 2)},0,0,0,0,0,0;`,
      `${Math.round(PREMIERE_TICKS_PER_SECOND * 0.72)},${f(rotAmp * 0.6, 2)},0,0,0,0,0,0;`,
      `${tEnd},0.00,0,0,0,0,0,0;`,
    ].join('');

    components.push({
      matchName: 'AE.ADBE Motion',
      displayName: 'Motion',
      params: [
        { name: 'Scale', value: f(overscan, 2), keyframes: scaleKeyframes },
        { name: 'Rotation', value: '0.00', keyframes: rotKeyframes },
      ],
    });
  }

  // Ensure at least one component exists even if user bypassed all modules
  if (components.length === 0) {
    components.push({
      matchName: 'AE.ADBE Lumetri',
      displayName: 'Lumetri Color',
      params: [{ name: 'Exposure', value: '0.000' }],
    });
  }

  // Allocate linked Premiere ObjectIDs cleanly
  let nextId = 1;
  const allocId = () => nextId++;

  const treeId = allocId(); // 1
  const rootId = allocId(); // 2
  const binItemId = allocId(); // 3
  const presetItemId = allocId(); // 4
  const filterPresetId = allocId(); // 5

  interface ComponentBlock {
    compId: number;
    nodeId: number;
    paramIds: number[];
    comp: PrComponent;
  }

  const builtComponents: ComponentBlock[] = components.map((comp) => {
    const compId = allocId();
    const nodeId = allocId();
    const paramIds = comp.params.map(() => allocId());
    return { compId, nodeId, paramIds, comp };
  });

  const filterPresetRefsXml = builtComponents
    .map((b, idx) => `      <FilterPreset Index="${idx}" ObjectRef="${b.nodeId}"/>`)
    .join('\n');

  const componentNodesXml = builtComponents
    .map((b) => {
      const paramRefsXml = b.paramIds
        .map((pid, idx) => `      <Param Index="${idx}" ObjectRef="${pid}"/>`)
        .join('\n');

      const paramsXml = b.comp.params
        .map((param, idx) => {
          const pid = b.paramIds[idx];
          const pType = param.type ?? 2;
          const keyframesTag = param.keyframes
            ? `\n    <Keyframes>${escapeXml(param.keyframes)}</Keyframes>`
            : '';
          return `  <VideoComponentParam ObjectID="${pid}" ClassID="fe47129e-6c94-4fc0-95d5-c056a517aaf3" Version="9">
    <Name>${escapeXml(param.name)}</Name>
    <ParameterControlType>${pType}</ParameterControlType>
    <StartKeyframe>-91445760000000000,${escapeXml(param.value)},0,0,0,0,0,0</StartKeyframe>${keyframesTag}
    <CurrentVersion>1</CurrentVersion>
    <IsTimeVarying>${param.keyframes ? 'true' : 'false'}</IsTimeVarying>
  </VideoComponentParam>`;
        })
        .join('\n');

      return `  <FilterPreset ObjectID="${b.nodeId}" ClassID="ee52a7d2-069e-47f7-aa30-e3e3286b65a3" Version="3">
    <Description>${descXml}</Description>
    <FilterMatchName>${escapeXml(b.comp.matchName)}</FilterMatchName>
    <Component ObjectRef="${b.compId}"/>
    <MediaType>228cda18-3625-4d2d-951e-348879e4ed93</MediaType>
    <AnchorInPoint>0</AnchorInPoint>
    <AnchorOutPoint>${PREMIERE_TICKS_PER_SECOND}</AnchorOutPoint>
    <Speed>1</Speed>
    <TransitionDuration>0</TransitionDuration>
    <Type>0</Type>
  </FilterPreset>
  <VideoFilterComponent ObjectID="${b.compId}" ClassID="d10da199-beea-4dd1-b941-ed3a78766d50" Version="8">
    <MatchName>${escapeXml(b.comp.matchName)}</MatchName>
    <DisplayName>${escapeXml(b.comp.displayName)}</DisplayName>
    <Bypass>false</Bypass>
    <Intrinsic>false</Intrinsic>
    <Params Version="1">
${paramRefsXml}
    </Params>
  </VideoFilterComponent>
${paramsXml}`;
    })
    .join('\n');

  const binUuid = deterministicUuid(`bin:${slug}`);
  const presetUuid = deterministicUuid(`preset:${slug}`);

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generated by RushKit — Adobe Premiere Pro Effect Preset (.prfpset) -->
<!-- Preset: ${presetNameXml} | Tick Base: ${PREMIERE_TICKS_PER_SECOND} ticks/sec -->
<PremiereData Version="3">
  <Tree ObjectRef="${treeId}"/>
  <Tree ObjectID="${treeId}" ClassID="177f2841-dd5b-43bd-9d9a-79e231bd47dd" Version="1">
    <RootBin ObjectRef="${rootId}"/>
  </Tree>
  <BinTreeItem ObjectID="${rootId}" ClassID="5e0f46fa-384f-4c09-bc53-0b8e2b7005b5" Version="4">
    <Sorted>true</Sorted>
    <Expanded>true</Expanded>
    <Items Version="1">
      <TreeItem Index="0" ObjectRef="${binItemId}"/>
    </Items>
    <Data ObjectRef="${binItemId}"/>
  </BinTreeItem>
  <BinProjectItem ObjectID="${binItemId}" ClassID="5e0f46fa-384f-4c09-bc53-0b8e2b7005b5" Version="4">
    <Name>RushKit Presets</Name>
    <NodeID>${binUuid}</NodeID>
    <Items Version="1">
      <TreeItem Index="0" ObjectRef="${presetItemId}"/>
    </Items>
  </BinProjectItem>
  <FilterPresetItem ObjectID="${presetItemId}" ClassID="e56c9ba0-91cb-4f21-9174-c1b52448c6c9" Version="2">
    <Name>${presetNameXml}</Name>
    <NodeID>${presetUuid}</NodeID>
    <FilterPresets ObjectRef="${filterPresetId}"/>
  </FilterPresetItem>
  <FilterPresetList ObjectID="${filterPresetId}" ClassID="7a483416-7a47-4a34-b082-0a62987e3c50" Version="1">
    <FilterPresets Version="1">
${filterPresetRefsXml}
    </FilterPresets>
  </FilterPresetList>
${componentNodesXml}
</PremiereData>
`;

  const mappedList = components.map((comp) => comp.displayName).join(', ');
  const notes: string[] = [
    `Maps ${components.length} native Premiere Pro GPU effect(s) directly: ${mappedList}.`,
    `For 1:1 Split Toning fidelity, pair this preset with "${slug}.cube" (included in the ZIP Pack) loaded in Lumetri Color -> Creative -> Look.`,
  ];

  if (o.enabled && (o.halation > 0.05 || o.bloom > 0.05)) {
    notes.push(
      'Premiere Pro has no built-in multi-tap Halation node: for true 35mm Halation & Soft Bloom, send the clip to After Effects via Dynamic Link and run the exported .jsx script (or grade in DaVinci Resolve with the .dctl shader).'
    );
  }

  return {
    target: 'premiere',
    label: meta.label,
    software: meta.software,
    filename: `${slug}.prfpset`,
    extension: meta.extension,
    language: meta.language,
    content: xml,
    installSteps: [
      'Open Adobe Premiere Pro and open the Effects panel (Shift+7).',
      'Right-click the "Presets" bin at the top of the Effects panel and select "Import Presets...".',
      'Choose this .prfpset file — it appears under Presets -> RushKit Presets.',
      'Drag the preset onto any timeline clip or Adjustment Layer (recommended) to apply.',
    ],
    notes,
  };
}
