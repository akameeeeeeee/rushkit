// Lists every English string passed to L('fr', 'en') or Lf(…) so the Spanish and German tables
// (src/lib/locales/*.ts) can be checked for missing entries: node scripts/extract-strings.mjs
import ts from 'typescript';
import fs from 'node:fs';
import path from 'node:path';

const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) { if (f.name !== 'locales') walk(p); }
    else if (/\.tsx?$/.test(f.name)) files.push(p);
  }
})('src');

const strings = new Set();
const dynamic = [];
for (const file of files) {
  const src = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const visit = (n) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && (n.expression.text === 'L' || n.expression.text === 'Lf') && n.arguments.length >= 2) {
      const a = n.arguments[1];
      if (ts.isStringLiteral(a) || ts.isNoSubstitutionTemplateLiteral(a)) strings.add(a.text);
      else dynamic.push(`${file}:${src.getLineAndCharacterOfPosition(n.getStart()).line + 1}: ${a.getText().slice(0, 80)}`);
    }
    ts.forEachChild(n, visit);
  };
  visit(src);
}
const out = process.argv[2];
if (out) fs.writeFileSync(out, JSON.stringify([...strings], null, 1));
console.log(`${strings.size} static strings, ${dynamic.length} dynamic`);
for (const d of dynamic) console.log('  ' + d);
