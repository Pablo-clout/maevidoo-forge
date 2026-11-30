#!/usr/bin/env node
/*
 * Forge sweep queue — what shipped since the last sweep, one small file per closed task: epics/to-sweep/<feature>--<task-id>.md.
 * One file per task, never a shared table: two tasks closed on two branches add two files, and the branches meet with no conflict.
 * The tool writes and reads them, so their format never depends on the model. No dependency: Node built-ins only.
 *
 *   node forge/packs/core/tools/sweep-queue.mjs add --task <feature>/<task-id> --what "<feature · screens or endpoints>" \
 *        --mode forge|forge-light|pilot|debug --judged no|light|testers|review|full --check "<what to check in particular>" \
 *        [--date YYYY-MM-DD] [--dir epics/to-sweep]
 *   node forge/packs/core/tools/sweep-queue.mjs list [--json]          the queue, deepest need first: no → light → review → testers → full
 *   node forge/packs/core/tools/sweep-queue.mjs edit --task <feature>/<task-id> [--what …] [--mode …] [--judged …] [--check …]
 *                                                                      corrects an entry in place (who judged it, the text)
 *   node forge/packs/core/tools/sweep-queue.mjs swept --task <feature>/<task-id> --by sweep|ux --result "ok" | "2 findings" [--done]
 *                                                                      marks an entry; --done removes its file
 *
 * --task is the entry's key, the task's name: `backlog.mjs close` writes it, and no squash changes it (no commit number is
 * kept in a file). An entry migration 003 made from a row that named no task is called <date>/<commit>: once that task is
 * closed the queue holds it twice, and `swept --task <date>/<commit> --by sweep --done` removes the older one.
 * `add` never overwrites. Exit code: 0 = done, 2 = bad arguments, or refused (nothing was changed).
 */
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { olderLayout } from './backlog.mjs';

const QUEUE_DIR = 'epics/to-sweep';
const MODES = ['forge', 'forge-light', 'pilot', 'debug'];
const JUDGED = ['no', 'light', 'review', 'testers', 'full']; // deepest need first
const FIELDS = ['date', 'what', 'mode', 'judged', 'check', 'swept'];
const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

class Refusal extends Error {}
const refuse = (m) => { throw new Refusal(m); };
const oneLine = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();

/** `<feature>/<task-id>` → the file's name without `.md`: `<feature>--<task-id>` — the name of the task's archive file too. */
function queueKey(raw) {
  const m = /^([^/]+)\/([^/]+)$/.exec(raw ?? '');
  if (!m || !NAME.test(m[1]) || !NAME.test(m[2]) || m[1].includes('--') || m[2].includes('--')) refuse(`--task is the task's name, <feature>/<task-id> (letters, digits, . _ -, no "--"): "${raw ?? ''}" is not`);
  return `${m[1]}--${m[2]}`;
}

const entryText = (task, e) => `# To sweep: ${task}\n\n${FIELDS.map((k) => `- ${k}: ${oneLine(e[k]) || '—'}`).join('\n')}\n`;

/** One file of the queue → its entry. A field the file does not have is empty: nothing is guessed. */
function readQueueEntry(text, file) {
  const key = file.split('/').pop().replace(/\.md$/, '');
  const cut = key.indexOf('--');
  const field = (k) => (text.match(new RegExp(`^-[ \\t]*${k}[ \\t]*:[ \\t]*(.*)$`, 'm'))?.[1] ?? '').trim();
  const entry = { task: cut === -1 ? key : `${key.slice(0, cut)}/${key.slice(cut + 2)}` };
  for (const k of FIELDS) entry[k] = field(k);
  entry.check = entry.check === '—' ? '' : entry.check;
  entry.swept = entry.swept || '—';
  return { ...entry, file };
}

const isLink = (p) => { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } };
/**
 * The queue, deepest need first (an unknown `judged` before all), then newest first. `dir` is relative to `root`.
 * A link is never followed — the folder itself, or a file of it: what is behind it may be outside the project. A file that
 * cannot be read is left out, and the rest is still the queue. `backlog.mjs check` names both.
 */
export function listQueue(root = process.cwd(), dir = QUEUE_DIR) {
  const abs = resolve(root, dir);
  const files = existsSync(abs) && !isLink(abs) ? readdirSync(abs).filter((n) => n.endsWith('.md') && !n.startsWith('.') && !isLink(join(abs, n))) : [];
  return files.flatMap((n) => { try { return [readQueueEntry(readFileSync(join(abs, n), 'utf8').replace(/\r\n?/g, '\n'), `${dir.replace(/\/+$/, '')}/${n}`)]; } catch { return []; } })
    .sort((a, b) => JUDGED.indexOf(a.judged) - JUDGED.indexOf(b.judged) || b.date.localeCompare(a.date) || a.task.localeCompare(b.task, 'en', { numeric: true }));
}

function main(argv) {
  const [command, ...args] = argv;
  if (olderLayout()) refuse(`${olderLayout()}. Nothing was changed.`); // the queue of an older layout is one table this tool does not read: never `0 to sweep`
  // an option with no value would take the next option as its text (`--what --mode forge` → what: --mode)
  const opt = (name, fallback) => {
    const i = args.indexOf(`--${name}`);
    if (i === -1) return fallback;
    if (args[i + 1] === undefined || args[i + 1].startsWith('--')) refuse(`--${name} needs a value, and a value does not start with "--"`);
    return args[i + 1];
  };
  const flag = (name) => args.includes(`--${name}`);
  const dir = opt('dir', QUEUE_DIR);
  const checked = (mode, judged) => {
    if (!MODES.includes(mode)) refuse(`--mode must be one of ${MODES.join(', ')}`);
    if (!JUDGED.includes(judged)) refuse(`--judged must be one of ${JUDGED.join(', ')}`);
  };
  /** The entry `--task` names, with the absolute path of its file. */
  const found = (what) => {
    const task = opt('task');
    if (!task) refuse(`${what} needs --task <feature>/<task-id>`);
    const abs = resolve(dir, `${queueKey(task)}.md`);
    if (!existsSync(abs)) refuse(`no entry for ${task} in ${dir}/ (sweep-queue.mjs list)`);
    return { task, abs, entry: readQueueEntry(readFileSync(abs, 'utf8').replace(/\r\n?/g, '\n'), abs) };
  };

  if (flag('commit') || flag('new-commit') || flag('file')) refuse('--commit, --new-commit and --file are gone: an entry is one file of epics/to-sweep/, named by its task — give --task <feature>/<task-id> (and --dir for another folder)');
  if (command === 'add') {
    const task = opt('task'); const what = oneLine(opt('what')); const mode = opt('mode'); const judged = opt('judged');
    if (!task || !what) refuse('add needs --task <feature>/<task-id> and --what');
    const key = queueKey(task);
    checked(mode, judged);
    const date = opt('date', new Date().toISOString().slice(0, 10));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) refuse('--date is YYYY-MM-DD');
    mkdirSync(resolve(dir), { recursive: true });
    try { writeFileSync(resolve(dir, `${key}.md`), entryText(task, { date, what, mode, judged, check: opt('check', ''), swept: '—' }), { flag: 'wx' }); } catch (error) {
      if (error.code === 'EEXIST') refuse(`${task} is already in the queue (${dir}/${key}.md) — correct it with edit; nothing is overwritten`);
      throw error;
    }
    console.log(`sweep-queue: added ${task} (${mode}, judged: ${judged}) → ${dir}/${key}.md — ${listQueue(process.cwd(), dir).length} in the queue`);
  } else if (command === 'list') {
    const list = listQueue(process.cwd(), dir);
    if (flag('json')) console.log(JSON.stringify(list, null, 2));
    else {
      for (const r of list) console.log(`  ${(r.judged || '?').padEnd(7)} ${r.date} ${r.task} ${r.mode} — ${r.what} — check: ${r.check}${r.swept !== '—' ? ` — swept: ${r.swept}` : ''}`);
      console.log(`sweep-queue: ${list.length} to sweep (${list.filter((r) => r.judged === 'no').length} not judged, ${list.filter((r) => r.judged === 'light').length} light)`);
    }
  } else if (command === 'edit') {
    const { task, abs, entry } = found('edit');
    const changed = ['what', 'mode', 'judged', 'check'].filter((k) => opt(k) !== undefined);
    if (!changed.length) refuse('edit: nothing to change — give --what, --mode, --judged or --check');
    const next = { ...entry, ...Object.fromEntries(changed.map((k) => [k, opt(k)])) };
    // an entry migrated from a row written by hand may hold a value the tool never wrote: say that it is the stored one
    for (const [k, allowed] of [['mode', MODES], ['judged', JUDGED]]) if (!changed.includes(k) && !allowed.includes(entry[k])) refuse(`this entry holds ${k}: "${entry[k]}", which is not one of ${allowed.join(', ')} — give --${k} too, to correct it`);
    checked(next.mode, next.judged);
    writeFileSync(abs, entryText(task, next));
    console.log(`sweep-queue: ${task} corrected (${changed.join(', ')})`);
  } else if (command === 'swept') {
    const by = opt('by');
    if (!['sweep', 'ux'].includes(by)) refuse('swept needs --task and --by sweep|ux');
    const { task, abs, entry } = found('swept');
    if (flag('done')) {
      unlinkSync(abs);
      try { rmdirSync(resolve(dir)); } catch { /* other entries are still queued */ }
    } else {
      const mark = `${by} ${new Date().toISOString().slice(0, 10)} ${oneLine(opt('result', 'ok'))}`;
      writeFileSync(abs, entryText(task, { ...entry, swept: entry.swept !== '—' ? `${entry.swept}; ${mark}` : mark }));
    }
    console.log(`sweep-queue: ${task} ${flag('done') ? 'removed' : `marked (${by})`}`);
  } else {
    refuse('usage: sweep-queue.mjs add|list|edit|swept …');
  }
  return 0;
}

const runAsScript = process.argv[1] && (() => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (runAsScript) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    console.error(`sweep-queue: ${error.message}`);
    process.exitCode = 2;
  }
}
