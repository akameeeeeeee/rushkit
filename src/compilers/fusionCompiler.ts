import { TARGET_META } from '../lib/presets';
import type { CompiledOutput, EffectStack } from '../types/forge';
import {
  escapeQuotedString,
  fmtFloat,
  hexToRgb01,
  sanitizeFilename,
  sanitizeIdentifier,
} from './colorMath';

interface ExposedControl {
  sourceOp: string;
  source: string;
  name: string;
  defaultValue?: number;
}

/**
 * Compile an EffectStack into a syntactically valid DaVinci Resolve Fusion
 * Macro (.setting) Lua table ready to paste directly into the Fusion node graph
 * or save under Templates/Edit/Effects/.
 */
export function compileResolveFusion(stack: EffectStack): CompiledOutput {
  const slug = sanitizeFilename(stack.name);
  const macroId = sanitizeIdentifier(stack.name, 'FF_');
  const meta = TARGET_META.resolveFusion;

  const c = stack.color;
  const o = stack.optics;
  const m = stack.motion;

  const [sr, sg, sb] = hexToRgb01(c.shadowTintHex);
  const [hr, hg, hb] = hexToRgb01(c.highlightTintHex);

  const f = (v: number, digits = 4) => fmtFloat(v, digits);

  // Compute Fusion ColorCorrector parameters from ColorParams
  const colorBlend = c.enabled ? 1 : 0;
  const masterGain = Math.pow(2, c.exposure);
  const masterContrast = 1 + c.contrast * 0.75;
  const masterSat = Math.max(0, 1 + c.saturation);
  const masterLift = c.fade * 0.35 + c.shadows * 0.08;
  const masterGamma = Math.max(0.2, 1 + c.highlights * 0.18 - c.shadows * 0.08);

  const splitAmt = c.splitToneStrength * 0.35;
  const redGain = Math.max(0.1, 1 + c.temperature * 0.18 + c.tint * 0.06 + (hr - 0.5) * splitAmt);
  const greenGain = Math.max(0.1, 1 - c.tint * 0.14 + (hg - 0.5) * splitAmt);
  const blueGain = Math.max(0.1, 1 - c.temperature * 0.18 + c.tint * 0.06 + (hb - 0.5) * splitAmt);

  const shadowLiftR = (sr - 0.5) * splitAmt * 0.25;
  const shadowLiftG = (sg - 0.5) * splitAmt * 0.25;
  const shadowLiftB = (sb - 0.5) * splitAmt * 0.25;

  const halationActive = o.enabled && o.halation > 0.005;
  const bloomActive = o.enabled && o.bloom > 0.005;
  const chromActive = o.enabled && o.chromaticAberration > 0.005;
  const blurActive = o.enabled && o.blur > 0.005;
  const grainActive = o.enabled && o.grain > 0.005;
  const vignetteActive = o.enabled && o.vignette > 0.005;
  const tvActive = m.enabled && (m.crtScanlines > 0.005 || m.glitch > 0.005);
  const shakeActive =
    m.enabled && (m.shakeAmount > 0.005 || m.zoomPunch > 0.005 || m.whipPan > 0.005);

  const toolBlocks: string[] = [];
  const exposedControls: ExposedControl[] = [];

  let posX = 0;
  const firstNode = 'FF_ColorGrade';
  let prevNode = firstNode;

  // 1. ColorCorrector (entry node)
  toolBlocks.push(`        FF_ColorGrade = ColorCorrector {
          CtrlWShown = false,
          NameSet = true,
          Inputs = {
            MasterRGBGain = Input { Value = ${f(masterGain)}, },
            MasterRGBContrast = Input { Value = ${f(masterContrast)}, },
            MasterRGBSaturation = Input { Value = ${f(masterSat)}, },
            MasterRGBLift = Input { Value = ${f(masterLift)}, },
            MasterRGBGamma = Input { Value = ${f(masterGamma)}, },
            MasterRedGain = Input { Value = ${f(redGain)}, },
            MasterGreenGain = Input { Value = ${f(greenGain)}, },
            MasterBlueGain = Input { Value = ${f(blueGain)}, },
            MasterRedLift = Input { Value = ${f(shadowLiftR)}, },
            MasterGreenLift = Input { Value = ${f(shadowLiftG)}, },
            MasterBlueLift = Input { Value = ${f(shadowLiftB)}, },
            ColorRanges = Input {
              Value = ColorCurves {
                Curves = {
                  {
                    Points = {
                      { 0, 1 },
                      { 0.4, 0.2 },
                      { 0.6, 0 },
                      { 1, 0 },
                    },
                  },
                  {
                    Points = {
                      { 0, 0 },
                      { 0.4, 0 },
                      { 0.6, 0.2 },
                      { 1, 1 },
                    },
                  },
                },
              },
            },
            Blend = Input { Value = ${f(colorBlend, 2)}, },
          },
          ViewInfo = OperatorInfo { Pos = { ${posX}, 0 } },
        },`);

  exposedControls.push(
    { sourceOp: 'FF_ColorGrade', source: 'MasterRGBGain', name: 'Color Gain (Exposure)' },
    { sourceOp: 'FF_ColorGrade', source: 'MasterRGBContrast', name: 'Color Contrast' },
    { sourceOp: 'FF_ColorGrade', source: 'MasterRGBSaturation', name: 'Color Saturation' },
    { sourceOp: 'FF_ColorGrade', source: 'Blend', name: 'Color Grade Mix' }
  );

  const wireInput = (sourceOp: string) =>
    `            Input = Input {\n              SourceOp = "${sourceOp}",\n              Source = "Output",\n            },`;

  // 2. 35mm Halation (SoftGlow tinted warm red-orange)
  if (halationActive) {
    posX += 130;
    const nodeName = 'FF_HalationGlow';
    toolBlocks.push(`        ${nodeName} = SoftGlow {
          CtrlWShown = false,
          NameSet = true,
          Inputs = {
${wireInput(prevNode)}
            Filter = Input { Value = FuID { "Fast Gaussian" }, },
            Threshold = Input { Value = ${f(Math.max(0.45, 0.82 - o.halation * 0.24))}, },
            Gain = Input { Value = ${f(0.45 + o.halation * 1.45)}, },
            XGlowSize = Input { Value = ${f(12 + o.halation * 26, 2)}, },
            RedScale = Input { Value = 1.3500, },
            GreenScale = Input { Value = 0.3600, },
            BlueScale = Input { Value = 0.0800, },
            Blend = Input { Value = ${f(Math.min(1, o.halation * 0.85))}, },
          },
          ViewInfo = OperatorInfo { Pos = { ${posX}, 0 } },
        },`);
    exposedControls.push({ sourceOp: nodeName, source: 'Blend', name: '35mm Halation' });
    prevNode = nodeName;
  }

  // 3. Soft Specular Bloom (SoftGlow neutral)
  if (bloomActive) {
    posX += 130;
    const nodeName = 'FF_SoftBloom';
    toolBlocks.push(`        ${nodeName} = SoftGlow {
          CtrlWShown = false,
          NameSet = true,
          Inputs = {
${wireInput(prevNode)}
            Filter = Input { Value = FuID { "Fast Gaussian" }, },
            Threshold = Input { Value = ${f(Math.max(0.4, 0.78 - o.bloom * 0.26))}, },
            Gain = Input { Value = ${f(0.4 + o.bloom * 1.2)}, },
            XGlowSize = Input { Value = ${f(18 + o.bloom * 34, 2)}, },
            Blend = Input { Value = ${f(Math.min(1, o.bloom * 0.85))}, },
          },
          ViewInfo = OperatorInfo { Pos = { ${posX}, 0 } },
        },`);
    exposedControls.push({ sourceOp: nodeName, source: 'Blend', name: 'Soft Bloom' });
    prevNode = nodeName;
  }

  // 4. Lateral Chromatic Aberration (PrismBlur)
  if (chromActive) {
    posX += 130;
    const nodeName = 'FF_ChromaticDispersion';
    toolBlocks.push(`        ${nodeName} = PrismBlur {
          CtrlWShown = false,
          NameSet = true,
          Inputs = {
${wireInput(prevNode)}
            BlurStrength = Input { Value = ${f(0.05 + o.chromaticAberration * 0.22)}, },
            AberrationStrength = Input { Value = ${f(o.chromaticAberration * 0.65)}, },
            VignetteSize = Input { Value = 0.6500, },
            VignetteSharpness = Input { Value = 0.4500, },
            Blend = Input { Value = ${f(o.chromaticAberration)}, },
          },
          ViewInfo = OperatorInfo { Pos = { ${posX}, 0 } },
        },`);
    exposedControls.push({
      sourceOp: nodeName,
      source: 'AberrationStrength',
      name: 'Chromatic Aberration',
    });
    prevNode = nodeName;
  }

  // 5. Soft Optical Blur
  if (blurActive) {
    posX += 130;
    const nodeName = 'FF_OpticalBlur';
    toolBlocks.push(`        ${nodeName} = Blur {
          CtrlWShown = false,
          NameSet = true,
          Inputs = {
${wireInput(prevNode)}
            Filter = Input { Value = FuID { "Gaussian" }, },
            XBlurSize = Input { Value = ${f(o.blur * 14, 2)}, },
            Blend = Input { Value = 1.0000, },
          },
          ViewInfo = OperatorInfo { Pos = { ${posX}, 0 } },
        },`);
    exposedControls.push({ sourceOp: nodeName, source: 'XBlurSize', name: 'Soft Optical Blur' });
    prevNode = nodeName;
  }

  // 6. CRT Scanlines & Analog VHS Glitch (native Fusion TV node)
  if (tvActive) {
    posX += 130;
    const nodeName = 'FF_CrtVhsSignal';
    toolBlocks.push(`        ${nodeName} = TV {
          CtrlWShown = false,
          NameSet = true,
          Inputs = {
${wireInput(prevNode)}
            ScanLines = Input { Value = ${f(m.crtScanlines * 0.75)}, },
            Power = Input { Value = ${f(0.15 + m.crtScanlines * 0.45)}, },
            Horizontal = Input { Value = ${f(m.glitch * 0.08)}, },
            Noise = Input { Value = ${f(m.glitch * 0.35)}, },
            Blend = Input { Value = ${f(Math.max(m.crtScanlines, m.glitch))}, },
          },
          ViewInfo = OperatorInfo { Pos = { ${posX}, 0 } },
        },`);
    exposedControls.push({ sourceOp: nodeName, source: 'ScanLines', name: 'CRT Scanlines' });
    prevNode = nodeName;
  }

  // 7. Celluloid Film Grain
  if (grainActive) {
    posX += 130;
    const nodeName = 'FF_FilmGrain';
    toolBlocks.push(`        ${nodeName} = FilmGrain {
          CtrlWShown = false,
          NameSet = true,
          Inputs = {
${wireInput(prevNode)}
            Strength = Input { Value = ${f(o.grain * 0.42)}, },
            Size = Input { Value = ${f(1.0 + o.grain * 0.65, 3)}, },
            Spread = Input { Value = 0.5000, },
            Monochrome = Input { Value = 1, },
            Blend = Input { Value = ${f(Math.min(1, 0.35 + o.grain * 0.65))}, },
          },
          ViewInfo = OperatorInfo { Pos = { ${posX}, 0 } },
        },`);
    exposedControls.push({ sourceOp: nodeName, source: 'Strength', name: 'Film Grain' });
    prevNode = nodeName;
  }

  // 8. Handheld Camera Shake / Kinetic Motion
  if (shakeActive) {
    posX += 130;
    const nodeName = 'FF_CameraShake';
    const xDev = m.shakeAmount * 0.045 + m.whipPan * 0.12;
    const yDev = m.shakeAmount * 0.035;
    const rotDev = m.shakeAmount * 0.04;
    const speed = Math.max(0.2, m.shakeFrequency * 0.25 + m.zoomPunch * 0.4);
    toolBlocks.push(`        ${nodeName} = CameraShake {
          CtrlWShown = false,
          NameSet = true,
          Inputs = {
${wireInput(prevNode)}
            XDeviation = Input { Value = ${f(xDev)}, },
            YDeviation = Input { Value = ${f(yDev)}, },
            RotationDeviation = Input { Value = ${f(rotDev)}, },
            Randomness = Input { Value = 0.6500, },
            OverallStrength = Input { Value = ${f(Math.min(1, Math.max(m.shakeAmount, m.zoomPunch * 0.6, m.whipPan * 0.8)))}, },
            Speed = Input { Value = ${f(speed, 3)}, },
            Edges = Input { Value = 3, },
            Blend = Input { Value = 1.0000, },
          },
          ViewInfo = OperatorInfo { Pos = { ${posX}, 0 } },
        },`);
    exposedControls.push(
      { sourceOp: nodeName, source: 'OverallStrength', name: 'Camera Shake Strength' },
      { sourceOp: nodeName, source: 'Speed', name: 'Camera Shake Speed' }
    );
    prevNode = nodeName;
  }

  // 9. Optical Vignette (inverted soft EllipseMask -> BrightnessContrast)
  if (vignetteActive) {
    posX += 130;
    const maskNode = 'FF_VignetteMask';
    const vigNode = 'FF_OpticalVignette';
    toolBlocks.push(`        ${maskNode} = EllipseMask {
          CtrlWShown = false,
          NameSet = true,
          Inputs = {
            Invert = Input { Value = 1, },
            SoftEdge = Input { Value = ${f(0.18 + o.vignette * 0.14)}, },
            Width = Input { Value = ${f(Math.max(0.55, 0.96 - o.vignette * 0.22))}, },
            Height = Input { Value = ${f(Math.max(0.55, 0.94 - o.vignette * 0.22))}, },
          },
          ViewInfo = OperatorInfo { Pos = { ${posX}, -95 } },
        },`);
    toolBlocks.push(`        ${vigNode} = BrightnessContrast {
          CtrlWShown = false,
          NameSet = true,
          Inputs = {
            EffectMask = Input {
              SourceOp = "${maskNode}",
              Source = "Mask",
            },
${wireInput(prevNode)}
            Gain = Input { Value = ${f(Math.max(0.12, 1 - o.vignette * 0.78))}, },
            Blend = Input { Value = ${f(o.vignette)}, },
          },
          ViewInfo = OperatorInfo { Pos = { ${posX}, 0 } },
        },`);
    exposedControls.push({ sourceOp: vigNode, source: 'Blend', name: 'Optical Vignette' });
    prevNode = vigNode;
  }

  const instanceInputs = exposedControls
    .map(
      (ctrl, i) => `        Input${i + 1} = InstanceInput {
          SourceOp = "${ctrl.sourceOp}",
          Source = "${ctrl.source}",
          Name = "${escapeQuotedString(ctrl.name)}",
          Page = "Controls",
        },`
    )
    .join('\n');

  const content = `{
  -- Generated by RushKit — DaVinci Resolve Fusion Macro
  -- Preset: ${stack.name}
  -- Tip: Copy this entire file and press Ctrl+V (or Cmd+V) directly in Fusion's node graph!
  Tools = ordered() {
    ${macroId} = MacroOperator {
      CustomData = {
        RushKitPreset = "${escapeQuotedString(stack.name)}",
        RushKitVersion = "1.0.0",
      },
      Inputs = ordered() {
        MainInput1 = InstanceInput {
          SourceOp = "${firstNode}",
          Source = "Input",
        },
${instanceInputs}
      },
      Outputs = {
        MainOutput1 = InstanceOutput {
          SourceOp = "${prevNode}",
          Source = "Output",
        },
      },
      ViewInfo = GroupInfo { Pos = { 0, 0 } },
      Tools = ordered() {
${toolBlocks.join('\n')}
      },
    },
  },
  ActiveTool = "${macroId}",
}
`;

  const activeNodeCount = toolBlocks.length;

  return {
    target: 'resolveFusion',
    label: meta.label,
    software: meta.software,
    filename: `${slug}.setting`,
    extension: meta.extension,
    language: meta.language,
    content,
    installSteps: [
      'Instant Paste: Click "Copy Code", open DaVinci Resolve -> Fusion Page, click inside the Node Graph, and press Ctrl+V (Windows) or Cmd+V (macOS). Wire MediaIn1 -> Macro -> MediaOut1.',
      'Edit Page Effect (Windows): Save this .setting file into %APPDATA%\\Blackmagic Design\\DaVinci Resolve\\Support\\Fusion\\Templates\\Edit\\Effects\\RushKit\\.',
      'Edit Page Effect (macOS): Save this .setting file into ~/Library/Application Support/Blackmagic Design/DaVinci Resolve/Fusion/Templates/Edit/Effects/RushKit/.',
      'Restart Resolve and drag the macro straight onto any Edit Page clip or Adjustment Clip from Effects -> Effects -> RushKit.',
    ],
    notes: [
      `Compiles a wired ${activeNodeCount}-node native Fusion MacroOperator (${macroId}) with ${exposedControls.length} exposed inspector sliders.`,
      'Zero third-party Resolve plugins required: uses built-in ColorCorrector, SoftGlow, PrismBlur, Blur, TV, FilmGrain, CameraShake, and EllipseMask nodes.',
      'Works in both DaVinci Resolve Free and Studio editions.',
    ],
  };
}
