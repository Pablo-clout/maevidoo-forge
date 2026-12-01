#!/usr/bin/env node
// catalog.mjs — what a folder offers to the rest of the code, one line each, from the doc comments. No dependency.
//   node catalog.mjs <folder> [--missing] [--root <dir>]
// Lists every exported function, class, type and constant (TypeScript, JavaScript), every top-level def and class
// (Python) and every function or view created (SQL), with the first sentence of the doc comment just above it.
// Read it before writing a helper: what you need may exist. --missing lists only what has no doc comment (to add them,
// one folder at a time, from the code and its tests — never guessed).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, extname } from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const root = opt('--root', process.cwd());
const folder = args[0] && !args[0].startsWith('--') ? args[0] : '';
if (!folder) { console.error('usage: catalog.mjs <folder> [--missing] [--root <dir>]'); process.exit(2); }
const onlyMissing = args.includes('--missing');
const SKIP = new Set(['node_modules', 'dist', '.git', '.angular', 'coverage', 'test-results', '__snapshots__', '__pycache__']);
const TEST = /\.(spec|test|e2e|stories)\.[a-z]+$|\.d\.ts$|\.testing\.ts$/;

const DEF = {
  '.ts': /^export\s+(?:default\s+)?(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(function\*?|class|interface|type|enum|const|let)\s+([\w$]+)/,
  '.sql': /^\s*create\s+(?:or\s+replace\s+)?(function|procedure|view|materialized\s+view)\s+(?:"?\w+"?\.)?"?(\w+)"?/i,
  '.py': /^(?:async\s+)?(def|class)\s+([A-Za-z]\w*)/,
};
for (const e of ['.tsx', '.js', '.mjs', '.jsx']) DEF[e] = DEF['.ts'];

/** The first sentence of the comment that ends just above line i, or ''. */
function docAbove(lines, i, ext) {
  let j = i - 1;
  while (j >= 0 && /^\s*@\w+/.test(lines[j]) && ext !== '.sql') j--; // decorators sit between the comment and the definition
  const one = (s) => s.replace(/\s+/g, ' ').trim().replace(/^(.{0,160}?[.!?])\s.*$/, '$1').slice(0, 160);
  if (ext === '.py') { const m = (lines[i + 1] || '').match(/^\s*(?:"""|''')(.*)/); if (m) return one(m[1].replace(/"""|'''/g, '')); }
  if (j < 0) return '';
  if (ext === '.sql') { const out = []; for (; j >= 0 && /^\s*--/.test(lines[j]); j--) out.unshift(lines[j].replace(/^\s*--+\s?/, '')); return one(out.join(' ')); }
  if (ext === '.py') { const out = []; for (; j >= 0 && /^\s*#/.test(lines[j]); j--) out.unshift(lines[j].replace(/^\s*#+\s?/, '')); return one(out.join(' ')); }
  if (/\*\/\s*$/.test(lines[j])) { const out = []; for (; j >= 0; j--) { out.unshift(lines[j]); if (/\/\*/.test(lines[j])) break; } return one(out.join(' ').replace(/\/\*+|\*+\//g, ' ').replace(/(^|\s)\*(\s|$)/g, ' ').replace(/@\w+.*$/, '')); }
  const out = []; for (; j >= 0 && /^\s*\/\//.test(lines[j]); j--) out.unshift(lines[j].replace(/^\s*\/\/+\s?/, '')); return one(out.join(' '));
}

function walk(d, out) {
  let s; try { s = statSync(d); } catch { return out; }
  if (!s.isDirectory()) { out.push(d); return out; }
  for (const e of readdirSync(d).sort()) if (!SKIP.has(e)) walk(join(d, e), out);
  return out;
}
let total = 0, documented = 0, shown = 0;
const start = join(root, folder);
try { statSync(start); } catch { console.error(`catalog: no such folder or file: ${folder}`); process.exit(2); }
for (const p of walk(start, [])) {
  const ext = extname(p), re = DEF[ext];
  if (!re || TEST.test(p)) continue;
  let lines; try { lines = readFileSync(p, 'utf8').split('\n'); } catch { continue; }
  const rows = [];
  lines.forEach((l, i) => { const m = l.match(re); if (!m) return; const doc = docAbove(lines, i, ext); total++; if (doc) documented++; if (!onlyMissing || !doc) rows.push(`  ${m[2]} (${m[1].replace(/\s+/g, ' ').toLowerCase()}:${i + 1}) — ${doc || 'NO DOC COMMENT'}`); });
  if (rows.length) { console.log(relative(root, p)); for (const r of rows) console.log(r); shown += rows.length; }
}
console.log(`\n${total} offered by ${folder}, ${documented} with a doc comment, ${total - documented} without.${onlyMissing ? ` Listed: the ${shown} without.` : ''}`);
