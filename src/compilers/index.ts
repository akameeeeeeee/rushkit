import type { CompiledOutput, EffectStack, ExportTarget } from '../types/forge';
import { compileAfterEffectsJsx } from './afterEffectsCompiler';
import { compileResolveDctl } from './dctlCompiler';
import { compileResolveFusion } from './fusionCompiler';
import { compileLutCube } from './lutCompiler';
import { compilePremierePrfpset } from './premiereCompiler';

export interface CompileTargetOptions {
  /**
   * When true, accelerates 3D LUT generation to a fast 17³ grid for 60 FPS live
   * code inspection while dragging sliders. Full exports always default to 33³.
   */
  previewMode?: boolean;
}

/**
 * Compile an EffectStack to a single target NLE format.
 */
export function compileTarget(
  target: ExportTarget,
  stack: EffectStack,
  options?: CompileTargetOptions
): CompiledOutput {
  switch (target) {
    case 'premiere':
      return compilePremierePrfpset(stack);
    case 'afterEffects':
      return compileAfterEffectsJsx(stack);
    case 'resolveDctl':
      return compileResolveDctl(stack);
    case 'resolveFusion':
      return compileResolveFusion(stack);
    case 'lutCube':
      return compileLutCube(stack, options?.previewMode ? 17 : 33);
  }
}

/**
 * Compile an EffectStack to all 5 native NLE formats at full export quality.
 */
export function compileAllTargets(stack: EffectStack): Record<ExportTarget, CompiledOutput> {
  return {
    premiere: compilePremierePrfpset(stack),
    afterEffects: compileAfterEffectsJsx(stack),
    resolveDctl: compileResolveDctl(stack),
    resolveFusion: compileResolveFusion(stack),
    lutCube: compileLutCube(stack, 33),
  };
}

export * from './afterEffectsCompiler';
export * from './colorMath';
export * from './dctlCompiler';
export * from './fusionCompiler';
export * from './lutCompiler';
export * from './packExporter';
export * from './premiereCompiler';
