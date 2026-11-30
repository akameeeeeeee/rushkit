import JSZip from 'jszip';
import { EXPORT_TARGET_ORDER } from '../lib/presets';
import type { CompiledOutput, EffectStack, ExportTarget } from '../types/forge';
import { compileAfterEffectsJsx } from './afterEffectsCompiler';
import { sanitizeFilename } from './colorMath';
import { compileResolveDctl } from './dctlCompiler';
import { compileResolveFusion } from './fusionCompiler';
import { compileLutCube } from './lutCompiler';
import { compilePremierePrfpset } from './premiereCompiler';

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Trigger a browser download for a single compiled NLE preset / shader / LUT file.
 */
export function downloadCompiledOutput(output: CompiledOutput): void {
  const mime =
    output.language === 'xml'
      ? 'application/xml;charset=utf-8'
      : output.language === 'javascript'
        ? 'application/javascript;charset=utf-8'
        : 'text/plain;charset=utf-8';
  const blob = new Blob([output.content], { type: mime });
  triggerBlobDownload(blob, output.filename);
}

function buildInstallGuideText(
  stack: EffectStack,
  outputs: Record<ExportTarget, CompiledOutput>
): string {
  const slug = sanitizeFilename(stack.name);
  const lines: string[] = [
    '================================================================================',
    '  RUSHKIT — MULTI-NLE PRESET & SHADER PACK',
    '================================================================================',
    `Preset Name : ${stack.name}`,
    `Package ID  : ${slug}`,
    `Generated   : ${new Date().toISOString()}`,
    '',
    'INCLUDED FILES',
    '--------------------------------------------------------------------------------',
    `  1. ${outputs.premiere.filename}  — Adobe Premiere Pro Effect Preset (XML)`,
    `  2. ${outputs.afterEffects.filename}      — Adobe After Effects Script (ExtendScript)`,
    `  3. ${outputs.resolveDctl.filename}     — DaVinci Resolve Color Page GPU Shader (DCTL)`,
    `  4. ${outputs.resolveFusion.filename}  — DaVinci Resolve Fusion Node Macro (Lua)`,
    `  5. ${outputs.lutCube.filename}     — Universal 33x33x33 3D LUT (Adobe/Iridas)`,
    '  6. preset-recipe.json    — Full RushKit JSON preset recipe (re-importable)',
    '  7. INSTALL_GUIDE.txt     — This guide',
    '',
    'QUICK DIRECTORY REFERENCE (WINDOWS & MACOS)',
    '--------------------------------------------------------------------------------',
    '  DaVinci Resolve DCTL:',
    '    Windows : C:\\ProgramData\\Blackmagic Design\\DaVinci Resolve\\Support\\LUT\\RushKit\\',
    '    macOS   : /Library/Application Support/Blackmagic Design/DaVinci Resolve/LUT/RushKit/',
    '',
    '  DaVinci Resolve Fusion Templates (Edit Page Effects):',
    '    Windows : %APPDATA%\\Blackmagic Design\\DaVinci Resolve\\Support\\Fusion\\Templates\\Edit\\Effects\\RushKit\\',
    '    macOS   : ~/Library/Application Support/Blackmagic Design/DaVinci Resolve/Fusion/Templates/Edit/Effects/RushKit/',
    '',
    '  3D LUT (.cube):',
    '    Premiere Pro : Lumetri Color -> Creative -> Look -> Browse...',
    '    Resolve      : Project Settings -> Color Management -> Open LUT Folder -> Update Lists',
    '    Final Cut    : Effects -> Color -> Custom LUT',
    '    CapCut / OBS : Import .cube directly in LUT filter',
    '',
  ];

  for (const target of EXPORT_TARGET_ORDER) {
    const out = outputs[target];
    lines.push('================================================================================');
    lines.push(`${out.software.toUpperCase()} — ${out.label} (${out.filename})`);
    lines.push('================================================================================');
    lines.push('Install Steps:');
    out.installSteps.forEach((step, idx) => {
      lines.push(`  ${idx + 1}. ${step}`);
    });
    if (out.notes.length > 0) {
      lines.push('');
      lines.push('Notes:');
      out.notes.forEach((note) => {
        lines.push(`  - ${note}`);
      });
    }
    lines.push('');
  }

  return lines.join('\r\n');
}

/**
 * Compile all 5 native NLE formats (including full 33³ 3D LUT), bundle them with
 * INSTALL_GUIDE.txt and preset-recipe.json into a single ZIP archive, and download it.
 */
export async function downloadCompleteZipPack(
  stack: EffectStack
): Promise<{ filename: string; fileCount: number }> {
  const slug = sanitizeFilename(stack.name);
  const outputs: Record<ExportTarget, CompiledOutput> = {
    premiere: compilePremierePrfpset(stack),
    afterEffects: compileAfterEffectsJsx(stack),
    resolveDctl: compileResolveDctl(stack),
    resolveFusion: compileResolveFusion(stack),
    lutCube: compileLutCube(stack, 33),
  };

  const zip = new JSZip();
  const rootFolder = zip.folder(`${slug}-rushkit-pack`) ?? zip;

  let fileCount = 0;
  for (const target of EXPORT_TARGET_ORDER) {
    const out = outputs[target];
    rootFolder.file(out.filename, out.content);
    fileCount++;
  }

  const guideText = buildInstallGuideText(stack, outputs);
  rootFolder.file('INSTALL_GUIDE.txt', guideText);
  fileCount++;

  const recipePayload = {
    generator: 'RushKit',
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    stack,
  };
  rootFolder.file('preset-recipe.json', JSON.stringify(recipePayload, null, 2));
  fileCount++;

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const filename = `${slug}-rushkit-pack.zip`;
  triggerBlobDownload(blob, filename);

  return { filename, fileCount };
}
