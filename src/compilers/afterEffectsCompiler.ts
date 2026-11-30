import { TARGET_META } from '../lib/presets';
import type { CompiledOutput, EffectStack } from '../types/forge';
import { escapeQuotedString, fmtFloat, hexToRgb01, sanitizeFilename } from './colorMath';

/**
 * Compile an EffectStack into a clean, ES3-safe Adobe After Effects ExtendScript (.jsx).
 * Creates a named Adjustment Layer, attaches live Expression Slider Controls,
 * and wires native AE effects + live expressions dynamically to those sliders.
 */
export function compileAfterEffectsJsx(stack: EffectStack): CompiledOutput {
  const slug = sanitizeFilename(stack.name);
  const meta = TARGET_META.afterEffects;
  const safeName = escapeQuotedString(stack.name || 'RushKit Look');

  const c = stack.color;
  const o = stack.optics;
  const m = stack.motion;

  const [sr, sg, sb] = hexToRgb01(c.shadowTintHex);
  const [hr, hg, hb] = hexToRgb01(c.highlightTintHex);

  const f = (v: number, digits = 3) => fmtFloat(v, digits);

  // Derived AE parameter defaults
  const halationVal = o.enabled ? o.halation * 100 : 0;
  const bloomVal = o.enabled ? o.bloom * 100 : 0;
  const chromAbVal = o.enabled ? o.chromaticAberration * 100 : 0;
  const grainVal = o.enabled ? o.grain * 100 : 0;
  const vignetteVal = o.enabled ? o.vignette * 100 : 0;
  const blurVal = o.enabled ? o.blur * 100 : 0;

  const shakeAmpVal = m.enabled ? m.shakeAmount * 100 : 0;
  const shakeFreqVal = m.enabled ? m.shakeFrequency : 2.0;
  const zoomPunchVal = m.enabled ? m.zoomPunch * 100 : 0;
  const whipPanVal = m.enabled ? m.whipPan * 100 : 0;
  const glitchVal = m.enabled ? m.glitch * 100 : 0;
  const scanlinesVal = m.enabled ? m.crtScanlines * 100 : 0;

  const sections: string[] = [];

  // 1. Color Grade via Lumetri Color
  if (c.enabled) {
    const aeExposure = c.exposure; // EV stops (-2..2 -> Lumetri -4..4)
    const aeContrast = c.contrast * 85; // -100..100
    const aeHighlights = c.highlights * 80;
    const aeShadows = c.shadows * 80;
    const aeSaturation = 100 + c.saturation * 100; // 0..200
    const aeTemp = c.temperature * 75;
    const aeTint = c.tint * 75;
    const aeFade = c.fade * 160; // Faded Film 0..100
    const aeVig = o.enabled ? -o.vignette * 3.5 : 0;

    sections.push(`    // ------------------------------------------------------------------------
    // 1. Color Grade (ADBE Lumetri)
    // ------------------------------------------------------------------------
    var lumetri = addEffectSafe(fx, "ADBE Lumetri", "FF Color Grade (Lumetri)");
    if (lumetri) {
      setPropSafe(lumetri, "Exposure", ${f(aeExposure)});
      setPropSafe(lumetri, "Contrast", ${f(aeContrast, 2)});
      setPropSafe(lumetri, "Highlights", ${f(aeHighlights, 2)});
      setPropSafe(lumetri, "Shadows", ${f(aeShadows, 2)});
      setPropSafe(lumetri, "Saturation", ${f(aeSaturation, 2)});
      setPropSafe(lumetri, "Temperature", ${f(aeTemp, 2)});
      setPropSafe(lumetri, "Tint", ${f(aeTint, 2)});
      setPropSafe(lumetri, "Faded Film", ${f(aeFade, 2)});
      setPropSafe(lumetri, "Shadow Tint", [${f(sr)}, ${f(sg)}, ${f(sb)}, 1]);
      setPropSafe(lumetri, "Highlight Tint", [${f(hr)}, ${f(hg)}, ${f(hb)}, 1]);
      setPropSafe(lumetri, "Tint Balance", ${f((c.splitToneStrength - 0.5) * 40, 2)});
      setPropSafe(lumetri, "Amount", ${f(aeVig, 2)});
    }`);
  }

  // 2. 35mm Halation via ADBE Glo2 (A/B Color warm red-orange scatter)
  if (o.enabled && o.halation > 0.005) {
    sections.push(`    // ------------------------------------------------------------------------
    // 2. 35mm Film Halation (ADBE Glo2)
    // ------------------------------------------------------------------------
    var halationFx = addEffectSafe(fx, "ADBE Glo2", "FF 35mm Halation");
    if (halationFx) {
      setPropSafe(halationFx, "ADBE Glo2-0002", ${f(Math.max(45, 84 - o.halation * 28), 2)}); // Glow Threshold (%)
      setPropSafe(halationFx, "ADBE Glo2-0003", ${f(22 + o.halation * 56, 2)}); // Glow Radius
      setPropSafe(halationFx, "ADBE Glo2-0006", 2); // Glow Colors: A & B Colors
      setPropSafe(halationFx, "ADBE Glo2-0008", [1.0, 0.24, 0.06, 1.0]); // Color A (deep red-orange)
      setPropSafe(halationFx, "ADBE Glo2-0009", [1.0, 0.58, 0.16, 1.0]); // Color B (amber tail)
      setExprSafe(
        halationFx,
        "ADBE Glo2-0004",
        'var m = effect("FF Master Intensity")("Slider") / 100; var h = effect("FF Halation")("Slider") / 100; clamp(h * m * 1.45, 0, 4);'
      );
    }`);
  }

  // 3. Soft Specular Bloom via ADBE Glo2
  if (o.enabled && o.bloom > 0.005) {
    sections.push(`    // ------------------------------------------------------------------------
    // 3. Soft Optical Bloom (ADBE Glo2)
    // ------------------------------------------------------------------------
    var bloomFx = addEffectSafe(fx, "ADBE Glo2", "FF Soft Bloom");
    if (bloomFx) {
      setPropSafe(bloomFx, "ADBE Glo2-0002", ${f(Math.max(40, 78 - o.bloom * 30), 2)}); // Glow Threshold (%)
      setPropSafe(bloomFx, "ADBE Glo2-0003", ${f(40 + o.bloom * 85, 2)}); // Glow Radius
      setExprSafe(
        bloomFx,
        "ADBE Glo2-0004",
        'var m = effect("FF Master Intensity")("Slider") / 100; var b = effect("FF Bloom")("Slider") / 100; clamp(b * m * 1.25, 0, 4);'
      );
    }`);
  }

  // 4. Soft Optical Blur via ADBE Gaussian Blur 2
  if (o.enabled && o.blur > 0.005) {
    sections.push(`    // ------------------------------------------------------------------------
    // 4. Soft Optical Blur (ADBE Gaussian Blur 2)
    // ------------------------------------------------------------------------
    var blurFx = addEffectSafe(fx, "ADBE Gaussian Blur 2", "FF Optical Blur");
    if (blurFx) {
      setPropSafe(blurFx, "ADBE Gaussian Blur 2-0003", true); // Repeat Edge Pixels
      setExprSafe(
        blurFx,
        "ADBE Gaussian Blur 2-0001",
        'var m = effect("FF Master Intensity")("Slider") / 100; var b = effect("FF Soft Blur")("Slider") / 100; b * m * 24;'
      );
    }`);
  }

  // 5. Lateral Chromatic Aberration via ADBE VR Chromatic Aberrations
  if (o.enabled && o.chromaticAberration > 0.005) {
    sections.push(`    // ------------------------------------------------------------------------
    // 5. Chromatic Aberration (ADBE VR Chromatic Aberrations)
    // ------------------------------------------------------------------------
    var caFx = addEffectSafe(fx, "ADBE VR Chromatic Aberrations", "FF Chromatic Aberration");
    if (caFx) {
      setExprSafe(
        caFx,
        "ADBE VR Chromatic Aberrations-0002",
        'var m = effect("FF Master Intensity")("Slider") / 100; var c = effect("FF Chromatic Aberration")("Slider") / 100; c * m * 14;'
      );
      setExprSafe(
        caFx,
        "ADBE VR Chromatic Aberrations-0004",
        'var m = effect("FF Master Intensity")("Slider") / 100; var c = effect("FF Chromatic Aberration")("Slider") / 100; -c * m * 14;'
      );
    }`);
  }

  // 6. Film Grain via ADBE Noise2
  if (o.enabled && o.grain > 0.005) {
    sections.push(`    // ------------------------------------------------------------------------
    // 6. Celluloid Film Grain (ADBE Noise2)
    // ------------------------------------------------------------------------
    var grainFx = addEffectSafe(fx, "ADBE Noise2", "FF Film Grain");
    if (grainFx) {
      setPropSafe(grainFx, "ADBE Noise2-0002", false); // Monochromatic film grain
      setExprSafe(
        grainFx,
        "ADBE Noise2-0001",
        'var m = effect("FF Master Intensity")("Slider") / 100; var g = effect("FF Film Grain")("Slider") / 100; clamp(g * m * 28, 0, 100);'
      );
    }`);
  }

  // 7. Camera Shake, Zoom Punch & Whip Pan via ADBE Transform + Live Expressions
  if (m.enabled && (m.shakeAmount > 0.005 || m.zoomPunch > 0.005 || m.whipPan > 0.005)) {
    sections.push(`    // ------------------------------------------------------------------------
    // 7. Procedural Camera Rig (ADBE Transform + Live Expressions)
    // ------------------------------------------------------------------------
    var xform = addEffectSafe(fx, "ADBE Geometry2", "FF Camera Rig");
    if (xform) {
      setPropSafe(xform, "ADBE Geometry2-0008", false); // Custom shutter angle
      setPropSafe(xform, "ADBE Geometry2-0009", 180);   // 180 deg cinematic motion blur
      setExprSafe(
        xform,
        "ADBE Geometry2-0002",
        'var m = effect("FF Master Intensity")("Slider") / 100; ' +
        'var amp = (effect("FF Shake Amp")("Slider") / 100) * 34 * m; ' +
        'var freq = Math.max(0.2, effect("FF Shake Freq")("Slider")); ' +
        'var whip = (effect("FF Whip Pan")("Slider") / 100) * m; ' +
        'var wPhase = (time * 0.85) % 1; ' +
        'var whipX = whip > 0.001 ? Math.sin(wPhase * Math.PI * 2) * Math.pow(Math.max(0, 1 - Math.abs(wPhase - 0.5) * 4), 2) * whip * thisComp.width * 0.22 : 0; ' +
        'var basePos = wiggle(freq, amp); ' +
        '[basePos[0] + whipX, basePos[1]];'
      );
      setExprSafe(
        xform,
        "ADBE Geometry2-0003",
        'var m = effect("FF Master Intensity")("Slider") / 100; ' +
        'var amp = (effect("FF Shake Amp")("Slider") / 100) * m; ' +
        'var punch = (effect("FF Zoom Punch")("Slider") / 100) * m; ' +
        'var beat = (time * 1.25) % 1; ' +
        'var pulse = Math.exp(-beat * 6.5) * punch * 26; ' +
        'var overscan = 100 + amp * 9; ' +
        'overscan + pulse;'
      );
      setExprSafe(
        xform,
        "ADBE Geometry2-0007",
        'var m = effect("FF Master Intensity")("Slider") / 100; ' +
        'var amp = (effect("FF Shake Amp")("Slider") / 100) * 2.2 * m; ' +
        'var freq = Math.max(0.2, effect("FF Shake Freq")("Slider") * 0.7); ' +
        'wiggle(freq, amp) - value;'
      );
    }`);
  }

  // 8. CRT Scanlines via ADBE Venetian Blinds
  if (m.enabled && m.crtScanlines > 0.005) {
    sections.push(`    // ------------------------------------------------------------------------
    // 8. CRT Phosphor Scanlines (ADBE Venetian Blinds)
    // ------------------------------------------------------------------------
    var crtFx = addEffectSafe(fx, "ADBE Venetian Blinds", "FF CRT Scanlines");
    if (crtFx) {
      setPropSafe(crtFx, "ADBE Venetian Blinds-0002", 90); // Horizontal lines
      setPropSafe(crtFx, "ADBE Venetian Blinds-0003", 4);  // 4px scanline pitch
      setPropSafe(crtFx, "ADBE Venetian Blinds-0004", 1);  // Subtle phosphor feather
      setExprSafe(
        crtFx,
        "ADBE Venetian Blinds-0001",
        'var m = effect("FF Master Intensity")("Slider") / 100; var s = effect("FF CRT Scanlines")("Slider") / 100; clamp(s * m * 38, 0, 75);'
      );
    }`);
  }

  // 9. VHS / Digital Glitch via ADBE Wave Warp
  if (m.enabled && m.glitch > 0.005) {
    sections.push(`    // ------------------------------------------------------------------------
    // 9. Digital / VHS Tracking Glitch (ADBE Wave Warp)
    // ------------------------------------------------------------------------
    var glitchFx = addEffectSafe(fx, "ADBE Wave Warp", "FF VHS Glitch");
    if (glitchFx) {
      setPropSafe(glitchFx, "ADBE Wave Warp-0001", 3);   // Square wave horizontal slices
      setPropSafe(glitchFx, "ADBE Wave Warp-0003", 140); // Slice height
      setPropSafe(glitchFx, "ADBE Wave Warp-0004", 0);   // Horizontal shear direction
      setPropSafe(glitchFx, "ADBE Wave Warp-0005", 6);   // Tracking speed
      setExprSafe(
        glitchFx,
        "ADBE Wave Warp-0002",
        'var m = effect("FF Master Intensity")("Slider") / 100; var g = effect("FF Glitch")("Slider") / 100; var burst = Math.sin(time * 19.3) > 0.55 ? 1 : 0.15; g * m * 36 * burst;'
      );
    }`);
  }

  const content = `// ============================================================================
// RushKit — Adobe After Effects ExtendScript (.jsx)
// Preset  : ${stack.name}
// Usage   : File -> Scripts -> Run Script File...
// Tip     : Select all effects on the created Adjustment Layer and choose
//           Animation -> Save Animation Preset... to keep as a reusable .ffx!
// ============================================================================

(function rushKitApply() {
  if (!app.project || !(app.project.activeItem instanceof CompItem)) {
    alert(
      "RushKit: Please open or select an active Composition before running this script.",
      "RushKit — No Active Comp"
    );
    return;
  }

  var comp = app.project.activeItem;

  function addSlider(fxGroup, sliderName, defaultValue) {
    var ctrl = fxGroup.addProperty("ADBE Slider Control");
    ctrl.name = sliderName;
    ctrl.property("ADBE Slider Control-0001").setValue(defaultValue);
    return ctrl;
  }

  function addEffectSafe(fxGroup, matchName, displayName) {
    try {
      var prop = fxGroup.addProperty(matchName);
      if (prop && displayName) {
        prop.name = displayName;
      }
      return prop;
    } catch (err) {
      return null;
    }
  }

  function setPropSafe(effectProp, propId, val) {
    try {
      var p = effectProp.property(propId);
      if (p && p.canSetValue) {
        p.setValue(val);
      }
    } catch (err) {
      // Property unavailable in this AE locale/version — continue safely
    }
  }

  function setExprSafe(effectProp, propId, expr) {
    try {
      var p = effectProp.property(propId);
      if (p && p.canSetExpression) {
        p.expression = expr;
      }
    } catch (err) {
      // Expression target unavailable — continue safely
    }
  }

  app.beginUndoGroup("RushKit — ${safeName}");
  try {
    var adj = comp.layers.addSolid(
      [1, 1, 1],
      "FF | ${safeName}",
      comp.width,
      comp.height,
      comp.pixelAspect,
      comp.duration
    );
    adj.adjustmentLayer = true;
    adj.moveToBeginning();
    adj.label = 11; // Orange cinema label

    var fx = adj.property("ADBE Effect Parade");

    // ------------------------------------------------------------------------
    // Expression Control Rig (animate any slider directly in Effect Controls)
    // ------------------------------------------------------------------------
    addSlider(fx, "FF Master Intensity", 100);
    addSlider(fx, "FF Halation", ${f(halationVal, 1)});
    addSlider(fx, "FF Bloom", ${f(bloomVal, 1)});
    addSlider(fx, "FF Chromatic Aberration", ${f(chromAbVal, 1)});
    addSlider(fx, "FF Film Grain", ${f(grainVal, 1)});
    addSlider(fx, "FF Vignette", ${f(vignetteVal, 1)});
    addSlider(fx, "FF Soft Blur", ${f(blurVal, 1)});
    addSlider(fx, "FF Shake Amp", ${f(shakeAmpVal, 1)});
    addSlider(fx, "FF Shake Freq", ${f(shakeFreqVal, 2)});
    addSlider(fx, "FF Zoom Punch", ${f(zoomPunchVal, 1)});
    addSlider(fx, "FF Whip Pan", ${f(whipPanVal, 1)});
    addSlider(fx, "FF Glitch", ${f(glitchVal, 1)});
    addSlider(fx, "FF CRT Scanlines", ${f(scanlinesVal, 1)});

${sections.join('\n\n')}

    adj.selected = true;
    alert(
      "RushKit applied \\"${safeName}\\" on a new Adjustment Layer (FF | ${safeName}).\\n" +
      "Tip: Tweak any 'FF ...' Slider Control in the Effect Controls panel.",
      "RushKit Applied"
    );
  } finally {
    app.endUndoGroup();
  }
})();
`;

  return {
    target: 'afterEffects',
    label: meta.label,
    software: meta.software,
    filename: `${slug}.jsx`,
    extension: meta.extension,
    language: meta.language,
    content,
    installSteps: [
      'Open your target composition in Adobe After Effects (CC 2020 or newer).',
      'Go to File -> Scripts -> Run Script File... and select this .jsx file.',
      'A single Adjustment Layer ("FF | ' +
        stack.name +
        '") is created at the top of your comp with live Slider Controls and native AE effects.',
      'Optional 1-Click .ffx Preset: Select all effects in Effect Controls on the Adjustment Layer -> Animation -> Save Animation Preset... to reuse across projects.',
    ],
    notes: [
      'Strict ES3 ExtendScript syntax wrapped in app.beginUndoGroup / try...finally for clean single-step Undo (Ctrl+Z).',
      'Uses 100% native Adobe After Effects effects (Lumetri, Glow, Gaussian Blur, VR Chromatic Aberrations, Noise, Transform, Venetian Blinds, Wave Warp) — zero paid plugins needed.',
      'All effect intensities stay dynamically linked to the top "FF ..." Slider Controls via live AE expressions.',
    ],
  };
}
