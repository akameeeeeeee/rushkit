import { L } from '../lib/i18n';
import type { EffectStack, FootageSourceId } from '../types/forge';
import { cloneEffectStack } from '../lib/presets';
import { ProceduralFootage, type ProceduralSceneId } from './ProceduralFootage';
import type { HistogramData } from './HistogramScope';
import { CAMERA_PROFILE_GLSL, cameraProfileById, gamutToRec709 } from './cameraProfiles';

export interface CustomMediaInfo {
  kind: 'video' | 'image';
  name: string;
  width: number;
  height: number;
}

export interface EngineRuntimeState {
  fps: number;
  timeSec: number;
  isPlaying: boolean;
}

type GLContext = WebGL2RenderingContext | WebGLRenderingContext;

const HISTOGRAM_SAMPLE_W = 96;
const HISTOGRAM_SAMPLE_H = 54;

const VERTEX_SHADER_SRC = `
attribute vec2 aPosition;
varying vec2 vUv;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SRC = `
precision highp float;

varying vec2 vUv;

uniform sampler2D uTexture;
uniform vec2 uResolution;
uniform float uTime;
uniform float uSourceAspect;
uniform float uCanvasAspect;

// Split compare & Cinema LOG profile
uniform float uSplitEnabled;
uniform float uSplitPos;
uniform float uLogMode;
${CAMERA_PROFILE_GLSL}

// Color & Tone
uniform float uColorEnabled;
uniform float uExposure;
uniform float uContrast;
uniform float uSaturation;
uniform float uTemperature;
uniform float uTint;
uniform float uHighlights;
uniform float uShadows;
uniform float uFade;
uniform vec3 uShadowTint;
uniform vec3 uHighlightTint;
uniform float uSplitToneStrength;

// Optics
uniform float uOpticsEnabled;
uniform float uHalation;
uniform float uBloom;
uniform float uChromaticAberration;
uniform float uGrain;
uniform float uVignette;
uniform float uBlur;

// Motion & Retro
uniform float uMotionEnabled;
uniform float uShakeAmount;
uniform float uShakeFrequency;
uniform float uZoomPunch;
uniform float uWhipPan;
uniform float uGlitch;
uniform float uCrtScanlines;

float ff_hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

float ff_hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float ff_luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

// Fits source aspect cleanly inside canvas (letterbox/pillarbox only if aspects differ)
vec2 ff_fitAspectUv(vec2 uv) {
  vec2 centered = uv - 0.5;
  if (uCanvasAspect > uSourceAspect * 1.002) {
    centered.x *= uCanvasAspect / max(uSourceAspect, 0.001);
  } else if (uSourceAspect > uCanvasAspect * 1.002) {
    centered.y *= uSourceAspect / max(uCanvasAspect, 0.001);
  }
  return centered + 0.5;
}

bool ff_inBounds(vec2 uv) {
  return uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0;
}

vec3 ff_sampleTexture(vec2 uv, bool clampEdges) {
  if (clampEdges) {
    return texture2D(uTexture, clamp(uv, vec2(0.001), vec2(0.999))).rgb;
  }
  if (!ff_inBounds(uv)) {
    return vec3(0.0);
  }
  return texture2D(uTexture, uv).rgb;
}

// Gentle CRT barrel distortion
vec2 ff_applyCrtCurve(vec2 uv, float amount) {
  vec2 d = uv * 2.0 - 1.0;
  float r2 = dot(d, d);
  d *= 1.0 + amount * 0.11 * r2;
  return d * 0.5 + 0.5;
}

// Compute whip pan displacement and instantaneous blur velocity
vec2 ff_whipState(float t, float strength) {
  if (strength <= 0.001) {
    return vec2(0.0);
  }
  float cycle = fract(t * 0.65);
  // Sharp whip burst occupying the first 28% of the cycle
  float attack = smoothstep(0.0, 0.07, cycle);
  float decay = 1.0 - smoothstep(0.07, 0.30, cycle);
  float pulse = attack * decay;
  float dir = mod(floor(t * 0.65), 2.0) < 0.5 ? 1.0 : -1.0;
  float shiftX = dir * pulse * strength * 0.14;
  float velocity = pulse * strength;
  return vec2(shiftX, velocity);
}

// 9-tap lightweight Gaussian optical blur + optional 7-tap directional whip blur
vec3 ff_sampleBlurred(vec2 uv, float blurAmt, float whipVel, bool clampEdges) {
  vec2 texel = 1.0 / max(uResolution, vec2(1.0));
  vec3 acc = vec3(0.0);

  if (whipVel > 0.005) {
    // 7-tap directional motion blur along X
    float spread = whipVel * 0.042;
    acc += ff_sampleTexture(uv + vec2(-3.0 * spread / 3.0, 0.0), clampEdges) * 0.08;
    acc += ff_sampleTexture(uv + vec2(-2.0 * spread / 3.0, 0.0), clampEdges) * 0.13;
    acc += ff_sampleTexture(uv + vec2(-1.0 * spread / 3.0, 0.0), clampEdges) * 0.19;
    acc += ff_sampleTexture(uv, clampEdges) * 0.20;
    acc += ff_sampleTexture(uv + vec2( 1.0 * spread / 3.0, 0.0), clampEdges) * 0.19;
    acc += ff_sampleTexture(uv + vec2( 2.0 * spread / 3.0, 0.0), clampEdges) * 0.13;
    acc += ff_sampleTexture(uv + vec2( 3.0 * spread / 3.0, 0.0), clampEdges) * 0.08;
    return acc;
  }

  if (blurAmt <= 0.001) {
    return ff_sampleTexture(uv, clampEdges);
  }

  // 9-tap Gaussian kernel (center + 4 axial + 4 diagonal)
  vec2 r = texel * (1.2 + blurAmt * 9.5);
  acc += ff_sampleTexture(uv, clampEdges) * 0.25;
  acc += ff_sampleTexture(uv + vec2( r.x,  0.0), clampEdges) * 0.125;
  acc += ff_sampleTexture(uv + vec2(-r.x,  0.0), clampEdges) * 0.125;
  acc += ff_sampleTexture(uv + vec2( 0.0,  r.y), clampEdges) * 0.125;
  acc += ff_sampleTexture(uv + vec2( 0.0, -r.y), clampEdges) * 0.125;
  acc += ff_sampleTexture(uv + vec2( r.x,  r.y), clampEdges) * 0.0625;
  acc += ff_sampleTexture(uv + vec2(-r.x,  r.y), clampEdges) * 0.0625;
  acc += ff_sampleTexture(uv + vec2( r.x, -r.y), clampEdges) * 0.0625;
  acc += ff_sampleTexture(uv + vec2(-r.x, -r.y), clampEdges) * 0.0625;
  return acc;
}

// Optics stage: Chromatic Aberration + Blur + 35mm Halation + Soft Bloom
vec3 ff_applyOptics(vec2 uv, float whipVel, float glitchRgbShift, bool clampEdges) {
  float blurAmt = uOpticsEnabled > 0.5 ? uBlur : 0.0;
  float caAmt = uOpticsEnabled > 0.5 ? uChromaticAberration : 0.0;

  vec2 toCenter = uv - 0.5;
  float dist = length(toCenter);
  vec2 caOffset = toCenter * (caAmt * 0.022 * (0.35 + dist)) + vec2(caAmt * 0.0045 + glitchRgbShift, 0.0);

  vec3 color;
  if (length(caOffset) > 0.0002) {
    float r = ff_sampleBlurred(uv + caOffset, blurAmt, whipVel, clampEdges).r;
    float g = ff_sampleBlurred(uv, blurAmt, whipVel, clampEdges).g;
    float b = ff_sampleBlurred(uv - caOffset, blurAmt, whipVel, clampEdges).b;
    color = vec3(r, g, b);
  } else {
    color = ff_sampleBlurred(uv, blurAmt, whipVel, clampEdges);
  }

  if (uOpticsEnabled < 0.5) {
    return color;
  }

  vec2 texel = 1.0 / max(uResolution, vec2(1.0));

  // True 35mm red-orange film halation (multi-ring neighborhood highlight scatter)
  if (uHalation > 0.001) {
    float halAccum = 0.0;
    vec2 r1 = texel * 5.5;
    vec2 r2 = texel * 13.5;

    // Inner 8-tap ring
    for (int i = 0; i < 8; i++) {
      float angle = float(i) * 0.78539816;
      vec2 dir = vec2(cos(angle), sin(angle));
      vec3 s1 = ff_sampleTexture(uv + dir * r1, clampEdges);
      float hi1 = smoothstep(0.58, 0.96, max(ff_luma(s1), s1.r));
      halAccum += hi1 * (0.65 + 0.35 * s1.r) * 0.085;

      vec3 s2 = ff_sampleTexture(uv + dir * r2, clampEdges);
      float hi2 = smoothstep(0.64, 0.98, max(ff_luma(s2), s2.r));
      halAccum += hi2 * (0.65 + 0.35 * s2.r) * 0.055;
    }

    vec3 halColor = vec3(1.0, 0.24, 0.06);
    color += halColor * halAccum * uHalation * 1.15;
  }

  // Soft highlight bloom glow lift
  if (uBloom > 0.001) {
    vec3 bloomAccum = vec3(0.0);
    vec2 b1 = texel * 8.0;
    vec2 b2 = texel * 19.0;

    for (int i = 0; i < 8; i++) {
      float angle = float(i) * 0.78539816 + 0.392699;
      vec2 dir = vec2(cos(angle), sin(angle));
      vec3 s1 = ff_sampleTexture(uv + dir * b1, clampEdges);
      float m1 = smoothstep(0.52, 0.98, ff_luma(s1));
      bloomAccum += s1 * m1 * 0.085;

      vec3 s2 = ff_sampleTexture(uv + dir * b2, clampEdges);
      float m2 = smoothstep(0.58, 0.99, ff_luma(s2));
      bloomAccum += s2 * m2 * 0.055;
    }

    color += bloomAccum * uBloom * 0.95;
  }

  return color;
}

// Authentic ARRI LogC3 (EI 800) flat cinema-camera profile simulation:
// Lifts shadows to ~0.12 floor, rolls highlights softly to ~0.84, flattens midtone gamma,
// and reduces chromaticity to ~0.48 like ungraded ARRI Alexa / Sony FX3 LOG footage.
vec3 ff_toArriLogC3(vec3 rec709) {
  vec3 c = clamp(rec709, 0.0, 1.0);
  vec3 safeC = max(c, vec3(0.0001));
  vec3 lin = pow(safeC, vec3(2.2));

  // ARRI LogC3 EI 800 logarithmic curve: y = c * log10(a * x + b) + d
  const float INV_LN10 = 0.4342944819;
  vec3 logRaw = 0.247190 * log(5.555556 * (lin * 0.85) + 0.052272) * INV_LN10 + 0.385537;
  const float LOG_MIN = 0.06871;
  const float LOG_MAX = 0.55336;
  vec3 normLog = clamp((logRaw - LOG_MIN) / (LOG_MAX - LOG_MIN), 0.0, 1.0);

  // Blend logarithmic shadow lift with soft flattened midtone gamma
  vec3 flatCurve = mix(pow(safeC, vec3(0.86)), normLog, 0.68);

  // Compress dynamic range into authentic flat LOG floor [0.12 .. 0.84]
  vec3 logRgb = 0.12 + flatCurve * 0.72;

  // Desaturate to ~0.48 like un-LUT'd Wide Gamut cinema LOG
  float logLuma = ff_luma(logRgb);
  logRgb = mix(vec3(logLuma), logRgb, 0.48);

  // Subtle neutral-cool cinema sensor balance
  logRgb *= vec3(0.988, 1.0, 1.012);
  return clamp(logRgb, 0.0, 1.0);
}

// Color & Tone Grading Stage
vec3 ff_applyColorGrade(vec3 rgb) {
  if (uColorEnabled < 0.5) {
    return rgb;
  }

  // 1. Exposure in EV stops
  rgb *= pow(2.0, uExposure);

  // 2. White balance (Temperature R/B + Tint G/M)
  vec3 wb = vec3(
    1.0 + uTemperature * 0.20 + uTint * 0.08,
    1.0 - uTint * 0.16,
    1.0 - uTemperature * 0.20 + uTint * 0.08
  );
  rgb *= max(wb, vec3(0.25));

  // 3. Luminance-masked Shadows & Highlights
  float luma = clamp(ff_luma(rgb), 0.0, 1.0);
  float shadowMask = pow(1.0 - luma, 2.1);
  float highMask = pow(luma, 2.0);
  rgb += vec3(shadowMask * uShadows * 0.32);
  rgb += vec3(highMask * uHighlights * 0.32);
  rgb = max(rgb, vec3(0.0));

  // 4. S-curve Contrast around 0.5 mid-grey pivot
  vec3 clamped = clamp(rgb, 0.0, 1.0);
  vec3 sCurve = clamped * clamped * (3.0 - 2.0 * clamped);
  if (uContrast >= 0.0) {
    vec3 linearC = (rgb - 0.5) * (1.0 + uContrast * 0.65) + 0.5;
    rgb = mix(linearC, mix(rgb, sCurve, 0.85), clamp(uContrast, 0.0, 1.0) * 0.55);
  } else {
    rgb = (rgb - 0.5) * (1.0 + uContrast * 0.65) + 0.5;
  }
  rgb = max(rgb, vec3(0.0));

  // 5. Saturation
  float satLuma = ff_luma(rgb);
  rgb = mix(vec3(satLuma), rgb, max(0.0, 1.0 + uSaturation));
  rgb = max(rgb, vec3(0.0));

  // 6. Shadow / Highlight Split Toning
  if (uSplitToneStrength > 0.001) {
    float toneLuma = clamp(ff_luma(rgb), 0.0, 1.0);
    float sWeight = 1.0 - smoothstep(0.12, 0.62, toneLuma);
    float hWeight = smoothstep(0.38, 0.88, toneLuma);

    vec3 shadowTinted = mix(rgb, rgb * (0.65 + uShadowTint * 1.15) + uShadowTint * 0.18, sWeight);
    vec3 highTinted = mix(shadowTinted, shadowTinted * (0.72 + uHighlightTint * 0.56) + uHighlightTint * 0.14 * toneLuma, hWeight);
    rgb = mix(rgb, highTinted, uSplitToneStrength * 0.85);
  }

  // 7. Matte Black Fade
  if (uFade > 0.001) {
    float fadeLuma = clamp(ff_luma(rgb), 0.0, 1.0);
    float liftMask = clamp(uFade * (1.15 - fadeLuma * 0.65), 0.0, 0.65);
    rgb = mix(rgb, vec3(uFade), liftMask);
  }

  return clamp(rgb, 0.0, 1.0);
}

// Finishing stage: CRT Scanlines + Film Grain + Optical Vignette
vec3 ff_applyFinishing(vec3 rgb, vec2 screenUv, vec2 curvedUv) {
  // 1. CRT Phosphor Scanlines & aperture grille micro-triads
  if (uMotionEnabled > 0.5 && uCrtScanlines > 0.001) {
    float scanWave = 0.5 + 0.5 * sin(curvedUv.y * uResolution.y * 1.45 + uTime * 3.0);
    float scanMul = mix(1.0, 0.58 + 0.42 * scanWave, uCrtScanlines * 0.85);

    // Subtle RGB phosphor triad mask along X
    float triadPhase = mod(floor(screenUv.x * uResolution.x), 3.0);
    vec3 triad = vec3(
      triadPhase < 0.5 ? 1.08 : 0.94,
      (triadPhase >= 0.5 && triadPhase < 1.5) ? 1.08 : 0.94,
      triadPhase >= 1.5 ? 1.08 : 0.94
    );
    rgb *= scanMul * mix(vec3(1.0), triad, uCrtScanlines * 0.55);

    // Gentle CRT tube corner bezel falloff
    vec2 edge = abs(curvedUv * 2.0 - 1.0);
    float bezel = (1.0 - smoothstep(0.92, 1.02, edge.x)) * (1.0 - smoothstep(0.92, 1.02, edge.y));
    rgb *= mix(1.0, bezel, uCrtScanlines * 0.9);
  }

  // 2. Organic animated celluloid film grain weighted toward midtones
  if (uOpticsEnabled > 0.5 && uGrain > 0.001) {
    float grainFrame = floor(uTime * 24.0);
    vec2 grainCoord = floor(screenUv * uResolution * 0.85) + vec2(grainFrame * 17.3, grainFrame * 31.7);
    float n1 = ff_hash12(grainCoord);
    float n2 = ff_hash12(grainCoord + vec2(12.7, 5.3));
    float filmNoise = (n1 + n2) - 1.0; // Triangular distribution [-1, 1]

    float luma = clamp(ff_luma(rgb), 0.0, 1.0);
    float midWeight = 0.35 + 0.65 * (1.0 - abs(luma * 2.0 - 1.0));
    rgb += vec3(filmNoise) * (uGrain * 0.145 * midWeight);
  }

  // 3. Smooth optical elliptical corner vignette
  if (uOpticsEnabled > 0.5 && uVignette > 0.001) {
    vec2 v = (screenUv - 0.5) * vec2(1.18, 1.0);
    float dist = length(v);
    float vig = 1.0 - uVignette * 0.88 * smoothstep(0.28, 0.98, dist);
    rgb *= clamp(vig, 0.08, 1.0);
  }

  return clamp(rgb, 0.0, 1.0);
}

void main() {
  vec2 rawUv = ff_fitAspectUv(vUv);

  // Before / After split compare: left side shows Avant (ARRI LogC3 when uLogMode > 0.5, else raw)
  bool isBeforeSide = (uSplitEnabled > 0.5) && (vUv.x < uSplitPos);
  vec3 finalColor;

  if (isBeforeSide) {
    vec3 rawSample = ff_sampleTexture(rawUv, false);
    if (uLogMode > 0.5 && ff_inBounds(rawUv)) {
      finalColor = ff_toArriLogC3(rawSample);
    } else {
      finalColor = rawSample;
    }
  } else {
    vec2 fxUv = vUv;
    float whipVel = 0.0;
    float glitchRgbShift = 0.0;
    bool hasMotionTransform = false;

    if (uMotionEnabled > 0.5) {
      // Gentle CRT barrel curvature before sampling
      if (uCrtScanlines > 0.001) {
        fxUv = ff_applyCrtCurve(fxUv, uCrtScanlines);
      }

      // Handheld organic multi-sine XY + micro-rotation shake (with overscan to avoid edge gaps)
      if (uShakeAmount > 0.001) {
        hasMotionTransform = true;
        float f = uShakeFrequency;
        float sx =
          sin(uTime * f * 2.13) * 0.55 +
          sin(uTime * f * 3.71 + 1.4) * 0.30 +
          cos(uTime * f * 6.19 + 0.7) * 0.15;
        float sy =
          cos(uTime * f * 1.87 + 0.8) * 0.55 +
          sin(uTime * f * 4.23 + 2.1) * 0.30 +
          sin(uTime * f * 5.61 + 3.2) * 0.15;
        float rot = sin(uTime * f * 1.43 + 0.5) * uShakeAmount * 0.026;

        float overscan = 1.0 / (1.0 + uShakeAmount * 0.13);
        vec2 c = (fxUv - 0.5) * overscan;
        float cr = cos(rot);
        float sr = sin(rot);
        c = mat2(cr, -sr, sr, cr) * c;
        fxUv = c + 0.5 + vec2(sx, sy) * (uShakeAmount * 0.028);
      }

      // Rhythmic Zoom Punch with sharp attack & exponential ease-out
      if (uZoomPunch > 0.001) {
        hasMotionTransform = true;
        float beatPhase = fract(uTime * 1.25);
        float punchEnv = smoothstep(0.0, 0.035, beatPhase) * exp(-beatPhase * 6.8);
        float zoomScale = 1.0 - uZoomPunch * 0.28 * punchEnv;
        fxUv = (fxUv - 0.5) * zoomScale + 0.5;
      }

      // Periodic directional Whip Pan + velocity for 7-tap motion smear
      if (uWhipPan > 0.001) {
        hasMotionTransform = true;
        vec2 whip = ff_whipState(uTime, uWhipPan);
        fxUv.x = fract(fxUv.x + whip.x);
        whipVel = whip.y;
      }

      // Digital / VHS horizontal block slice displacement + burst sync tear
      if (uGlitch > 0.001) {
        hasMotionTransform = true;
        float gTime = floor(uTime * 15.0);
        float burst = smoothstep(0.32, 0.86, ff_hash11(gTime * 1.37) + uGlitch * 0.35);

        // Quantized horizontal slice jitter
        float sliceY = floor(fxUv.y * (16.0 + uGlitch * 26.0));
        float sliceRand = ff_hash12(vec2(sliceY, gTime));
        float sliceActive = step(1.0 - uGlitch * 0.58 * burst, sliceRand);
        float sliceShift = (ff_hash12(vec2(sliceY + 11.3, gTime)) - 0.5) * 0.14 * uGlitch * sliceActive;

        // Rolling VHS tracking sync tear bar
        float tearCenter = fract(uTime * 0.42);
        float tearDist = abs(fxUv.y - tearCenter);
        float tearBand = 1.0 - smoothstep(0.0, 0.045, tearDist);
        float tearShift = sin(fxUv.y * 190.0 + uTime * 42.0) * 0.032 * uGlitch * tearBand;

        fxUv.x += sliceShift + tearShift;
        glitchRgbShift = (sliceActive * 0.018 + tearBand * 0.014) * uGlitch * burst;
      }
    }

    vec2 fittedUv = ff_fitAspectUv(fxUv);
    bool clampEdges = hasMotionTransform && (abs(uCanvasAspect - uSourceAspect) < 0.02);

    vec3 graded = ff_applyOptics(fittedUv, whipVel, glitchRgbShift, clampEdges);
    // Camera LOG → Rec.709 technical conversion, before any creative grade
    graded = ff_cameraToRec709(graded);
    if (uColorEnabled > 0.5) {
      graded = ff_applyColorGrade(graded);
    } else if (uLogMode > 0.5 && ff_inBounds(fittedUv)) {
      graded = ff_toArriLogC3(graded);
    }
    finalColor = ff_applyFinishing(graded, vUv, fxUv);
  }

  // Crisp 2px vertical divider line for Split Compare
  if (uSplitEnabled > 0.5) {
    float distPx = abs(vUv.x - uSplitPos) * uResolution.x;
    float coreLine = 1.0 - smoothstep(0.6, 1.4, distPx);
    float shadowHalo = (1.0 - smoothstep(1.0, 5.5, distPx)) * 0.32;
    finalColor = mix(finalColor, vec3(0.0), shadowHalo);
    finalColor = mix(finalColor, vec3(1.0), coreLine);
  }

  gl_FragColor = vec4(finalColor, 1.0);
}
`;

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 6) {
    const num = parseInt(clean, 16);
    if (Number.isFinite(num)) {
      return [
        ((num >> 16) & 255) / 255,
        ((num >> 8) & 255) / 255,
        (num & 255) / 255,
      ];
    }
  }
  return [0.5, 0.5, 0.5];
}

function compileShader(gl: GLContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) {
    throw new Error('WebGLPreviewEngine: Failed to create shader.');
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) ?? 'Unknown compile error';
    gl.deleteShader(shader);
    throw new Error(`WebGLPreviewEngine: Shader compilation failed: ${info}`);
  }
  return shader;
}

interface UniformMap {
  uTexture: WebGLUniformLocation | null;
  uResolution: WebGLUniformLocation | null;
  uTime: WebGLUniformLocation | null;
  uSourceAspect: WebGLUniformLocation | null;
  uCanvasAspect: WebGLUniformLocation | null;
  uSplitEnabled: WebGLUniformLocation | null;
  uSplitPos: WebGLUniformLocation | null;
  uLogMode: WebGLUniformLocation | null;
  uColorEnabled: WebGLUniformLocation | null;
  uExposure: WebGLUniformLocation | null;
  uContrast: WebGLUniformLocation | null;
  uSaturation: WebGLUniformLocation | null;
  uTemperature: WebGLUniformLocation | null;
  uTint: WebGLUniformLocation | null;
  uHighlights: WebGLUniformLocation | null;
  uShadows: WebGLUniformLocation | null;
  uFade: WebGLUniformLocation | null;
  uShadowTint: WebGLUniformLocation | null;
  uHighlightTint: WebGLUniformLocation | null;
  uSplitToneStrength: WebGLUniformLocation | null;
  uOpticsEnabled: WebGLUniformLocation | null;
  uHalation: WebGLUniformLocation | null;
  uBloom: WebGLUniformLocation | null;
  uChromaticAberration: WebGLUniformLocation | null;
  uGrain: WebGLUniformLocation | null;
  uVignette: WebGLUniformLocation | null;
  uBlur: WebGLUniformLocation | null;
  uMotionEnabled: WebGLUniformLocation | null;
  uShakeAmount: WebGLUniformLocation | null;
  uShakeFrequency: WebGLUniformLocation | null;
  uZoomPunch: WebGLUniformLocation | null;
  uWhipPan: WebGLUniformLocation | null;
  uGlitch: WebGLUniformLocation | null;
  uCrtScanlines: WebGLUniformLocation | null;
  uInputCurve: WebGLUniformLocation | null;
  uInputGamut: WebGLUniformLocation | null;
}

export class WebGLPreviewEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: GLContext;
  private readonly program: WebGLProgram;
  private readonly vertexShader: WebGLShader;
  private readonly fragmentShader: WebGLShader;
  private readonly quadBuffer: WebGLBuffer;
  private readonly texture: WebGLTexture;
  private readonly uniforms: UniformMap;

  private readonly procedural: ProceduralFootage;
  private readonly histCanvas: HTMLCanvasElement;
  private readonly histCtx: CanvasRenderingContext2D | null;

  private static readonly DEFAULT_CLIP_URL = '/cinema-log.mp4';

  private stack: EffectStack;
  private source: FootageSourceId = 'neon-drive';
  private lastProceduralSource: ProceduralSceneId = 'neon-drive';

  private defaultVideo: HTMLVideoElement | null = null;
  private defaultClipFailed = false;
  private logMode = true;

  private customKind: 'video' | 'image' | null = null;
  private customVideo: HTMLVideoElement | null = null;
  private customImage: HTMLImageElement | null = null;
  private customObjectUrl: string | null = null;
  private customImageUploaded = false;
  private sourceAspect = 16 / 9;

  private isPlaying = true;
  private splitEnabled = false;
  private splitPos = 0.5;

  private timeSec = 0;
  private lastFrameMs = 0;
  private fps = 60;
  private fpsFrameCount = 0;
  private fpsSampleStartMs = 0;

  private rafId: number | null = null;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, initialStack: EffectStack) {
    this.canvas = canvas;
    this.stack = cloneEffectStack(initialStack);

    // preserveDrawingBuffer ensures histogram readback & PNG snapshot never capture blank frames
    const contextAttrs: WebGLContextAttributes = {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    };

    const gl =
      canvas.getContext('webgl2', contextAttrs) ??
      canvas.getContext('webgl', contextAttrs);
    if (!gl) {
      throw new Error('WebGLPreviewEngine: WebGL2/WebGL1 is not available in this browser.');
    }
    this.gl = gl;

    // Compile full-screen quad program
    this.vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    this.fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);

    const program = gl.createProgram();
    if (!program) {
      throw new Error('WebGLPreviewEngine: Failed to create WebGL program.');
    }
    gl.attachShader(program, this.vertexShader);
    gl.attachShader(program, this.fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const info = gl.getProgramInfoLog(program) ?? 'Unknown link error';
      gl.deleteProgram(program);
      throw new Error(`WebGLPreviewEngine: Program link failed: ${info}`);
    }
    this.program = program;

    // Full-screen triangle-strip quad (-1..1)
    const quadBuffer = gl.createBuffer();
    if (!quadBuffer) {
      throw new Error('WebGLPreviewEngine: Failed to create quad buffer.');
    }
    this.quadBuffer = quadBuffer;
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    // Video/Canvas source texture (NPOT-safe CLAMP_TO_EDGE + LINEAR)
    const texture = gl.createTexture();
    if (!texture) {
      throw new Error('WebGLPreviewEngine: Failed to create source texture.');
    }
    this.texture = texture;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    // Seed with 1x1 black pixel so texture is complete before first frame
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 0, 255])
    );

    this.uniforms = this.lookupUniforms(gl, program);

    // Procedural cinema footage fallback (only used if /cinema-log.mp4 fails to load)
    this.procedural = new ProceduralFootage(1280, 720);
    this.procedural.setSource(this.lastProceduralSource);

    // Initialize built-in Cinema LOG looping MP4 footage
    this.initDefaultClip();

    // Small offscreen 2D canvas for ultra-fast histogram readback
    this.histCanvas = document.createElement('canvas');
    this.histCanvas.width = HISTOGRAM_SAMPLE_W;
    this.histCanvas.height = HISTOGRAM_SAMPLE_H;
    this.histCtx = this.histCanvas.getContext('2d', { willReadFrequently: true });

    // Ensure valid initial backing size
    if (this.canvas.width < 2 || this.canvas.height < 2) {
      this.canvas.width = 1280;
      this.canvas.height = 720;
    }
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);

    // Kick off render loop
    this.lastFrameMs = performance.now();
    this.fpsSampleStartMs = this.lastFrameMs;
    this.renderFrame();
    this.rafId = requestAnimationFrame(this.tick);
  }

  private lookupUniforms(gl: GLContext, program: WebGLProgram): UniformMap {
    const loc = (name: string) => gl.getUniformLocation(program, name);
    return {
      uTexture: loc('uTexture'),
      uResolution: loc('uResolution'),
      uTime: loc('uTime'),
      uSourceAspect: loc('uSourceAspect'),
      uCanvasAspect: loc('uCanvasAspect'),
      uSplitEnabled: loc('uSplitEnabled'),
      uSplitPos: loc('uSplitPos'),
      uLogMode: loc('uLogMode'),
      uColorEnabled: loc('uColorEnabled'),
      uExposure: loc('uExposure'),
      uContrast: loc('uContrast'),
      uSaturation: loc('uSaturation'),
      uTemperature: loc('uTemperature'),
      uTint: loc('uTint'),
      uHighlights: loc('uHighlights'),
      uShadows: loc('uShadows'),
      uFade: loc('uFade'),
      uShadowTint: loc('uShadowTint'),
      uHighlightTint: loc('uHighlightTint'),
      uSplitToneStrength: loc('uSplitToneStrength'),
      uOpticsEnabled: loc('uOpticsEnabled'),
      uHalation: loc('uHalation'),
      uBloom: loc('uBloom'),
      uChromaticAberration: loc('uChromaticAberration'),
      uGrain: loc('uGrain'),
      uVignette: loc('uVignette'),
      uBlur: loc('uBlur'),
      uMotionEnabled: loc('uMotionEnabled'),
      uShakeAmount: loc('uShakeAmount'),
      uShakeFrequency: loc('uShakeFrequency'),
      uZoomPunch: loc('uZoomPunch'),
      uWhipPan: loc('uWhipPan'),
      uGlitch: loc('uGlitch'),
      uCrtScanlines: loc('uCrtScanlines'),
      uInputCurve: loc('uInputCurve'),
      uInputGamut: loc('uInputGamut'),
    };
  }

  public setStack(stack: EffectStack): void {
    this.stack = cloneEffectStack(stack);
    if (!this.disposed && !this.isPlaying) {
      this.renderFrame();
    }
  }

  public setLogMode(enabled: boolean): void {
    this.logMode = Boolean(enabled);
    if (!this.disposed) {
      this.renderFrame();
    }
  }

  public resetToDefaultClip(): void {
    this.releaseCustomMedia();
    this.source = this.lastProceduralSource;
    this.logMode = true;

    if (!this.defaultClipFailed && this.defaultVideo) {
      if (this.defaultVideo.videoWidth > 0 && this.defaultVideo.videoHeight > 0) {
        this.sourceAspect =
          this.defaultVideo.videoWidth / Math.max(1, this.defaultVideo.videoHeight);
      } else {
        this.sourceAspect = 16 / 9;
      }
      if (this.isPlaying) {
        void this.defaultVideo.play().catch(() => {});
      }
    } else {
      this.sourceAspect = 16 / 9;
    }

    if (!this.disposed) {
      this.renderFrame();
    }
  }

  public setFootageSource(source: FootageSourceId): void {
    if (source === 'custom') {
      if (this.customKind) {
        this.source = 'custom';
        this.customImageUploaded = false;
        if (this.defaultVideo && !this.defaultVideo.paused) {
          this.defaultVideo.pause();
        }
        if (this.customVideo && this.isPlaying) {
          void this.customVideo.play().catch(() => {});
        }
      }
    } else {
      this.source = source;
      this.lastProceduralSource = source;
      this.procedural.setSource(source);
      if (this.customVideo && !this.customVideo.paused) {
        this.customVideo.pause();
      }
      if (!this.defaultClipFailed && this.defaultVideo) {
        if (this.defaultVideo.videoWidth > 0 && this.defaultVideo.videoHeight > 0) {
          this.sourceAspect =
            this.defaultVideo.videoWidth / Math.max(1, this.defaultVideo.videoHeight);
        } else {
          this.sourceAspect = 16 / 9;
        }
        if (this.isPlaying) {
          void this.defaultVideo.play().catch(() => {});
        }
      } else {
        this.sourceAspect = 16 / 9;
      }
    }

    if (!this.disposed) {
      this.renderFrame();
    }
  }

  public loadCustomFile(file: File): Promise<CustomMediaInfo> {
    return new Promise<CustomMediaInfo>((resolve, reject) => {
      if (this.disposed) {
        reject(new Error('Engine has been disposed.'));
        return;
      }

      const lowerName = file.name.toLowerCase();
      const isVideo =
        file.type.startsWith('video/') ||
        /\.(mp4|webm|mov|m4v|ogv)$/i.test(lowerName);
      const isImage =
        file.type.startsWith('image/') ||
        /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(lowerName);

      if (!isVideo && !isImage) {
        reject(new Error(L('Format non pris en charge : choisissez une vidéo ou une image.', 'Unsupported format: choose a video or an image.')));
        return;
      }

      const nextUrl = URL.createObjectURL(file);

      if (isVideo) {
        const video = document.createElement('video');
        video.playsInline = true;
        video.loop = true;
        video.muted = true;
        video.preload = 'auto';
        video.crossOrigin = 'anonymous';

        const cleanupListeners = () => {
          video.removeEventListener('loadeddata', onReady);
          video.removeEventListener('error', onError);
        };

        const onReady = () => {
          cleanupListeners();
          if (this.disposed) {
            URL.revokeObjectURL(nextUrl);
            reject(new Error('Engine disposed while loading video.'));
            return;
          }

          this.releaseCustomMedia();
          this.customObjectUrl = nextUrl;
          this.customVideo = video;
          this.customImage = null;
          this.customKind = 'video';
          this.source = 'custom';

          if (this.defaultVideo && !this.defaultVideo.paused) {
            this.defaultVideo.pause();
          }

          const vw = video.videoWidth || 1280;
          const vh = video.videoHeight || 720;
          this.sourceAspect = vw / Math.max(1, vh);

          if (this.isPlaying) {
            void video.play().catch(() => {});
          }
          this.renderFrame();
          resolve({ kind: 'video', name: file.name, width: vw, height: vh });
        };

        const onError = () => {
          cleanupListeners();
          URL.revokeObjectURL(nextUrl);
          reject(
            new Error(
              L(`Ce navigateur ne sait pas lire « ${file.name} » (ProRes, BRAW, R3D, HEVC 10 bits…). Exportez un proxy H.264 depuis votre logiciel de montage.`, `This browser can’t read “${file.name}” (ProRes, BRAW, R3D, 10-bit HEVC…). Export an H.264 proxy from your editing software.`)
            )
          );
        };

        video.addEventListener('loadeddata', onReady);
        video.addEventListener('error', onError);
        video.src = nextUrl;
        video.load();
      } else {
        const img = new Image();
        img.crossOrigin = 'anonymous';

        img.onload = () => {
          if (this.disposed) {
            URL.revokeObjectURL(nextUrl);
            reject(new Error('Engine disposed while loading image.'));
            return;
          }

          this.releaseCustomMedia();
          this.customObjectUrl = nextUrl;
          this.customImage = img;
          this.customVideo = null;
          this.customKind = 'image';
          this.customImageUploaded = false;
          this.source = 'custom';

          if (this.defaultVideo && !this.defaultVideo.paused) {
            this.defaultVideo.pause();
          }

          const iw = img.naturalWidth || 1280;
          const ih = img.naturalHeight || 720;
          this.sourceAspect = iw / Math.max(1, ih);

          this.renderFrame();
          resolve({ kind: 'image', name: file.name, width: iw, height: ih });
        };

        img.onerror = () => {
          URL.revokeObjectURL(nextUrl);
          reject(new Error(`Unable to decode image file "${file.name}".`));
        };

        img.src = nextUrl;
      }
    });
  }

  public setPlaying(playing: boolean): void {
    this.isPlaying = playing;
    this.lastFrameMs = performance.now();

    const activeVideo =
      this.source === 'custom'
        ? this.customVideo
        : !this.defaultClipFailed
          ? this.defaultVideo
          : null;

    if (activeVideo) {
      if (playing) {
        void activeVideo.play().catch(() => {});
      } else {
        activeVideo.pause();
      }
    }

    if (!this.disposed) {
      this.renderFrame();
    }
  }

  public setSplitCompare(enabled: boolean, position?: number): void {
    this.splitEnabled = enabled;
    if (typeof position === 'number' && Number.isFinite(position)) {
      this.splitPos = Math.min(1, Math.max(0, position));
    }
    if (!this.disposed && !this.isPlaying) {
      this.renderFrame();
    }
  }

  public setTime(timeSec: number): void {
    const safeTime = Number.isFinite(timeSec) ? Math.max(0, timeSec) : 0;
    this.timeSec = safeTime;

    const activeVideo =
      this.source === 'custom'
        ? this.customVideo
        : !this.defaultClipFailed
          ? this.defaultVideo
          : null;

    if (
      activeVideo &&
      Number.isFinite(activeVideo.duration) &&
      activeVideo.duration > 0
    ) {
      activeVideo.currentTime = safeTime % activeVideo.duration;
    }

    if (!this.disposed) {
      this.renderFrame();
    }
  }

  /** Current position / length of the active video (null for still images or procedural footage). */
  public getPlayback(): { time: number; duration: number } | null {
    const activeVideo =
      this.source === 'custom'
        ? this.customVideo
        : !this.defaultClipFailed
          ? this.defaultVideo
          : null;
    if (!activeVideo || !Number.isFinite(activeVideo.duration) || activeVideo.duration <= 0) {
      return null;
    }
    return { time: activeVideo.currentTime, duration: activeVideo.duration };
  }

  public getState(): EngineRuntimeState {
    return {
      fps: this.fps,
      timeSec: this.timeSec,
      isPlaying: this.isPlaying,
    };
  }

  private scopeCtx: CanvasRenderingContext2D | null = null;

  /** Downscaled RGBA pixels of the current graded frame, for the waveform / vectorscope. */
  public samplePixels(width = 256, height = 144): ImageData | null {
    if (this.disposed || this.canvas.width < 1 || this.canvas.height < 1) return null;
    if (!this.scopeCtx) {
      const c = document.createElement('canvas');
      this.scopeCtx = c.getContext('2d', { willReadFrequently: true });
    }
    const ctx = this.scopeCtx;
    if (!ctx) return null;
    if (ctx.canvas.width !== width || ctx.canvas.height !== height) {
      ctx.canvas.width = width;
      ctx.canvas.height = height;
    }
    try {
      ctx.drawImage(this.canvas, 0, 0, width, height);
      return ctx.getImageData(0, 0, width, height);
    } catch {
      return null;
    }
  }

  public sampleHistogram(bins = 64): HistogramData {
    const binCount = Math.max(16, Math.min(256, Math.round(bins)));
    const r = new Uint32Array(binCount);
    const g = new Uint32Array(binCount);
    const b = new Uint32Array(binCount);
    const luma = new Uint32Array(binCount);

    if (
      this.disposed ||
      !this.histCtx ||
      this.canvas.width < 1 ||
      this.canvas.height < 1
    ) {
      return { r, g, b, luma, max: 1 };
    }

    try {
      this.histCtx.drawImage(
        this.canvas,
        0,
        0,
        HISTOGRAM_SAMPLE_W,
        HISTOGRAM_SAMPLE_H
      );
      const pixels = this.histCtx.getImageData(
        0,
        0,
        HISTOGRAM_SAMPLE_W,
        HISTOGRAM_SAMPLE_H
      ).data;

      const scale = (binCount - 1) / 255;
      let max = 1;

      for (let i = 0; i < pixels.length; i += 4) {
        const rv = pixels[i];
        const gv = pixels[i + 1];
        const bv = pixels[i + 2];
        const lv = 0.2126 * rv + 0.7152 * gv + 0.0722 * bv;

        const ri = (rv * scale + 0.5) | 0;
        const gi = (gv * scale + 0.5) | 0;
        const bi = (bv * scale + 0.5) | 0;
        const li = (lv * scale + 0.5) | 0;

        const rc = (r[ri] += 1);
        const gc = (g[gi] += 1);
        const bc = (b[bi] += 1);
        const lc = (luma[li] += 1);

        if (rc > max) max = rc;
        if (gc > max) max = gc;
        if (bc > max) max = bc;
        if (lc > max) max = lc;
      }

      return { r, g, b, luma, max };
    } catch {
      return { r, g, b, luma, max: 1 };
    }
  }

  public captureSnapshot(filename?: string): void {
    if (this.disposed) return;

    this.renderFrame();

    const safeSlug = this.stack.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const outName = filename?.trim() || `rushkit-${safeSlug || 'frame'}.png`;

    const dataUrl = this.canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = outName.endsWith('.png') ? outName : `${outName}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  public resize(width: number, height: number): void {
    if (this.disposed) return;
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));

    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.gl.viewport(0, 0, w, h);
      this.renderFrame();
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this.releaseCustomMedia();
    this.releaseDefaultClip();

    const gl = this.gl;
    gl.deleteTexture(this.texture);
    gl.deleteBuffer(this.quadBuffer);
    gl.deleteProgram(this.program);
    gl.deleteShader(this.vertexShader);
    gl.deleteShader(this.fragmentShader);
  }

  private initDefaultClip(): void {
    const video = document.createElement('video');
    video.loop = true;
    video.muted = true;
    video.playsInline = true;
    video.autoplay = true;
    video.preload = 'auto';
    video.crossOrigin = 'anonymous';
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');

    const onReady = () => {
      if (this.disposed || this.defaultVideo !== video) return;
      this.defaultClipFailed = false;
      if (this.source !== 'custom') {
        const vw = video.videoWidth || 1280;
        const vh = video.videoHeight || 720;
        this.sourceAspect = vw / Math.max(1, vh);
        if (this.isPlaying && video.paused) {
          void video.play().catch(() => {});
        }
        this.renderFrame();
      }
    };

    const onError = () => {
      if (this.disposed || this.defaultVideo !== video) return;
      this.defaultClipFailed = true;
      if (this.source !== 'custom') {
        this.sourceAspect = 16 / 9;
        this.renderFrame();
      }
    };

    video.addEventListener('loadeddata', onReady);
    video.addEventListener('canplay', onReady);
    video.addEventListener('error', onError);

    this.defaultVideo = video;
    video.src = WebGLPreviewEngine.DEFAULT_CLIP_URL;
    video.load();
    if (this.isPlaying) {
      void video.play().catch(() => {});
    }
  }

  private releaseDefaultClip(): void {
    if (this.defaultVideo) {
      this.defaultVideo.pause();
      this.defaultVideo.removeAttribute('src');
      this.defaultVideo.load();
      this.defaultVideo = null;
    }
  }

  private releaseCustomMedia(): void {
    if (this.customVideo) {
      this.customVideo.pause();
      this.customVideo.removeAttribute('src');
      this.customVideo.load();
      this.customVideo = null;
    }
    this.customImage = null;
    this.customKind = null;
    this.customImageUploaded = false;

    if (this.customObjectUrl) {
      URL.revokeObjectURL(this.customObjectUrl);
      this.customObjectUrl = null;
    }
  }

  private readonly tick = (nowMs: number): void => {
    if (this.disposed) return;

    const dtSec = Math.min(0.1, Math.max(0, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    if (this.isPlaying) {
      this.timeSec += dtSec;
      this.renderFrame();

      this.fpsFrameCount += 1;
      const elapsed = nowMs - this.fpsSampleStartMs;
      if (elapsed >= 400) {
        this.fps = Math.round((this.fpsFrameCount * 1000) / elapsed);
        this.fpsFrameCount = 0;
        this.fpsSampleStartMs = nowMs;
      }
    } else if (
      (this.source === 'custom' &&
        this.customVideo &&
        this.customVideo.readyState >= 2) ||
      (this.source !== 'custom' &&
        !this.defaultClipFailed &&
        this.defaultVideo &&
        this.defaultVideo.readyState >= 2)
    ) {
      // Keep scrubbed video frames synced when paused
      this.renderFrame();
    }

    this.rafId = requestAnimationFrame(this.tick);
  };

  private uploadSourceTexture(): void {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);

    if (this.source === 'custom' && this.customKind === 'video' && this.customVideo) {
      if (this.customVideo.readyState >= 2) {
        this.sourceAspect =
          (this.customVideo.videoWidth || 1280) /
          Math.max(1, this.customVideo.videoHeight || 720);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          this.customVideo
        );
      }
      return;
    }

    if (this.source === 'custom' && this.customKind === 'image' && this.customImage) {
      if (!this.customImageUploaded && this.customImage.complete) {
        this.sourceAspect =
          (this.customImage.naturalWidth || 1280) /
          Math.max(1, this.customImage.naturalHeight || 720);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          this.customImage
        );
        this.customImageUploaded = true;
      }
      return;
    }

    // Default built-in Cinema LOG MP4 footage (/cinema-log.mp4)
    if (!this.defaultClipFailed && this.defaultVideo) {
      if (this.defaultVideo.readyState >= 2) {
        this.sourceAspect =
          (this.defaultVideo.videoWidth || 1280) /
          Math.max(1, this.defaultVideo.videoHeight || 720);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          this.defaultVideo
        );
      }
      return;
    }

    // Procedural cinema footage fallback (only when /cinema-log.mp4 fails to load/decode)
    this.sourceAspect = 16 / 9;
    const frameCanvas = this.procedural.render(this.timeSec);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      frameCanvas
    );
  }

  private renderFrame(): void {
    const gl = this.gl;
    const u = this.uniforms;
    const c = this.stack.color;
    const o = this.stack.optics;
    const m = this.stack.motion;

    this.uploadSourceTexture();

    const w = Math.max(1, this.canvas.width);
    const h = Math.max(1, this.canvas.height);
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.program);

    gl.uniform1i(u.uTexture, 0);
    gl.uniform2f(u.uResolution, w, h);
    gl.uniform1f(u.uTime, this.timeSec);
    gl.uniform1f(u.uSourceAspect, this.sourceAspect);
    gl.uniform1f(u.uCanvasAspect, w / h);

    gl.uniform1f(u.uSplitEnabled, this.splitEnabled ? 1.0 : 0.0);
    gl.uniform1f(u.uSplitPos, this.splitPos);
    gl.uniform1f(u.uLogMode, this.logMode ? 1.0 : 0.0);
    {
      const prof = cameraProfileById(this.stack.inputProfile);
      const m = gamutToRec709(prof.id);
      gl.uniform1f(u.uInputCurve, prof.curve);
      // GLSL matrices are column-major
      gl.uniformMatrix3fv(u.uInputGamut, false, [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);
    }

    // Color uniforms
    gl.uniform1f(u.uColorEnabled, c?.enabled ? 1.0 : 0.0);
    gl.uniform1f(u.uExposure, c?.exposure ?? 0);
    gl.uniform1f(u.uContrast, c?.contrast ?? 0);
    gl.uniform1f(u.uSaturation, c?.saturation ?? 0);
    gl.uniform1f(u.uTemperature, c?.temperature ?? 0);
    gl.uniform1f(u.uTint, c?.tint ?? 0);
    gl.uniform1f(u.uHighlights, c?.highlights ?? 0);
    gl.uniform1f(u.uShadows, c?.shadows ?? 0);
    gl.uniform1f(u.uFade, c?.fade ?? 0);

    const [sr, sg, sb] = hexToRgb01(c?.shadowTintHex ?? '#0e2a47');
    const [hr, hg, hb] = hexToRgb01(c?.highlightTintHex ?? '#ffb86c');
    gl.uniform3f(u.uShadowTint, sr, sg, sb);
    gl.uniform3f(u.uHighlightTint, hr, hg, hb);
    gl.uniform1f(u.uSplitToneStrength, c?.splitToneStrength ?? 0);

    // Optics uniforms (gracefully default to 0 / disabled for pure Color Grading)
    const opticsOn = Boolean(o?.enabled);
    gl.uniform1f(u.uOpticsEnabled, opticsOn ? 1.0 : 0.0);
    gl.uniform1f(u.uHalation, opticsOn ? (o.halation ?? 0) : 0);
    gl.uniform1f(u.uBloom, opticsOn ? (o.bloom ?? 0) : 0);
    gl.uniform1f(u.uChromaticAberration, opticsOn ? (o.chromaticAberration ?? 0) : 0);
    gl.uniform1f(u.uGrain, opticsOn ? (o.grain ?? 0) : 0);
    gl.uniform1f(u.uVignette, opticsOn ? (o.vignette ?? 0) : 0);
    gl.uniform1f(u.uBlur, opticsOn ? (o.blur ?? 0) : 0);

    // Motion uniforms (gracefully default to 0 / disabled for pure Color Grading)
    const motionOn = Boolean(m?.enabled);
    gl.uniform1f(u.uMotionEnabled, motionOn ? 1.0 : 0.0);
    gl.uniform1f(u.uShakeAmount, motionOn ? (m.shakeAmount ?? 0) : 0);
    gl.uniform1f(u.uShakeFrequency, motionOn ? (m.shakeFrequency ?? 3.5) : 3.5);
    gl.uniform1f(u.uZoomPunch, motionOn ? (m.zoomPunch ?? 0) : 0);
    gl.uniform1f(u.uWhipPan, motionOn ? (m.whipPan ?? 0) : 0);
    gl.uniform1f(u.uGlitch, motionOn ? (m.glitch ?? 0) : 0);
    gl.uniform1f(u.uCrtScanlines, motionOn ? (m.crtScanlines ?? 0) : 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
