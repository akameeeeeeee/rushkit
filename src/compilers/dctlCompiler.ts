import { TARGET_META } from '../lib/presets';
import type { CompiledOutput, EffectStack } from '../types/forge';
import { fmtFloat, hexToRgb01, sanitizeFilename } from './colorMath';

/**
 * Compile an EffectStack into a valid, compile-ready DaVinci Resolve DCTL (.dctl)
 * GPU shader with live Color Page UI sliders and Resolve-safe intrinsics.
 */
export function compileResolveDctl(stack: EffectStack): CompiledOutput {
  const slug = sanitizeFilename(stack.name);
  const meta = TARGET_META.resolveDctl;

  const c = stack.color;
  const o = stack.optics;
  const m = stack.motion;

  const colorOn = c.enabled;
  const opticsOn = o.enabled;
  const motionOn = m.enabled;

  const exposure = colorOn ? c.exposure : 0;
  const contrast = colorOn ? c.contrast : 0;
  const saturation = colorOn ? c.saturation : 0;
  const temperature = colorOn ? c.temperature : 0;
  const tint = colorOn ? c.tint : 0;
  const highlights = colorOn ? c.highlights : 0;
  const shadows = colorOn ? c.shadows : 0;
  const fade = colorOn ? c.fade : 0;
  const splitStrength = colorOn ? c.splitToneStrength : 0;

  const halation = opticsOn ? o.halation : 0;
  const bloom = opticsOn ? o.bloom : 0;
  const chromAb = opticsOn ? o.chromaticAberration : 0;
  const grain = opticsOn ? o.grain : 0;
  const vignette = opticsOn ? o.vignette : 0;
  const blur = opticsOn ? o.blur : 0;

  const scanlines = motionOn ? m.crtScanlines : 0;

  const [sr, sg, sb] = hexToRgb01(c.shadowTintHex);
  const [hr, hg, hb] = hexToRgb01(c.highlightTintHex);

  const f = (v: number, digits = 3) => fmtFloat(v, digits);
  const fl = (v: number, digits = 4) => `${fmtFloat(v, digits)}f`;

  const code = `// ============================================================================
// RushKit — DaVinci Resolve DCTL GPU Shader
// Preset   : ${stack.name}
// Target   : DaVinci Resolve Studio (Color Page -> OpenFX -> DCTL)
// Pipeline : Chromatic Aberration -> Soft Blur -> 35mm Halation & Bloom ->
//            Color Grade & Split Toning -> CRT Scanlines -> Vignette -> Grain
// ============================================================================

DEFINE_UI_PARAMS(p_Intensity, Master Intensity, DCTLUI_SLIDER_FLOAT, 1.000, 0.000, 2.000, 0.010)
DEFINE_UI_PARAMS(p_Exposure, Exposure EV, DCTLUI_SLIDER_FLOAT, ${f(exposure)}, -2.000, 2.000, 0.010)
DEFINE_UI_PARAMS(p_Contrast, Contrast, DCTLUI_SLIDER_FLOAT, ${f(contrast)}, -1.000, 1.000, 0.010)
DEFINE_UI_PARAMS(p_Saturation, Saturation, DCTLUI_SLIDER_FLOAT, ${f(saturation)}, -1.000, 1.000, 0.010)
DEFINE_UI_PARAMS(p_Temperature, Temperature, DCTLUI_SLIDER_FLOAT, ${f(temperature)}, -1.000, 1.000, 0.010)
DEFINE_UI_PARAMS(p_Tint, Tint, DCTLUI_SLIDER_FLOAT, ${f(tint)}, -1.000, 1.000, 0.010)
DEFINE_UI_PARAMS(p_Highlights, Highlights, DCTLUI_SLIDER_FLOAT, ${f(highlights)}, -1.000, 1.000, 0.010)
DEFINE_UI_PARAMS(p_Shadows, Shadows, DCTLUI_SLIDER_FLOAT, ${f(shadows)}, -1.000, 1.000, 0.010)
DEFINE_UI_PARAMS(p_Fade, Matte Fade, DCTLUI_SLIDER_FLOAT, ${f(fade)}, 0.000, 0.500, 0.005)
DEFINE_UI_PARAMS(p_SplitStrength, Split Tone, DCTLUI_SLIDER_FLOAT, ${f(splitStrength)}, 0.000, 1.000, 0.010)
DEFINE_UI_PARAMS(p_Halation, 35mm Halation, DCTLUI_SLIDER_FLOAT, ${f(halation)}, 0.000, 1.000, 0.010)
DEFINE_UI_PARAMS(p_Bloom, Soft Bloom, DCTLUI_SLIDER_FLOAT, ${f(bloom)}, 0.000, 1.000, 0.010)
DEFINE_UI_PARAMS(p_ChromAb, Chromatic Aberration, DCTLUI_SLIDER_FLOAT, ${f(chromAb)}, 0.000, 1.000, 0.010)
DEFINE_UI_PARAMS(p_Grain, Film Grain, DCTLUI_SLIDER_FLOAT, ${f(grain)}, 0.000, 1.000, 0.010)
DEFINE_UI_PARAMS(p_Vignette, Vignette, DCTLUI_SLIDER_FLOAT, ${f(vignette)}, 0.000, 1.000, 0.010)
DEFINE_UI_PARAMS(p_Blur, Soft Blur, DCTLUI_SLIDER_FLOAT, ${f(blur)}, 0.000, 1.000, 0.010)
DEFINE_UI_PARAMS(p_Scanlines, CRT Scanlines, DCTLUI_SLIDER_FLOAT, ${f(scanlines)}, 0.000, 1.000, 0.010)

// Baked split-toning palette from RushKit preset (${c.shadowTintHex} / ${c.highlightTintHex})
__CONSTANT__ float FF_SHADOW_R = ${fl(sr)};
__CONSTANT__ float FF_SHADOW_G = ${fl(sg)};
__CONSTANT__ float FF_SHADOW_B = ${fl(sb)};
__CONSTANT__ float FF_HIGHLIGHT_R = ${fl(hr)};
__CONSTANT__ float FF_HIGHLIGHT_G = ${fl(hg)};
__CONSTANT__ float FF_HIGHLIGHT_B = ${fl(hb)};

__DEVICE__ inline float ff_clamp01(float x) {
    return _fminf(1.0f, _fmaxf(0.0f, x));
}

__DEVICE__ inline int ff_clampi(int v, int lo, int hi) {
    return v < lo ? lo : (v > hi ? hi : v);
}

__DEVICE__ inline float ff_smoothstep(float edge0, float edge1, float x) {
    float t = ff_clamp01((x - edge0) / _fmaxf(0.0001f, edge1 - edge0));
    return t * t * (3.0f - 2.0f * t);
}

__DEVICE__ inline float ff_luma(float3 c) {
    return 0.2126f * c.x + 0.7152f * c.y + 0.0722f * c.z;
}

__DEVICE__ inline float3 ff_sample_rgb(
    __TEXTURE__ p_TexR,
    __TEXTURE__ p_TexG,
    __TEXTURE__ p_TexB,
    int x,
    int y,
    int w,
    int h
) {
    int cx = ff_clampi(x, 0, w - 1);
    int cy = ff_clampi(y, 0, h - 1);
    return make_float3(
        _tex2D(p_TexR, cx, cy),
        _tex2D(p_TexG, cx, cy),
        _tex2D(p_TexB, cx, cy)
    );
}

__DEVICE__ inline float ff_grain_hash(float px, float py) {
    float s = _sinf(px * 12.9898f + py * 78.233f) * 43758.5453f;
    return s - _floorf(s);
}

__DEVICE__ float3 ff_color_grade(
    float3 col,
    float exposure,
    float contrast,
    float saturation,
    float temperature,
    float tint,
    float highlights,
    float shadows,
    float fade,
    float splitStrength
) {
    float r = ff_clamp01(col.x);
    float g = ff_clamp01(col.y);
    float b = ff_clamp01(col.z);

    // 1. Exposure EV
    float expMult = _powf(2.0f, exposure);
    r *= expMult;
    g *= expMult;
    b *= expMult;

    // 2. White Balance (Temperature & Tint)
    r *= _fmaxf(0.05f, 1.0f + temperature * 0.22f + tint * 0.08f);
    g *= _fmaxf(0.05f, 1.0f - tint * 0.16f);
    b *= _fmaxf(0.05f, 1.0f - temperature * 0.22f + tint * 0.08f);

    // 3. Highlights & Shadows tonal shaping
    float lumaPre = ff_clamp01(0.2126f * r + 0.7152f * g + 0.0722f * b);
    float shadowMask = (1.0f - lumaPre) * (1.0f - lumaPre);
    float highlightMask = lumaPre * lumaPre;
    float toneShift = shadows * 0.32f * shadowMask + highlights * 0.32f * highlightMask;
    r = _fmaxf(0.0f, r + toneShift);
    g = _fmaxf(0.0f, g + toneShift);
    b = _fmaxf(0.0f, b + toneShift);

    // 4. Contrast around 0.5 pivot
    float cSlope = 1.0f + contrast * 0.85f;
    r = ff_clamp01((r - 0.5f) * cSlope + 0.5f);
    g = ff_clamp01((g - 0.5f) * cSlope + 0.5f);
    b = ff_clamp01((b - 0.5f) * cSlope + 0.5f);

    // 5. Saturation
    float satMult = _fmaxf(0.0f, 1.0f + saturation);
    float lumaSat = 0.2126f * r + 0.7152f * g + 0.0722f * b;
    r = ff_clamp01(lumaSat + (r - lumaSat) * satMult);
    g = ff_clamp01(lumaSat + (g - lumaSat) * satMult);
    b = ff_clamp01(lumaSat + (b - lumaSat) * satMult);

    // 6. Split Toning
    if (splitStrength > 0.0001f) {
        float lumaSplit = ff_clamp01(0.2126f * r + 0.7152f * g + 0.0722f * b);
        float sWeight = (1.0f - ff_smoothstep(0.05f, 0.65f, lumaSplit)) * splitStrength * 0.42f;
        float hWeight = ff_smoothstep(0.35f, 0.95f, lumaSplit) * splitStrength * 0.42f;
        r = ff_clamp01(r + (FF_SHADOW_R - r) * sWeight + (FF_HIGHLIGHT_R - r) * hWeight);
        g = ff_clamp01(g + (FF_SHADOW_G - g) * sWeight + (FF_HIGHLIGHT_G - g) * hWeight);
        b = ff_clamp01(b + (FF_SHADOW_B - b) * sWeight + (FF_HIGHLIGHT_B - b) * hWeight);
    }

    // 7. Matte lifted black floor
    if (fade > 0.0001f) {
        float lift = _fminf(0.5f, _fmaxf(0.0f, fade)) * 0.45f;
        float scale = 1.0f - lift;
        r = ff_clamp01(lift + r * scale);
        g = ff_clamp01(lift + g * scale);
        b = ff_clamp01(lift + b * scale);
    }

    return make_float3(r, g, b);
}

__DEVICE__ float3 transform(
    int p_Width,
    int p_Height,
    int p_X,
    int p_Y,
    __TEXTURE__ p_TexR,
    __TEXTURE__ p_TexG,
    __TEXTURE__ p_TexB
) {
    float fw = (float)_fmaxf(1.0f, (float)p_Width);
    float fh = (float)_fmaxf(1.0f, (float)p_Height);
    float u = ((float)p_X + 0.5f) / fw;
    float v = ((float)p_Y + 0.5f) / fh;
    float dx = u - 0.5f;
    float dy = v - 0.5f;

    float3 orig = ff_sample_rgb(p_TexR, p_TexG, p_TexB, p_X, p_Y, p_Width, p_Height);

    // 1. Lateral Chromatic Aberration (radial RGB dispersion)
    float3 col = orig;
    if (p_ChromAb > 0.001f) {
        float shiftPx = p_ChromAb * fw * 0.012f;
        int rx = ff_clampi((int)((float)p_X + dx * shiftPx), 0, p_Width - 1);
        int ry = ff_clampi((int)((float)p_Y + dy * shiftPx), 0, p_Height - 1);
        int bx = ff_clampi((int)((float)p_X - dx * shiftPx), 0, p_Width - 1);
        int by = ff_clampi((int)((float)p_Y - dy * shiftPx), 0, p_Height - 1);
        col = make_float3(
            _tex2D(p_TexR, rx, ry),
            orig.y,
            _tex2D(p_TexB, bx, by)
        );
    }

    // 2. Soft Optical Blur (5-tap cross kernel)
    if (p_Blur > 0.001f) {
        int rad = (int)_fmaxf(1.0f, p_Blur * fw * 0.006f);
        float3 bSum = col * 0.36f;
        bSum = bSum + ff_sample_rgb(p_TexR, p_TexG, p_TexB, p_X + rad, p_Y, p_Width, p_Height) * 0.16f;
        bSum = bSum + ff_sample_rgb(p_TexR, p_TexG, p_TexB, p_X - rad, p_Y, p_Width, p_Height) * 0.16f;
        bSum = bSum + ff_sample_rgb(p_TexR, p_TexG, p_TexB, p_X, p_Y + rad, p_Width, p_Height) * 0.16f;
        bSum = bSum + ff_sample_rgb(p_TexR, p_TexG, p_TexB, p_X, p_Y - rad, p_Width, p_Height) * 0.16f;
        col = bSum;
    }

    // 3. Multi-Tap 35mm Halation & Soft Specular Bloom (8-direction dual-ring gather)
    if (p_Halation > 0.001f || p_Bloom > 0.001f) {
        float halAccum = 0.0f;
        float3 bloomAccum = make_float3(0.0f, 0.0f, 0.0f);
        float baseRad = _fmaxf(2.0f, fw * 0.0075f);

        for (int i = 0; i < 8; i++) {
            float angle = (float)i * 0.78539816f; // pi / 4
            float ca = _cosf(angle);
            float sa = _sinf(angle);

            // Inner ring (tight bloom) & outer ring (halation scatter)
            int ix1 = p_X + (int)(ca * baseRad);
            int iy1 = p_Y + (int)(sa * baseRad);
            int ix2 = p_X + (int)(ca * baseRad * 2.35f);
            int iy2 = p_Y + (int)(sa * baseRad * 2.35f);

            float3 s1 = ff_sample_rgb(p_TexR, p_TexG, p_TexB, ix1, iy1, p_Width, p_Height);
            float3 s2 = ff_sample_rgb(p_TexR, p_TexG, p_TexB, ix2, iy2, p_Width, p_Height);

            float l1 = ff_luma(s1);
            float l2 = ff_luma(s2);

            float bMask1 = ff_smoothstep(0.55f, 1.0f, l1);
            float bMask2 = ff_smoothstep(0.55f, 1.0f, l2);
            bloomAccum = bloomAccum + s1 * bMask1 * 0.65f + s2 * bMask2 * 0.35f;

            float hMask1 = ff_smoothstep(0.62f, 1.0f, l1);
            float hMask2 = ff_smoothstep(0.62f, 1.0f, l2);
            halAccum += (s1.x * hMask1 * 0.55f + s2.x * hMask2 * 0.45f);
        }

        bloomAccum = bloomAccum * (0.125f * p_Bloom * 0.75f);
        float halEnergy = halAccum * 0.125f * p_Halation * 0.85f;
        float3 halTint = make_float3(halEnergy * 1.15f, halEnergy * 0.32f, halEnergy * 0.08f);

        col = make_float3(
            ff_clamp01(col.x + bloomAccum.x + halTint.x),
            ff_clamp01(col.y + bloomAccum.y + halTint.y),
            ff_clamp01(col.z + bloomAccum.z + halTint.z)
        );
    }

    // 4. Color Grade & Split Toning
    col = ff_color_grade(
        col,
        p_Exposure,
        p_Contrast,
        p_Saturation,
        p_Temperature,
        p_Tint,
        p_Highlights,
        p_Shadows,
        p_Fade,
        p_SplitStrength
    );

    // 5. CRT Phosphor Scanlines
    if (p_Scanlines > 0.001f) {
        float wave = 0.5f + 0.5f * _sinf((float)p_Y * 1.5707963f);
        float scanMask = 1.0f - p_Scanlines * 0.48f * (1.0f - wave);
        col = col * scanMask;
    }

    // 6. Optical Corner Vignette
    if (p_Vignette > 0.001f) {
        float distSq = dx * dx * 2.25f + dy * dy * 2.25f;
        float vig = _expf(-distSq * p_Vignette * 2.15f);
        col = col * vig;
    }

    // 7. Deterministic Celluloid Film Grain (midtone-weighted)
    if (p_Grain > 0.001f) {
        float n = ff_grain_hash((float)p_X, (float)p_Y) - 0.5f;
        float l = ff_luma(col);
        float midWeight = 1.0f - _fabs(l - 0.5f) * 1.35f;
        float gOffset = n * p_Grain * 0.16f * _fmaxf(0.25f, midWeight);
        col = make_float3(
            ff_clamp01(col.x + gOffset),
            ff_clamp01(col.y + gOffset),
            ff_clamp01(col.z + gOffset)
        );
    }

    // 8. Master Intensity blend (supports 0..1 mix and 1..2 overdrive)
    float3 out = make_float3(
        ff_clamp01(orig.x + (col.x - orig.x) * p_Intensity),
        ff_clamp01(orig.y + (col.y - orig.y) * p_Intensity),
        ff_clamp01(orig.z + (col.z - orig.z) * p_Intensity)
    );

    return out;
}
`;

  const notes: string[] = [
    'Uses strictly Resolve-safe DCTL intrinsics (_tex2D, _powf, _expf, _sinf, _cosf, _fmaxf, _fminf, _fabs, make_float3) compatible with CUDA, Metal, and OpenCL.',
    'Exposes 17 real-time Color Page sliders initialized directly from your active RushKit EffectStack.',
    'DCTL shaders are single-frame spatial/color transforms; for animated Camera Shake, Zoom Punch, or Whip Pan, combine with the exported Resolve Fusion (.setting) macro.',
  ];

  return {
    target: 'resolveDctl',
    label: meta.label,
    software: meta.software,
    filename: `${slug}.dctl`,
    extension: meta.extension,
    language: meta.language,
    content: code,
    installSteps: [
      'Windows: Copy this .dctl file to C:\\ProgramData\\Blackmagic Design\\DaVinci Resolve\\Support\\LUT\\RushKit\\ (create the RushKit subfolder if needed).',
      'macOS: Copy this .dctl file to /Library/Application Support/Blackmagic Design/DaVinci Resolve/LUT/RushKit/.',
      'Restart DaVinci Resolve (or click Project Settings -> Color Management -> Update Lists).',
      'In the Color Page, drag the "DCTL" OpenFX effect onto a serial node and choose this preset from the DCTL List dropdown.',
    ],
    notes,
  };
}
