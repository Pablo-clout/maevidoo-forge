/*
 * Migration 003 — see 003-sweep-queue-files.md for what it changes and why.
 * The contract of a migration script: forge/migrations/README.md.
 */
export const summary = 'The sweep queue becomes one file per closed task: epics/to-sweep/<feature>--<task-id>.md';

const OLD = 'epics/to-sweep.md';
const DIR = 'epics/to-sweep';
const KEPT = 'epics/archive/to-sweep-before-layout-3.md';

/*
 * Frozen here on purpose: a migration that shipped never changes, so it imports nothing from the tools, which do.
 * These are the table forge/packs/core/tools/sweep-queue.mjs read before this migration, and the file it writes after it.
 */
const FIELDS = ['date', 'what', 'mode', 'judged', 'check', 'swept'];
const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const oneLine = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
/** Something a file name can hold, made from a cell that was written by hand. */
const safe = (v) => oneLine(v).normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/-{2,}/g, '-').replace(/^[^A-Za-z0-9]+/, '').replace(/-+$/, '');

/** The rows of the old table: every line of cells but its header and its rule, and the template's example. */
function rows(text) {
  return text.replace(/\r\n?/g, '\n').split('\n')
    .filter((l) => /^\|/.test(l) && !/^\|[-\s|:]+\|?\s*$/.test(l) && !/^\|\s*Date\s*\|/i.test(l) && !/^\|\s*\{\{/.test(l))
    .map((l) => {
      const c = l.split(/(?<!\\)\|/).slice(1, -1).map((x) => x.trim().replace(/\\\|/g, '|'));
      return { date: c[0] ?? '', commit: (c[1] ?? '').replace(/`/g, '').trim(), what: c[2] ?? '', mode: c[3] ?? '', judged: c[4] ?? '', check: c[5] ?? '', swept: c[6] ?? '' };
    });
}

/** The name of a row's file when its cell is a task's name: `<feature>--<task-id>`; null otherwise. */
function taskKey(row) {
  const m = /^([^/]+)\/([^/]+)$/.exec(row.commit);
  return m && NAME.test(m[1]) && NAME.test(m[2]) && !m[1].includes('--') && !m[2].includes('--') ? `${m[1]}--${m[2]}` : null;
}
/** A row that names no task is called by its date and its commit: `<date>--<commit>`. */
const dateKey = (row, n) => `${safe(row.date) || 'undated'}--${safe(row.commit) || `row-${n}`}`;

const entryText = (key, row) => `# To sweep: ${key.replace('--', '/')}\n\n${FIELDS.map((k) => `- ${k}: ${oneLine(row[k]) || '—'}`).join('\n')}\n`;

export function detect(project) {
  return project.exists(OLD) && !project.isDir(OLD);
}

export function run(project) {
  const notFolder = [DIR, 'epics/archive'].filter((dir) => project.exists(dir) && !project.isDir(dir));
  if (notFolder.length) throw new Error(`${notFolder.join(' and ')} ${notFolder.length === 1 ? 'is a file' : 'are files'} where this migration needs a folder: move ${notFolder.length === 1 ? 'it' : 'them'} away (git mv), commit, then run again`);
  if (project.exists(KEPT)) throw new Error(`already there: ${KEPT} — the old queue and its kept copy both exist: keep one by hand (move or remove the other), commit, then run again`);
  // every name a row asks for is taken first, in the order of the table; only then are the rows that ask for a name already
  // taken given -2, -3 among the names still free — so a second `loans/T02` never takes the name of the task loans/T02-2
  const all = rows(project.read(OLD)).map((row, i) => ({ row, base: taskKey(row) ?? dateKey(row, i + 1), byDate: taskKey(row) === null }));
  const first = new Map(); // base → the first row that asks for it
  for (const item of all) if (!first.has(item.base)) first.set(item.base, item);
  const names = new Set(first.keys());
  for (const item of all) {
    item.key = item.base;
    if (first.get(item.base) !== item) { for (let n = 2; names.has(item.key); n++) item.key = `${item.base}-${n}`; names.add(item.key); }
  }
  const made = new Map(all.map((item) => [item.key, item]));
  const taken = [...made.keys()].map((key) => `${DIR}/${key}.md`).filter((path) => project.exists(path));
  if (taken.length) throw new Error(`already there: ${taken.join(', ')} — the same task is in the old table and in ${DIR}/: remove its row from ${OLD}, or that file, commit, then run again`);
  for (const [key, { row, byDate }] of made) project.write(`${DIR}/${key}.md`, entryText(key, row), byDate ? 'this row named no task: it is called by its date and its commit' : undefined);
  project.move(OLD, KEPT, made.size === 0 ? 'intact; it held no row' : made.size === 1 ? 'intact; its row is now the file above' : `intact; its ${made.size} rows are now the files above`);
  return project.actions;
}
