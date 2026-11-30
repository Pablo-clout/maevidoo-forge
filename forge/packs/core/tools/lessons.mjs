#!/usr/bin/env node
/*
 * Forge lessons — what the human keeps correcting (forge/packs/core/rules/lessons.md).
 * Observations go to epics/lessons-inbox.md; accepted lessons live in docs/lessons.md. No dependency.
 *
 *   lessons.mjs note --did "<what the agent did>" --wanted "<what was wanted>" [--words "<the human's words>"]
 *                    [--task <id>] [--area <name>] [--standing]     one line in the inbox (--standing: said as a rule)
 *   lessons.mjs inbox [--json]            the observations, grouped when two say the same thing; which are ready
 *   lessons.mjs list [--area <a,b>] [--files <path,path>] [--json]   the active lessons that apply — what an agent reads
 *   lessons.mjs broken --id L-7           records that a judge found the lesson broken today
 *   lessons.mjs check                     the file is well formed: fields, one number each, at most 30 active
 *   lessons.mjs export [--out epics/lessons-export.md]   the `about: agents` lessons only, without the project's name
 *
 * Options for all: [--file docs/lessons.md] [--inbox epics/lessons-inbox.md]
 * Exit code: 0 = done · 1 = `check` found a problem · 2 = bad arguments.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const [command, ...args] = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i === -1 ? fallback : args[i + 1]; };
const flag = (name) => args.includes(`--${name}`);
const fail = (m) => { console.error(`lessons: ${m}`); process.exit(2); };
const file = resolve(opt('file', 'docs/lessons.md'));
const inboxFile = resolve(opt('inbox', 'epics/lessons-inbox.md'));
const today = () => new Date().toISOString().slice(0, 10);
const cell = (v) => String(v ?? '').replace(/\|/g, '\\|').replace(/\s*\n+\s*/g, ' ').trim();
const MAX = 30;
const INBOX_HEAD = '# Lessons inbox — corrections seen, not yet lessons\n\n> One line per correction, written at the close of a task (`forge/packs/core/rules/lessons.md`). `/forge-improve` turns what was seen twice, or said as a rule, into a proposed lesson. Lines alone for 90 days are dropped.\n\n| Date | Task | Area | The agent did | What was wanted | The human\'s words | Rule? |\n|------|------|------|---------------|-----------------|-------------------|-------|\n';

function lessons() {
  if (!existsSync(file)) return [];
  const out = []; let cur = null;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const h = line.match(/^##\s+(L-\d+)\s*[·:—-]\s*(.+?)\s*$/);
    if (h) { cur = { id: h[1], rule: h[2], fields: {} }; out.push(cur); continue; }
    if (/^##?\s/.test(line)) { cur = null; continue; }
    const f = cur && line.match(/^-\s*(why|scope|about|from|status|last broken)\s*:\s*(.*)$/i);
    if (f) cur.fields[f[1].toLowerCase()] = f[2].replace(/<!--.*?-->/g, '').trim();
  }
  for (const l of out) {
    l.status = (l.fields.status ?? '').split(/\s/)[0] || 'missing';
    const s = l.fields.scope ?? '';
    l.scope = /^everywhere/i.test(s) ? { kind: 'everywhere' } : /^area\s*:/i.test(s) ? { kind: 'area', values: s.replace(/^area\s*:/i, '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean) }
      : /^files\s*:/i.test(s) ? { kind: 'files', values: s.replace(/^files\s*:/i, '').split(',').map((x) => x.trim()).filter(Boolean) } : { kind: 'unknown' };
    l.about = /^agents/i.test(l.fields.about ?? '') ? 'agents' : 'project';
  }
  return out;
}
const globToRe = (g) => new RegExp(`^${g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/?/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*')}`);
function inboxRows() {
  if (!existsSync(inboxFile)) return [];
  return readFileSync(inboxFile, 'utf8').split('\n').filter((l) => /^\|\s*\d{4}-\d{2}-\d{2}\s*\|/.test(l)).map((l) => {
    const c = l.split(/(?<!\\)\|/).slice(1, -1).map((x) => x.trim().replace(/\\\|/g, '|'));
    return { date: c[0], task: c[1], area: c[2], did: c[3], wanted: c[4], words: c[5], standing: /^yes/i.test(c[6] ?? ''), line: l };
  });
}
// two observations say the same thing when what was wanted shares most of its meaningful words
const STOP = new Set('the a an of to in on for and or not no is are be it this that with from as at by we you i do does must should never always dont'.split(' '));
const words = (t) => new Set(String(t).toLowerCase().replace(/[^a-z0-9àâäçéèêëîïôöùûüÿœ\s-]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)));
const alike = (a, b) => { const x = words(a); const y = words(b); if (!x.size || !y.size) return false; let n = 0; for (const w of x) if (y.has(w)) n += 1; return n / Math.min(x.size, y.size) >= 0.6; };

if (command === 'note') {
  const did = opt('did'); const wanted = opt('wanted');
  if (!did || !wanted) fail('note needs --did "<what the agent did>" and --wanted "<what was wanted>"');
  let text = existsSync(inboxFile) ? readFileSync(inboxFile, 'utf8') : INBOX_HEAD;
  if (!/^\|\s*Date\s*\|/m.test(text)) text = `${text.replace(/\n+$/, '')}\n\n${INBOX_HEAD.split('\n').slice(-3).join('\n')}`;
  const row = `| ${today()} | ${cell(opt('task', '—'))} | ${cell(opt('area', '—'))} | ${cell(did)} | ${cell(wanted)} | ${cell(opt('words', '—'))} | ${flag('standing') ? 'yes' : 'no'} |`;
  mkdirSync(dirname(inboxFile), { recursive: true });
  writeFileSync(inboxFile, `${text.replace(/\n+$/, '')}\n${row}\n`);
  const rows = inboxRows(); const same = rows.filter((r) => alike(r.wanted, wanted) && new Set([r.task]).size).length;
  const tasks = new Set(rows.filter((r) => alike(r.wanted, wanted)).map((r) => `${r.task}|${r.date}`)).size;
  console.log(`lessons: noted — ${rows.length} in the inbox${flag('standing') || tasks > 1 ? ` · this one is ready to become a lesson (${flag('standing') ? 'said as a rule' : `seen ${same} times`}): /forge-improve` : ''}`);
  process.exit(0);
}

if (command === 'inbox') {
  const rows = inboxRows(); const groups = [];
  for (const r of rows) { const g = groups.find((x) => alike(x.rows[0].wanted, r.wanted)); if (g) g.rows.push(r); else groups.push({ rows: [r] }); }
  const cutoff = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
  for (const g of groups) {
    const tasks = new Set(g.rows.map((r) => `${r.task}|${r.date}`)).size;
    g.ready = g.rows.some((r) => r.standing) || tasks > 1;
    g.stale = !g.ready && g.rows.every((r) => r.date < cutoff);
    g.areas = [...new Set(g.rows.map((r) => r.area).filter((a) => a && a !== '—'))];
  }
  if (flag('json')) { console.log(JSON.stringify(groups.map((g) => ({ ready: g.ready, stale: g.stale, areas: g.areas, observations: g.rows.map(({ line, ...r }) => r) })), null, 2)); process.exit(0); }
  for (const g of groups) console.log(`${g.ready ? 'READY ' : g.stale ? 'STALE ' : 'waits '} ×${g.rows.length}  ${g.rows[0].wanted}${g.areas.length ? `  [${g.areas.join(', ')}]` : ''}`);
  console.log(`lessons: ${rows.length} observation(s), ${groups.filter((g) => g.ready).length} ready to propose, ${groups.filter((g) => g.stale).length} to drop`);
  process.exit(0);
}

if (command === 'list') {
  const areas = (opt('area') ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  const files = (opt('files') ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  const all = lessons().filter((l) => l.status === 'active');
  const scoped = areas.length || files.length;
  const hit = all.filter((l) => !scoped || l.scope.kind === 'everywhere'
    || (l.scope.kind === 'area' && l.scope.values.some((a) => areas.includes(a)))
    || (l.scope.kind === 'files' && l.scope.values.some((g) => files.some((f) => globToRe(g).test(f)))));
  if (flag('json')) { console.log(JSON.stringify(hit.map((l) => ({ id: l.id, rule: l.rule, why: l.fields.why, scope: l.fields.scope })), null, 2)); process.exit(0); }
  for (const l of hit) console.log(`${l.id}  ${l.rule}${l.fields.why ? ` — ${l.fields.why}` : ''}`);
  console.log(`lessons: ${hit.length} apply${scoped ? ` (of ${all.length} active)` : ''}`);
  process.exit(0);
}

if (command === 'broken') {
  const id = opt('id'); if (!id) fail('broken needs --id L-<n>');
  if (!existsSync(file)) fail(`${opt('file', 'docs/lessons.md')} not found`);
  const lines = readFileSync(file, 'utf8').split('\n');
  const start = lines.findIndex((l) => new RegExp(`^##\\s+${id}\\b`).test(l));
  if (start === -1) fail(`${id} is not in ${opt('file', 'docs/lessons.md')}`);
  let end = lines.findIndex((l, i) => i > start && /^##?\s/.test(l)); if (end === -1) end = lines.length;
  const at = lines.findIndex((l, i) => i > start && i < end && /^-\s*last broken\s*:/i.test(l));
  const prev = at === -1 ? '' : lines[at].replace(/^-\s*last broken\s*:\s*/i, '').replace(/<!--.*?-->/g, '').trim();
  const count = Number(prev.match(/×(\d+)/)?.[1] ?? (prev && prev !== '—' ? 1 : 0)) + 1;
  const next = `- last broken: ${today()} ×${count}`;
  if (at === -1) { let ins = end; while (ins > start + 1 && !lines[ins - 1].trim()) ins -= 1; lines.splice(ins, 0, next); } else lines[at] = next;
  writeFileSync(file, lines.join('\n'));
  console.log(`lessons: ${id} broken ×${count}${count >= 3 ? ' — loaded and still broken: reword it or turn it into a check (/forge-improve)' : ''}`);
  process.exit(0);
}

if (command === 'check') {
  const all = lessons(); const problems = [];
  const ids = all.map((l) => l.id);
  for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i))) problems.push(`${id} appears twice`);
  for (const l of all) {
    if (!['proposed', 'active', 'retired'].includes(l.status)) problems.push(`${l.id}: status must be proposed, active or retired`);
    if (l.scope.kind === 'unknown') problems.push(`${l.id}: scope must be "everywhere", "area: <name>" or "files: <path>"`);
    if (!l.fields.why) problems.push(`${l.id}: no "why" — a lesson without its reason cannot be judged later`);
    if (!l.fields.from) problems.push(`${l.id}: no "from" — where the lesson came from`);
    if (l.rule.length > 220) problems.push(`${l.id}: the rule is ${l.rule.length} characters — one sentence, 220 at most`);
  }
  const active = all.filter((l) => l.status === 'active').length;
  if (active > MAX) problems.push(`${active} active lessons — ${MAX} at most: merge two or retire one`);
  for (const p of problems) console.log(`  ${p}`);
  console.log(`lessons: ${all.length} lesson(s), ${active} active, ${all.filter((l) => l.status === 'proposed').length} proposed — ${problems.length ? `${problems.length} problem(s)` : 'well formed'}`);
  process.exit(problems.length ? 1 : 0);
}

if (command === 'export') {
  const out = resolve(opt('out', 'epics/lessons-export.md'));
  const pick = lessons().filter((l) => l.about === 'agents' && l.status !== 'proposed');
  const body = [`# Lessons about the agents — exported ${today()}`, '', '> The lessons marked `about: agents`: they would be true in any project. Read this file before you send it: remove anything that names your product, your code or a person. Forge sends it nowhere by itself.', ''];
  for (const l of pick) body.push(`## ${l.rule}`, `- why: ${l.fields.why ?? '—'}`, `- status: ${l.fields.status ?? '—'}`, `- last broken: ${l.fields['last broken'] ?? '—'}`, '');
  if (!pick.length) body.push('_No lesson is marked `about: agents` yet._', '');
  mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, body.join('\n'));
  console.log(`lessons: ${pick.length} lesson(s) about the agents → ${opt('out', 'epics/lessons-export.md')} — read it before sharing it`);
  process.exit(0);
}

fail('usage: lessons.mjs note | inbox | list | broken | check | export');
