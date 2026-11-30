#!/usr/bin/env node
// usages.mjs — every place that uses a name, and what uses those places. No dependency.
//   node usages.mjs <name> [--deep N] [--changed <git-ref>] [--root <dir>] [--all]
// Text search on whole words over the project's files (code, SQL, templates, docs), each hit attached to the
// definition it sits in. --deep follows those definitions upward (who uses what uses it), N levels (default 3).
// A definition written again in a later file of the same folder (migrations) is the one that counts: earlier ones
// are counted as "replaced" and not followed. --changed marks what the current change already touches.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, extname, dirname } from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const name = args[0];
if (!name || name.startsWith('--')) { console.error('usage: usages.mjs <name> [--deep N] [--changed <ref>] [--root <dir>] [--all]'); process.exit(2); }
const root = opt('--root', process.cwd());
const depth = args.includes('--deep') ? Number(opt('--deep', '3')) || 3 : 0;
const showAll = args.includes('--all');
const SKIP = new Set(['node_modules', 'dist', '.git', '.angular', 'coverage', 'test-results', 'android', 'ios', 'www', 'build']);
const TEXT = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.jsx', '.html', '.sql', '.md', '.json', '.yml', '.yaml', '.scss', '.css', '.py', '.sh', '.toml', '.txt']);

function files() {
  try {
    const out = execFileSync('git', ['-C', root, 'ls-files', '-co', '--exclude-standard'], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
    return out.split('\n').filter((f) => f && TEXT.has(extname(f)) && !f.split('/').some((p) => SKIP.has(p)));
  } catch { /* not a git folder: walk */ }
  const out = [];
  (function walk(d) {
    for (const e of readdirSync(d)) {
      if (SKIP.has(e)) continue;
      const p = join(d, e); let s; try { s = statSync(p); } catch { continue; }
      if (s.isDirectory()) walk(p); else if (TEXT.has(extname(e)) && s.size < 2_000_000) out.push(relative(root, p));
    }
  })(root);
  return out;
}
const ALL = files();
const TXT = new Map();
const text = (f) => { if (!TXT.has(f)) { try { TXT.set(f, readFileSync(join(root, f), 'utf8').split('\n')); } catch { TXT.set(f, []); } } return TXT.get(f); };
const changed = new Set();
const ref = opt('--changed', '');
if (ref) { try { for (const f of execFileSync('git', ['-C', root, 'diff', '--name-only', ref], { encoding: 'utf8' }).split('\n')) if (f) changed.add(f); } catch { console.error('usages: --changed needs a git folder and a ref that exists'); process.exit(2); } }

// A definition line, by language. Returns the name defined, or ''.
const DEFS = [
  /^\s*create\s+(?:or\s+replace\s+)?(?:function|procedure|view|materialized\s+view|trigger|policy)\s+(?:"?[\w]+"?\.)?"?([\w]+)"?/i,
  /^\s*(?:export\s+)?(?:default\s+)?(?:abstract\s+)?(?:async\s+)?(?:function\*?|class|interface|type|enum)\s+([\w$]+)/,
  /^\s*(?:export\s+)?(?:const|let|var)\s+([\w$]+)\s*[:=]/,
  /^\s{1,4}(?:(?:public|private|protected|static|readonly|async|override|get|set)\s+)*([\w$]+)\s*(?:<[^>]*>)?\([^;]*\)?\s*(?::\s*[^={]+)?\s*\{\s*$/,
  /^\s*(?:async\s+)?def\s+([\w]+)/,
];
const NOTDEF = new Set(['if', 'for', 'while', 'switch', 'catch', 'return', 'constructor', 'function', 'else', 'do', 'try']);
function defAt(line) { for (const re of DEFS) { const m = line.match(re); if (m && !NOTDEF.has(m[1])) return m[1]; } return ''; }
const SQL_END = /^\s*(?:end\s*;?\s*)?\$\w*\$\s*;?\s*$/i;
function enclosing(lines, i, sql) {
  for (let j = i; j >= 0 && j > i - 600; j--) {
    if (sql && j < i && SQL_END.test(lines[j])) return { def: '', defLine: 0 }; // a body ended above: the hit is outside any definition
    const d = defAt(lines[j]); if (d) return { def: d, defLine: j + 1 };
  }
  return { def: '', defLine: 0 };
}
const COMMENT = /^\s*(?:--|\/\/|\/?\*|#|<!--)/;
const kind = (f) => /(^|\/)(tests?|e2e|__tests__|rollback)\/|\.(spec|test|e2e)\.[a-z]+$/.test(f) ? 'test' : /\.(md|txt)$/.test(f) || /(^|\/)(docs|epics)\//.test(f) ? 'doc' : 'code';

// Which SQL-style definitions were written again later in the same folder: only the last one counts.
const LAST = new Map(); // folder|defname -> last file
for (const f of ALL) if (extname(f) === '.sql') text(f).forEach((l) => { const d = /^\s*create\s/i.test(l) ? defAt(l) : ''; if (d) { const k = dirname(f) + '|' + d; if (!LAST.has(k) || LAST.get(k) < f) LAST.set(k, f); } });
const replaced = (f, def) => extname(f) === '.sql' && def && LAST.has(dirname(f) + '|' + def) && LAST.get(dirname(f) + '|' + def) !== f;

function hits(n) {
  const re = new RegExp('(^|[^\\w$])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w$])');
  const out = [];
  for (const f of ALL) { const lines = text(f); for (let i = 0; i < lines.length; i++) if (lines[i].includes(n) && re.test(lines[i])) { const e = enclosing(lines, i, extname(f) === '.sql'); out.push({ f, line: i + 1, ...e, self: e.def === n && e.defLine === i + 1, note: COMMENT.test(lines[i]), kind: kind(f), old: replaced(f, e.def) }); } }
  return out;
}

const seen = new Set([name]);
let level = [name], total = 0;
for (let d = 0; d <= depth && level.length; d++) {
  const next = [];
  for (const n of level) {
    const h = hits(n), live = h.filter((x) => !x.old && !x.self);
    const by = (k) => live.filter((x) => x.kind === k);
    if (d > 0 && (live.length > 80 || n.length < 4)) { console.log(`\n${'#'.repeat(Math.min(d + 1, 3))} level ${d}: ${n} — ${live.length} uses: too common a name to follow as text; look at it by hand if it matters`); continue; }
    const defs = [...new Set(by('code').filter((x) => !x.note).map((x) => x.def).filter((x) => x && x !== n))];
    console.log(`\n${'#'.repeat(Math.min(d + 1, 3))} ${d ? 'level ' + d + ': ' : ''}${n} — ${live.length} live use(s) in ${new Set(live.map((x) => x.f)).size} file(s): ${by('code').length} code, ${by('test').length} test, ${by('doc').length} doc; ${h.filter((x) => x.old).length} in replaced definitions (not followed)`);
    const groups = new Map();
    for (const x of by('code')) { const k = x.f + '|' + (x.note ? (x.def || 'top of file') + ' — in a COMMENT only (not followed: read it, it may be a copy of the logic)' : x.def); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x.line); }
    for (const [k, ls] of groups) { const [f, def] = k.split('|'); console.log(`  ${changed.size ? (changed.has(f) ? '[in change] ' : '[NOT in change] ') : ''}${f}:${ls.slice(0, 6).join(',')}${ls.length > 6 ? ',…' : ''}  in ${def || '(top of file)'}`); }
    if (showAll || d === 0) for (const k of ['test', 'doc']) { const fs = [...new Set(by(k).map((x) => x.f))]; if (fs.length) console.log(`  ${k}: ${fs.slice(0, showAll ? 999 : 8).join(', ')}${!showAll && fs.length > 8 ? `, … (${fs.length - 8} more, --all)` : ''}`); }
    total += live.length;
    for (const dn of defs) if (!seen.has(dn)) { seen.add(dn); next.push(dn); }
  }
  level = next;
}
if (depth && level.length) console.log(`\nnot followed further (depth ${depth}): ${level.join(', ')}`);
if (changed.size) console.log(`\n[in change] = the file is in the diff against ${ref}; [NOT in change] = it uses the name and the change does not touch it.`);
console.log(`\n${total} live use(s) listed. Whole-word text search: a name built at run time, or passed under another name, is not seen.`);
