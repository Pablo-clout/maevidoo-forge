#!/usr/bin/env node
/*
 * Forge board — one page that shows what Forge is doing, built from the files Forge already keeps.
 * A kanban of the tasks, which agent runs on which task, what waits for the human, the ideas, the reports, the code
 * backlog by area, the lessons. It reads; the only thing it writes is its own folder, epics/.board/ (git-ignored):
 * the run log, and the human's answer to a question that is waiting (answers.jsonl) — nothing else can be done from the page.
 * No dependency: Node built-ins only. Nothing leaves the machine: the server listens on 127.0.0.1.
 *
 *   node forge/packs/core/tools/board.mjs serve [--port 4310]      the live board: http://127.0.0.1:4310 (re-read every 5 s);
 *        a waiting question is a form there, and the answer is recorded by POST /answer — taken only from the page this
 *        very run served (a token made at start), on 127.0.0.1 or localhost. That keeps other web pages out, not other
 *        programs or users of the same machine: do not serve the board on a shared machine.
 *        The page it re-reads holds the cards and the lists only: a task's files, a closed task's decisions, the text of a
 *        lasting record or of a report are fetched when its panel opens (GET /detail), the closed tasks beyond the most recent
 *        when they are unfolded (GET /archive.json)
 *   node forge/packs/core/tools/board.mjs build [--out <file.html>] one self-contained page, to open or to share. It cannot
 *        fetch, so it carries a bounded part of those texts — the files of 20 tasks at most (in progress first, then the next
 *        that can start; 20,000 characters a file, with their goal and criteria), the 100 newest closed tasks, the decisions
 *        of the 30 newest, the lasting records that fit in 40,000 characters and the reports that fit in 40,000 (newest
 *        first, 20,000 a file) — and says, for each text it left out, where it is
 *   node forge/packs/core/tools/board.mjs build --artifact [--out <file.html>]   the same page in the shape a claude.ai
 *        Artifact takes (no <html>/<head>/<body>): a session that has the Artifact tool publishes it and publishes it
 *        again at each step, so the project has one private link that follows the work (forge/packs/core/rules/board.md)
 *   node forge/packs/core/tools/board.mjs data                      what a built page carries, as JSON — a key whose value is null or an empty text is left out, at any depth
 *   node forge/packs/core/tools/board.mjs log --agent <role> --event start|end|ask|answer|note
 *        [--task <feature>/<task-id>] [--text "<one line>"] [--result pass|fail] [--command forge|forge-light|…] [--options "Yes,No"]
 *        one line in the run log — written by main each time it spawns an agent, gets it back, or asks the human.
 *        An ask gets an id (printed); with --options the page offers one button per option, and always a text field
 *   node forge/packs/core/tools/board.mjs answers [--task <feature>/<task-id>] [--json] [--take]
 *        the answers given on the page and not yet taken, oldest first; --take marks them taken (printed once)
 *   --demo on serve, build and data: a made-up project, to look at the page without one — nothing read, answers in memory
 *
 * What it shows of epics/ideas, epics/planned, epics/archive and epics/to-sweep it never reads by itself: it calls backlog.mjs
 * (listBacklog, nextTasks, listIdeas, archiveEntries, check) and sweep-queue.mjs (listQueue) and shows what they return. A
 * project whose forge/project.md says no layout, or one below the one this Forge ships, gets one message that names what to run — not a second reader.
 * A link is never followed, by the tools or here: what is behind it may be outside the project, and a built page is shared.
 * What the tools return is bounded on the page too: a sentence, a title, a decision, a cell is cut at 500 characters and says so.
 * What it reads itself: epics/sweeps/*.md, epics/lessons-inbox.md, docs/decisions/*.md, docs/code-ledger/*.md, docs/lessons.md,
 * docs/regression.md with tests/regression/manifest.json, forge/project.md — and, to show it as it is, the text of a task's
 * files (task.md, notes.md, review.md, its feature's feature.md). A file that is missing is a section that stays empty; one
 * longer than what is loaded (60,000 characters) is cut, and the page says so.
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { appendFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { NO_MAIN, TASK_FILES, archiveEntries, check, listBacklog, listIdeas, nextTasks, olderLayout, where } from './backlog.mjs';
import { listQueue } from './sweep-queue.mjs';

const [command, ...args] = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i === -1 ? fallback : args[i + 1]; };
const fail = (m) => { console.error(`board: ${m}`); process.exit(2); };
const root = process.cwd();
const boardDir = resolve('epics/.board');
const runsFile = join(boardDir, 'runs.jsonl');
const answersFile = join(boardDir, 'answers.jsonl');
const isDemo = args.includes('--demo');
// A file longer than what the board loads is cut, never silently: each cut is kept here, and collect() hands it to the page —
// said after the text where the text is shown (cutOf), under Needs you for a file that is only parsed.
const cuts = new Map();
const read = (p, max = 60000) => { try { const t = readFileSync(p, 'utf8').replace(/\r\n?/g, '\n'); /* one kind of line end for every reader below */ if (t.length <= max) return t; cuts.set(resolve(p), { path: relative(root, resolve(p)), chars: t.length, loaded: max }); return t.slice(0, max); } catch { return null; } };
const cutOf = (p) => { const c = cuts.get(resolve(p)); if (!c) return undefined; c.said = true; return { path: c.path, chars: c.chars, loaded: c.loaded }; };
// the board's own folder ignores itself: the tool writes that file at its first write there, whatever the command
const ownDir = () => { mkdirSync(boardDir, { recursive: true }); const g = join(boardDir, '.gitignore'); if (!existsSync(g)) writeFileSync(g, '*\n'); };

const isLink = (p) => { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } };
function walk(dir, out = [], depth = 0) {
  if (depth > 8 || !existsSync(dir)) return out;
  if (!depth && isLink(dir)) return out; // the folder itself is a link: the same rule as for what it holds
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.') || name === 'node_modules') continue;
    const p = join(dir, name); let s; try { s = lstatSync(p); } catch { continue; }
    if (s.isSymbolicLink()) continue; // never followed: what is behind a link may be outside the project
    if (s.isDirectory()) walk(p, out, depth + 1); else out.push(p);
  }
  return out;
}
const field = (text, key) => (text.match(new RegExp(`^-\\s*${key}\\s*:\\s*(.*)$`, 'mi'))?.[1] ?? '').replace(/<!--.*?-->/g, '').trim();
const cells = (line) => line.split(/(?<!\\)\|/).slice(1, -1).map((x) => x.trim().replace(/\\\|/g, '|'));
const tableRows = (text) => text.split('\n').filter((l) => /^\|/.test(l) && !/^\|[-\s|:]+\|$/.test(l)).map(cells);

const jsonl = (file) => (existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((x) => x && typeof x === 'object') : []);
const runs = () => jsonl(runsFile).slice(-2000);
// answers.jsonl is append-only: one line per answer given on the page, and one `taken` line each time a command took some
function answersRead() {
  const all = jsonl(answersFile); const seen = new Set();
  const given = all.filter((l) => typeof l.question === 'string' && !seen.has(l.question) && seen.add(l.question));
  return { given, taken: new Set(all.flatMap((l) => (Array.isArray(l.taken) ? l.taken : []))) };
}

// a question's id: written on its line by `log`; a line written before ids existed gets the same one each time it is read
const qid = (e) => (typeof e.id === 'string' && e.id ? e.id : `q${createHash('sha1').update(`${e.ts}|${e.task ?? ''}|${e.text ?? ''}`).digest('hex').slice(0, 10)}`);
// every question asked, with its state: waiting · answered (on the page) · closed (an `answer` event of its task: said in the agent)
function questions(events, answers) {
  const all = new Map();
  for (const e of events) {
    if (e.event === 'ask') { const id = qid(e); all.set(id, { id, task: e.task ?? '', text: e.text ?? '', options: Array.isArray(e.options) ? e.options.map(String) : [], since: e.ts, state: 'waiting' }); }
    else if (e.event === 'answer') for (const q of all.values()) if (q.task === (e.task ?? '') && q.state === 'waiting') q.state = 'closed';
  }
  for (const a of answers) { const q = all.get(a.question); if (q && q.state !== 'answered') { q.state = 'answered'; q.answer = a.choice ?? a.text; } }
  return [...all.values()];
}
// Whether an answer is taken — one place, for the real page and for the demo. Returns { line } to record, or { code, error }.
function judge(input, events, answers) {
  const no = (code, error) => ({ code, error: `${error} Nothing was recorded.` });
  if (!input || typeof input !== 'object' || typeof input.question !== 'string') return no(400, 'An answer names its question.');
  const q = questions(events, answers).find((x) => x.id === input.question);
  if (!q) return no(404, 'This question is not known here: it may have left the run log.');
  if (q.state === 'answered') return no(409, `This question already has its answer (${String(q.answer).slice(0, 80)}${String(q.answer).length > 80 ? '…' : ''}). To change it, tell your agent.`);
  if (q.state !== 'waiting') return no(409, 'This question was already answered in the agent.');
  const line = { ts: new Date().toISOString(), question: q.id, task: q.task, asked: q.text };
  if ((input.choice === undefined) === (input.text === undefined)) return no(400, 'An answer is one option or one text.');
  if (input.choice !== undefined) return q.options.includes(input.choice) ? { line: { ...line, choice: input.choice } } : no(400, q.options.length ? `That is not one of the options (${q.options.join(' · ')}).` : 'This question has no options: it takes a text.');
  const text = typeof input.text === 'string' ? input.text.trim() : '';
  if (!text) return no(400, 'The answer is empty.');
  if ([...text].length > 2000) return no(400, 'An answer is 2,000 characters at most.');
  return { line: { ...line, text } };
}

// what the run log says of now: the agents running, those that never reported back, the questions still waiting
function activity(events, answers) {
  const now = Date.now(); const started = new Map();
  for (const e of events) { const key = `${e.task ?? ''}|${e.agent ?? ''}`; if (e.event === 'start') started.set(key, e); else if (e.event === 'end') started.delete(key); }
  return { events, running: [...started.values()].filter((e) => now - Date.parse(e.ts) < 6 * 3600e3), stale: [...started.values()].filter((e) => now - Date.parse(e.ts) >= 6 * 3600e3), waits: questions(events, answers).filter((q) => q.state === 'waiting') };
}
// the run log names a task `<feature>/<task-id>`; a bare id still finds its task when one task only has that id
const logged = (t) => (x) => x === t.name || (!t.twin && x === t.id);
// a task on the board: its column, its running agents, its waiting questions, its last events
function place(t, act) {
  const mine = logged(t);
  const live = act.running.filter((e) => mine(e.task)); const waits = act.waits.filter((q) => mine(q.task));
  // a waiting question comes first, whatever the status: a task closed with a question left behind still waits for the human
  let column = waits.length || t.status === 'blocked' ? 'you' : t.status === 'done' ? 'done' : t.status === 'in_progress' ? 'building' : 'planned';
  if (column === 'building' && live.some((e) => /review|test|lens|judge|qa|flow|security|architecture|checker/i.test(e.agent))) column = 'judging';
  return { ...t, column, agents: live.map((e) => ({ agent: e.agent, since: e.ts })), questions: waits, events: act.events.filter((e) => mine(e.task)).slice(-40) };
}
// the first lines of Needs you: every waiting question (also one with no task on the board: a sweep's), then the blocked tasks
const needsYou = (tasks, waits) => [
  ...waits.map((q) => ({ what: `${q.task || 'Forge'} asks: ${q.text || 'a question is waiting'}`, since: q.since, question: q })),
  ...tasks.filter((t) => t.status === 'blocked' && !t.questions.length).map((t) => ({ what: `${t.name} is blocked${t.title === t.id ? '' : ` — ${t.title}`}` })),
];

// ------------------------------------------------------------------ the backlog, as backlog.mjs and sweep-queue.mjs read it
const BACKLOG = 'node forge/packs/core/tools/backlog.mjs';
const NEXT = 5; // the tasks that can start now, marked and listed first
const RECENT = 12; // the closed tasks the served page holds before the rest is unfolded
const FINDINGS = 30; const IDEAS = 200; const QUEUED = 100;
// what a page that cannot fetch carries, in place of what the served page fetches when a panel opens
// (records, sweeps: characters in all, of the lasting records and of the files of epics/sweeps/ — each file cut at `chars`)
const SNAPSHOT = { tasks: 20, chars: 20000, closed: 100, decisions: 30, records: 40000, sweeps: 40000 };

/** Why this project's backlog is not shown — null when it is. The sentence is the reader's: this page holds no layout number of its own. */
const oldLayout = () => { const message = olderLayout(root); return message ? { message } : null; };

// What the tools return is carried up to a bound, and a value that is cut says so — with how long it is in its file.
const CLIP = 500;
const clip = (v, max = CLIP) => { const t = String(v ?? ''); return t.length > max ? `${t.slice(0, max)}… (cut: ${t.length.toLocaleString('en-US')} characters in the file)` : t; };
const criteria = (acs) => acs.slice(0, 40).map((a) => ({ id: clip(a.id, 40), what: clip(a.what) }));
const whole = (p) => { try { return readFileSync(p, 'utf8'); } catch { return null; } };
const besideOf = (t) => { const dir = dirname(resolve(t.path)); return { ...Object.fromEntries(TASK_FILES.map((f) => [f, join(dir, f)])), 'feature.md': join(dirname(dir), 'feature.md') }; };
/** Where the board gets a project's backlog: the exports of the two tools, and the files beside a task — shown, never parsed. */
const fromProject = {
  backlog: () => listBacklog(root),
  next: () => nextTasks(root, { n: NEXT }),
  ideas: () => listIdeas(root).ideas,
  archive: (feature = null) => archiveEntries(root, { feature }),
  findings: () => check(root),
  queue: () => listQueue(root),
  // which files a task has beside its task.md, and how many rounds its judges took (the headings of review.md)
  beside: (t) => { const paths = besideOf(t); const has = Object.keys(paths).filter((f) => f !== 'task.md' && existsSync(paths[f]) && !isLink(paths[f])); return { has, rounds: has.includes('review.md') ? (whole(paths['review.md'])?.match(/^##+\s.*round\s+\d+/gim) ?? []).length : 0 }; },
  filesOf: (t, max) => { const files = {}; const cut = {}; for (const [name, p] of Object.entries(besideOf(t))) { if (isLink(p)) continue; const text = read(p, max); if (text === null) continue; files[name] = text; const c = cutOf(p); if (c) cut[name] = c; } return { files, cut }; },
};
const nothing = { backlog: () => ({ tasks: [], features: [] }), next: () => ({ ready: [], waiting: [], unknown_dependency: [], unreadable_status: [] }), ideas: () => [], archive: () => ({ main_branch: null, entries: [] }), findings: () => [], queue: () => [], beside: () => ({ has: [], rounds: 0 }), filesOf: () => ({ files: {}, cut: {} }) };

const plain = (error) => String(error?.message ?? error).split('\n')[0].split(root).join('.').slice(0, 300);
/** A closed task as the page holds it: one line for its card; `full` adds what its panel shows. */
const closed = (e, full) => ({ name: e.name, feature: e.feature, id: e.id, date: e.date, shipped: clip(e.shipped), commit: e.commit ? e.commit.slice(0, 9) : '', where: where(e),
  // an archive file holds three decisions at most: a file with more shows the first three, and how many lines it has beyond
  ...(full ? { decisions: [...e.decisions.slice(0, 3).map((d) => clip(d)), ...(e.decisions.length > 3 ? [`… (cut: ${e.decisions.length - 3} more lines in the file)`] : [])], subject: clip(e.subject ?? ''), path: e.path } : {}) });

/**
 * The part of the page that comes from the backlog: tasks in their columns, features, ideas, closed tasks, the queue, and the
 * first lines of Needs you. `mode` 'serve': cards only (the rest is fetched). 'build': with the bounded texts a static page carries.
 */
function backlogPart(src, act, mode) {
  const limits = {}; const failed = [];
  // the reason is said without the machine's path to the project: a built page is shared
  const ask = (what, fn, fallback) => { try { return fn(); } catch (error) { failed.push(`${what} (${plain(error)})`); return fallback; } };
  const { tasks: listed, features } = ask('the tasks', src.backlog, nothing.backlog());
  const next = ask('what can start', src.next, nothing.next());
  const ideas = ask('the ideas', src.ideas, []); const { main_branch: mainBranch, entries, earlier } = ask('the closed tasks', () => src.archive(), nothing.archive());
  const findings = ask('what was forgotten', src.findings, []); const queue = ask('the sweep queue', src.queue, []);

  const sameId = new Map(); for (const t of listed) sameId.set(t.id, (sameId.get(t.id) ?? 0) + 1);
  const rank = new Map(next.ready.map((t, i) => [t.name, i + 1]));
  const waiting = new Map(next.waiting.map((t) => [t.name, t])); const unknown = new Map(next.unknown_dependency.map((t) => [t.name, t.unknown]));
  const unreadable = new Set(next.unreadable_status ?? []);
  // Planned, in this order: the next that can start (1 to 5), the others that can, those that wait, a dependency that exists nowhere, a status nobody can read
  const order = (t) => rank.get(t.name) ?? (unreadable.has(t.name) ? 40 : unknown.has(t.name) ? 30 : waiting.has(t.name) ? 20 : 10);
  const tasks = listed.map((t) => place({
    name: t.name, feature: t.feature, id: t.id, twin: sameId.get(t.id) > 1, title: clip(t.title, 300) || t.id, status: t.status, type: t.type, ceremony: t.ceremony,
    areas: t.areas, epic: t.epic, path: t.path, problems: t.problems, depends: t.dependencies ?? [], criteria: t.acs.length,
    next: rank.get(t.name) ?? 0, order: order(t), waits: waiting.get(t.name)?.waits_for ?? [], cycle: waiting.get(t.name)?.cycle ?? null, unknown: unknown.get(t.name) ?? [],
    ...ask(`the files of ${t.name}`, () => src.beside(t), nothing.beside()) }, act))
    // a task not started that has no criteria is not a card that looks ready: `check` says it, under Needs you
    .filter((t) => t.criteria || t.status !== 'planned');
  // a question whose task is no task of the backlog (a sweep, a pull request, a lesson) has a card of its own: one per subject
  const subjects = [];
  for (const q of act.waits.filter((x) => !tasks.some((t) => logged(t)(x.task)))) { const id = q.task || 'Forge'; (subjects.find((x) => x.id === id) ?? subjects[subjects.push({ id, named: Boolean(q.task), questions: [] }) - 1]).questions.push(q); }

  const bound = bounded(limits);
  const part = {
    tasks, subjects, limits,
    features: features.map((f) => ({ id: f.name, title: f.title, epic: f.epic })),
    ideas: bound(ideas, IDEAS, 'ideas', 'epics/ideas/').map((i) => ({ slug: i.slug, title: clip(i.title, 300), first: clip((i.text.split('\n').find((l) => l.trim()) ?? '').trim(), 240), date: clip(i.date, 40), from: clip(i.from, 200), feature: i.feature, areas: i.areas, waits: i.waits_for, nowhere: i.waits_for.filter((w) => !ideas.some((x) => x.slug === w) && !listed.some((t) => t.name === w)), text: clip(i.text, 4000), path: i.path })),
    queue: bound(queue, QUEUED, 'queue', 'epics/to-sweep/').map((e) => ({ task: e.task, date: clip(e.date, 40), what: clip(e.what), mode: clip(e.mode, 40), judged: clip(e.judged, 40), check: clip(e.check), swept: clip(e.swept) })),
    shippedTotal: entries.length, mainBranch, earlier: earlier ?? null,
    // the features that have closed work: offered by the filter also when no task of theirs is open any more
    closedFeatures: bound([...new Set(entries.map((e) => e.feature))].sort(), 200, 'closedFeatures', 'epics/archive/'),
  };
  if (mode === 'build') {
    part.shipped = bound(entries, SNAPSHOT.closed, 'closed', 'epics/archive/').map((e, i) => (i < SNAPSHOT.decisions ? closed(e, true) : { ...closed(e, false), path: e.path }));
    // the files of the tasks someone is on, then of the next that can start: the ones a snapshot is opened for
    const first = ['you', 'judging', 'building', 'done']; const chosen = [...tasks].sort((a, b) => (first.indexOf(a.column) + 1 || 9) - (first.indexOf(b.column) + 1 || 9) || a.order - b.order)
      .filter((t) => t.column !== 'planned' || t.next).slice(0, SNAPSHOT.tasks);
    part.texts = Object.fromEntries(chosen.map((t) => { const l = listed.find((x) => x.name === t.name); return [t.name, { goal: l.goal, acs: criteria(l.acs), why: clip(l.ceremony_reason), ...ask(`the files of ${t.name}`, () => src.filesOf(l, SNAPSHOT.chars), nothing.filesOf()) }]; }));
    part.snapshot = SNAPSHOT;
  } else part.shipped = entries.slice(0, RECENT).map((e) => closed(e, false));

  part.needs = needsYou(tasks, act.waits);
  // what `backlog.mjs check` reports, each with what puts it right — in the tool's own words
  for (const f of findings.slice(0, FINDINGS)) part.needs.push({ what: clip(`${f.path} — ${f.what}`, 1000), fix: clip(f.fix, 1000) });
  if (findings.length > FINDINGS) part.needs.push({ what: `… and ${findings.length - FINDINGS} more of the same kind, not listed here`, fix: `${BACKLOG} check` });
  const wrong = listed.filter((t) => t.problems.length);
  if (wrong.length) part.needs.push({ what: `${wrong.length} task file${wrong.length > 1 ? 's have' : ' has'} something to put right: ${wrong.slice(0, 3).map((t) => `${t.path} (${t.problems.join(', ')})`).join(' · ')}${wrong.length > 3 ? ' · …' : ''}`, fix: `${BACKLOG} list` });
  for (const what of failed) part.needs.push({ what: `The board could not read ${what}: that part of the page is empty`, fix: `${BACKLOG} check` });
  return part;
}

/** What a panel of the served page fetches: a task's goal, criteria and files; a closed task's decisions and commit. null = it is gone. */
function detail(src, kind, name) {
  // the text of one lasting record (by its path) or of one file of epics/sweeps/ (by its name): looked up in what the board
  // lists, like a task — a name is never made into a path
  if (kind === 'record' || kind === 'report') {
    const all = isDemo ? demo('build') : kind === 'record' ? { decisions: lasting() } : { decisions: [], ...swept() };
    const f = (kind === 'record' ? all.decisions : sweepTexts(all)).find((x) => (kind === 'record' ? x.id : x.name) === name);
    return f ? { text: f.text, cut: f.cut } : null;
  }
  if (kind === 'task') { const t = src.backlog().tasks.find((x) => x.name === name); return t ? { name, goal: t.goal, acs: criteria(t.acs), why: clip(t.ceremony_reason), ...src.filesOf(t) } : null; }
  const cut = name.indexOf('/'); const e = src.archive(cut === -1 ? null : [name.slice(0, cut)]).entries.find((x) => x.name === name);
  return e ? closed(e, true) : null;
}

// A list the board does not load whole says so (limits): how many of how many, and where the others are.
const bounded = (limits) => (list, max, key, whereTo) => { if (list.length > max) limits[key] = { shown: max, total: list.length, where: whereTo }; return list.slice(0, max); };
const DAY = /\d{4}-\d{2}-\d{2}/;
// the line a list shows under a title: the first line of the text that is not a heading
const firstLine = (text) => clip((String(text ?? '').split('\n').find((l) => l.trim() && !/^#{1,6}[ \t]/.test(l.trim())) ?? '').trim(), 240);

// The lasting records: one file each in docs/decisions/ — its first heading as title, a date from its name or its text.
// What the page loads is bounded, and a list cut short says so (limits): the 60 newest lasting records.
function lasting(limits = {}) {
  const allRecords = walk(resolve('docs/decisions')).filter((p) => /\.md$/.test(p)).sort().map((p) => { const text = read(p) ?? ''; const name = basename(p, '.md'); const path = relative(root, p);
    return { id: path.replace(/\\/g, '/'), kind: 'record', date: (name.match(DAY) ?? text.match(DAY))?.[0] ?? '', title: (text.match(/^#{1,6}[ \t]+(\S.*)$/m)?.[1] ?? name).trim(), text, path, cut: cutOf(p), superseded: /status:\s*superseded/i.test(text) }; });
  // newest first; what has no date comes last (the sort keeps the file's order among equals)
  const decisions = bounded(limits)(allRecords.sort((a, b) => b.date.localeCompare(a.date)), 60, 'records', 'docs/decisions/');
  for (const r of allRecords.slice(60)) cuts.delete(resolve(r.path)); // not on the page: its cut is not the page's to say
  return decisions;
}

// The files of epics/sweeps/: the 30 newest reports with their attachments, 30 other files.
function swept(limits = {}) {
  const bound = bounded(limits);
  // Only a report is a run: a file named by its date, or ux- / chaos- / code- / regression- and a date, nothing after.
  // Another file of that folder is an attachment of the report whose name it starts with; with none, it is listed apart.
  const sweeps = resolve('epics/sweeps'); const filed = (p) => ({ name: basename(p, '.md'), path: relative(root, p), text: read(p) ?? '', cut: cutOf(p) });
  const sweepFiles = walk(sweeps).filter((p) => /\.md$/.test(p) && dirname(p) === sweeps); const isReport = (p) => /^(ux-|chaos-|code-|regression-)?\d{4}-\d{2}-\d{2}$/.test(basename(p, '.md'));
  // the newest reports are chosen by their name, before any text is read
  const reports = bound(sweepFiles.filter(isReport).map((p) => ({ p, name: basename(p, '.md'), date: basename(p, '.md').match(DAY)[0] })).sort((a, b) => (b.date + b.name).localeCompare(a.date + a.name)), 30, 'reports', 'epics/sweeps/').map(({ p, name, date }) => {
    const file = filed(p);
    const kind = name.startsWith('ux-') ? 'UX sweep' : name.startsWith('chaos-') ? 'Chaos sweep' : name.startsWith('code-') ? 'Code sweep' : name.startsWith('regression-') ? 'Regression' : 'Sweep';
    // the verdict is its line, or nothing: never the beginning of a paragraph
    return { ...file, kind, date, verdict: (file.text.match(/\*\*Verdict:?\*\*:?[ \t]*(.*)$/m)?.[1] ?? '').replace(/<!--.*?-->/g, '').trim().slice(0, 240), attachments: [] };
  });
  // attached: <report>-<something that is not only digits> (2026-11-19-2 is a second run's notes, not an annex of 2026-11-19)
  const reportOf = (p, list) => list.find((name) => basename(p, '.md').startsWith(`${name}-`) && !/^\d+$/.test(basename(p, '.md').slice(name.length + 1)));
  const loose = sweepFiles.filter((p) => !isReport(p)).sort(); const names = sweepFiles.filter(isReport).map((p) => basename(p, '.md'));
  for (const p of loose) reports.find((r) => r.name === reportOf(p, names))?.attachments.push(filed(p));
  const otherFiles = bound(loose.filter((p) => !reportOf(p, names)), 30, 'otherFiles', 'epics/sweeps/').map(filed);
  return { reports, otherFiles };
}
// every file of epics/sweeps/ a page lists, the reports first: the order in which a built page carries their texts
const sweepTexts = (d) => [...d.reports, ...d.reports.flatMap((r) => r.attachments), ...d.otherFiles];

/**
 * What a page carries of a text that is a whole file — a lasting record, a report, an attachment, another file of epics/sweeps/.
 * Served: none, the panel fetches it when it opens (GET /detail). Built: newest first, each cut at SNAPSHOT.chars, those that fit in
 * SNAPSHOT.records characters of records and SNAPSHOT.sweeps of the others; one that does not fit is listed, and its panel says where its text is.
 */
function carried(data, mode) {
  for (const r of data.decisions) r.first = firstLine(r.text);
  for (const [files, budget] of [[data.decisions, SNAPSHOT.records], [sweepTexts(data), SNAPSHOT.sweeps]]) {
    let left = mode === 'build' ? budget : -1;
    for (const f of files) {
      const text = f.text ?? ''; const kept = text.slice(0, SNAPSHOT.chars);
      if (kept.length > left) { delete f.text; delete f.cut; continue; }
      left -= kept.length; f.text = kept;
      if (kept.length < text.length) f.cut = { path: f.path, chars: f.cut?.chars ?? text.length, loaded: SNAPSHOT.chars };
    }
  }
  return data;
}

function collect(mode) {
  cuts.clear();
  const events = runs();
  const act = activity(events, answersRead().given);
  const { running, stale } = act;
  const layout = oldLayout();
  const part = backlogPart(layout ? nothing : fromProject, act, mode);
  const { limits, needs } = part;

  const decisions = lasting(limits);
  const { reports, otherFiles } = swept(limits);

  const ledger = walk(resolve('docs/code-ledger')).filter((p) => /\.md$/.test(p)).map((p) => {
    const text = read(p) ?? ''; const entries = [];
    for (const block of text.split(/^###\s+/m).slice(1)) {
      const head = block.split('\n')[0]; const m = head.match(/^(C-\d+)\s*·\s*([A-Za-z]+)\s*(?:·[^—]*)?—\s*(.+)$/);
      if (!m) continue;
      entries.push({ id: m[1], severity: m[2], what: m[3].trim(), text: block.split('\n').slice(1).join('\n').trim(), status: field(block, 'status').split(/[\s·—]/)[0] || 'open', where: field(block, 'where'), kind: field(block, 'kind').split(/[\s·]/)[0] });
    }
    return { area: basename(p, '.md'), path: relative(root, p), entries };
  });

  const lessonsText = read(resolve('docs/lessons.md')) ?? '';
  const lessons = lessonsText.split(/^##\s+/m).slice(1).map((b) => { const m = b.split('\n')[0].match(/^(L-\d+)\s*[·:—-]\s*(.+)$/); return m ? { id: m[1], rule: m[2].trim(), text: b.split('\n').slice(1).join('\n').trim(), status: field(b, 'status').split(/\s/)[0], scope: field(b, 'scope'), about: field(b, 'about').split(/\s/)[0], broken: field(b, 'last broken'), why: field(b, 'why') } : null; }).filter(Boolean);
  const inbox = tableRows(read(resolve('epics/lessons-inbox.md')) ?? '').filter((r) => /^\d{4}-\d{2}-\d{2}/.test(r[0] ?? '')).map((r) => ({ date: r[0], task: r[1], area: r[2], did: r[3], wanted: r[4], words: r[5] }));

  const packText = read(resolve('docs/regression.md')) ?? ''; let manifest = {};
  try { manifest = JSON.parse(readFileSync(resolve('tests/regression/manifest.json'), 'utf8')); } catch { /* none */ }
  const scenarios = [...packText.matchAll(/^##\s+(R-\d+)\s*[·:—-]\s*(.+)$/gm)].map((m) => ({ id: m[1], title: m[2].trim(), recorded: Boolean(manifest[m[1]]) }));

  const project = read(resolve('forge/project.md')) ?? '';
  const open = ledger.flatMap((a) => a.entries.filter((e) => e.status === 'open' && /^(critical|high)$/i.test(e.severity)).map((e) => `${a.area} ${e.id}`));
  if (open.length) needs.push({ what: `${open.length} Critical or High code finding(s) open: ${open.slice(0, 6).join(', ')}${open.length > 6 ? ', …' : ''}` });
  if (lessons.some((l) => l.status === 'proposed')) needs.push({ what: `${lessons.filter((l) => l.status === 'proposed').length} lesson(s) proposed and not yet accepted — /forge-improve` });
  if (inbox.length >= 5) needs.push({ what: `${inbox.length} corrections waiting in the lessons inbox — /forge-improve` });
  // a folder the board reads itself that is a link is not followed, and it is said: its lines would be missing without a word
  for (const d of ['docs/decisions', 'epics/sweeps', 'docs/code-ledger']) if (isLink(resolve(d))) needs.push({ what: `${d} is a link to somewhere else, not a folder: the board does not follow it, so nothing of it is shown here — replace the link by the folder` });
  // a cut file whose text is shown nowhere (it is only parsed): its last lines are missing from the page, so it is said here
  for (const c of cuts.values()) if (!c.said) needs.push({ what: `${c.path} is longer than the board loads (${c.chars.toLocaleString('en-US')} characters, the first ${c.loaded.toLocaleString('en-US')} are read): what its end holds is missing here` });
  for (const e of stale) needs.push({ what: `${e.agent} on ${e.task || '—'} was started ${e.ts.slice(0, 16).replace('T', ' ')} and never reported back` });

  return { generated: new Date().toISOString(), project: (project.match(/^name:\s*(.+)$/m)?.[1] ?? basename(root)).trim(), ...(layout && { layout }), ...part, decisions, running, events: events.slice(-200).reverse(), reports, otherFiles, ledger, lessons, inbox, scenarios };
}
// ------------------------------------------------------------------ the page
const CSS = `:root{--bg:#f6f5f1;--card:#fff;--fg:#1c1f24;--mute:#5f6670;--line:#dcd9d0;--accent:#a8501c;--soft:#f0ede4;--ok:#1d7a4c;--warn:#a86400;--bad:#b3261e;--info:#285ea8}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#14161a;--card:#1c1f24;--fg:#e8e6e0;--mute:#a0a6b0;--line:#30343b;--accent:#f0935a;--soft:#22262c;--ok:#6fcf97;--warn:#e6b450;--bad:#f2867f;--info:#8ab4f0;color-scheme:dark}}
:root[data-theme=dark]{--bg:#14161a;--card:#1c1f24;--fg:#e8e6e0;--mute:#a0a6b0;--line:#30343b;--accent:#f0935a;--soft:#22262c;--ok:#6fcf97;--warn:#e6b450;--bad:#f2867f;--info:#8ab4f0;color-scheme:dark}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
header{position:sticky;top:0;z-index:5;background:var(--bg);border-bottom:1px solid var(--line);padding:10px max(16px,env(safe-area-inset-right)) 0 max(16px,env(safe-area-inset-left))}
h1{font-size:1.15rem;margin:0;display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}h1 small{font-weight:400;color:var(--mute);font-size:.8rem}
nav{display:flex;gap:4px;margin-top:8px;overflow-x:auto}nav button{font:inherit;background:none;border:0;border-bottom:3px solid transparent;color:var(--mute);padding:8px 12px;cursor:pointer;white-space:nowrap;min-height:44px}
nav button[aria-selected=true]{color:var(--fg);border-color:var(--accent);font-weight:600}nav button:focus-visible,.cardbtn:focus-visible,.x:focus-visible,.q button:focus-visible,.q textarea:focus-visible,.say button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
main{padding:16px max(16px,env(safe-area-inset-right)) 48px max(16px,env(safe-area-inset-left))}
.needs{background:var(--card);border:1px solid var(--line);border-left:4px solid var(--warn);border-radius:10px;padding:10px 14px;margin-bottom:16px;overflow-wrap:anywhere}.needs h2{font-size:.95rem;margin:0 0 4px}.needs ul{margin:0;padding-left:18px}
.cols{display:grid;grid-template-columns:repeat(5,minmax(220px,1fr));gap:12px;overflow-x:auto;align-items:start}
.col{background:var(--soft);border-radius:12px;padding:10px;min-width:0}.col h2{font-size:.78rem;text-transform:uppercase;letter-spacing:.06em;color:var(--mute);margin:0 0 8px;display:flex;justify-content:space-between}
.cardbtn{display:block;width:100%;text-align:left;font:inherit;color:inherit;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px;margin-bottom:8px;cursor:pointer}
.cardbtn b{display:block;overflow-wrap:anywhere}.meta{color:var(--mute);font-size:.8rem;display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;align-items:center}
.tag{font-size:.72rem;border-radius:99px;padding:1px 8px;border:1px solid var(--line);color:var(--mute);white-space:nowrap}.tag.run{color:var(--info);border-color:var(--info)}.tag.gov,.tag.bad{color:var(--bad);border-color:var(--bad)}.tag.ok{color:var(--ok);border-color:var(--ok)}.tag.warn{color:var(--warn);border-color:var(--warn)}
.dot{width:8px;height:8px;border-radius:50%;background:var(--info);display:inline-block;animation:p 1.4s infinite}@keyframes p{50%{opacity:.3}}@media (prefers-reduced-motion:reduce){.dot{animation:none}}
.empty{color:var(--mute);font-size:.85rem;padding:6px 2px}.mute{color:var(--mute)}td.nw{white-space:nowrap;overflow-wrap:normal}td.tg{overflow-wrap:normal}td .linkbtn{text-align:left;overflow-wrap:anywhere}
.cut{border:1px dashed var(--warn);border-radius:8px;padding:8px 12px;margin:12px 0 0;font-size:.88rem;overflow-wrap:anywhere}.box>.cut{margin:0 14px 12px;padding:8px 12px;color:inherit}.box>p.filter{padding:8px 0 0;align-items:center}.box>p.meta{padding:6px 0 0}
table{border-collapse:collapse;width:100%;font-size:.88rem}th,td{text-align:left;padding:7px 10px;border-bottom:1px solid var(--line);vertical-align:top;overflow-wrap:anywhere}th{color:var(--mute);font-size:.72rem;text-transform:uppercase;letter-spacing:.05em}
.box{background:var(--card);border:1px solid var(--line);border-radius:12px;overflow-x:auto;margin-bottom:16px}.box>h2{font-size:1rem;margin:0;padding:12px 14px 4px}.box>p{margin:0;padding:0 14px 10px;color:var(--mute);font-size:.85rem}
aside{position:fixed;inset:0 0 0 auto;width:min(760px,100%);background:var(--card);border-left:1px solid var(--line);z-index:10;overflow-y:auto;padding:16px max(16px,env(safe-area-inset-right)) 40px 18px;box-shadow:-8px 0 30px rgba(0,0,0,.18)}
aside{overflow-wrap:anywhere}aside h2{margin:0 40px 6px 0;font-size:1.15rem}.x{position:absolute;top:10px;right:12px;font:inherit;font-size:1.2rem;background:none;border:1px solid var(--line);border-radius:8px;color:var(--fg);width:44px;height:44px;cursor:pointer}
.tabs{display:flex;gap:6px;margin:12px 0;flex-wrap:wrap}.tabs button{font:inherit;font-size:.85rem;background:var(--soft);color:var(--fg);border:1px solid var(--line);border-radius:8px;padding:6px 10px;cursor:pointer;min-height:36px}.tabs button[aria-pressed=true]{background:var(--accent);color:var(--bg);border-color:var(--accent)}
.md h1,.md h2,.md h3{font-size:1rem;margin:16px 0 4px}.md p{margin:0 0 8px}.md ul{margin:0 0 8px;padding-left:20px}.md pre{background:var(--soft);padding:10px;border-radius:8px;overflow-x:auto;font-size:.82rem}.md code{background:var(--soft);border-radius:4px;padding:0 4px;font-size:.88em}.md table{margin:0 0 10px}.md blockquote{margin:0 0 8px;padding-left:10px;border-left:3px solid var(--line);color:var(--mute)}
.tl{list-style:none;margin:0;padding:0}.tl li{padding:6px 14px;border-bottom:1px solid var(--line);font-size:.88rem;display:flex;gap:10px;flex-wrap:wrap}.tl time{color:var(--mute);font-variant-numeric:tabular-nums;white-space:nowrap}
tr[data-open]{cursor:pointer}tr[data-open]:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}tr[data-open]:hover td{background:var(--soft)}.filter{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}.filter button,.linkbtn{font:inherit;font-size:.82rem;background:var(--card);color:var(--fg);border:1px solid var(--line);border-radius:99px;padding:4px 12px;cursor:pointer;min-height:32px}.filter button[aria-pressed=true]{background:var(--accent);color:var(--bg);border-color:var(--accent)}
.search{font:inherit;width:calc(100% - 28px);max-width:420px;padding:9px 12px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--fg);margin:0 14px 12px}.sum{background:var(--soft);border-radius:10px;padding:10px 14px;margin:12px 0}.sum h3{font-size:.78rem;text-transform:uppercase;letter-spacing:.05em;color:var(--mute);margin:8px 0 2px}.sum h3:first-child{margin-top:0}.sum ul{margin:0;padding-left:18px}.sum p{margin:0}
.q{margin:4px 0 12px;overflow-wrap:anywhere;max-width:720px}.q p{margin:0 0 8px}.qo,.qf{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 8px}.qf label{flex:0 0 100%;font-size:.85rem;color:var(--mute)}
.q button{font:inherit;text-align:left;background:var(--card);color:var(--fg);border:1px solid var(--mute);border-radius:8px;padding:8px 16px;min-height:44px;max-width:100%;cursor:pointer}.q button[type=submit]{background:var(--accent);color:var(--bg);border-color:var(--accent)}
.q button:disabled{border-style:dashed;color:var(--mute);cursor:default}.qf{align-items:flex-end}.qf textarea{font:inherit;display:block;flex:1 1 220px;min-width:0;min-height:44px;max-height:40vh;overflow-y:auto;resize:vertical;padding:8px 12px;border:1px solid var(--mute);border-radius:8px;background:var(--card);color:var(--fg)}.qf button[type=submit]{margin-left:auto}
.qf textarea[aria-invalid=true]{border:2px solid var(--bad);padding:7px 11px}.q[aria-busy=true] button{opacity:.6;cursor:progress}.q[aria-busy=true]::after{content:"Sending…";color:var(--mute);font-size:.85rem}.q .qe{color:var(--bad)}.q .qn{color:var(--mute);font-size:.85rem}.needs li:has(.q){list-style:none;margin-left:-18px}
.wait{display:block;margin-top:4px;font-size:.8rem;color:var(--mute);overflow-wrap:anywhere}.col>.wait{margin:0 2px 8px}.sum{overflow-wrap:anywhere}.tag.name{white-space:normal;overflow-wrap:anywhere}.col>.cut{margin:0 0 8px}.more{margin-bottom:8px}.fix code{background:var(--soft);border-radius:4px;padding:0 4px}
.pick{display:none;gap:8px;align-items:center;margin:0 0 12px;font-size:.85rem;color:var(--mute)}.pick select{font:inherit;font-size:1rem;flex:1 1 auto;min-width:0;max-width:100%;min-height:44px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--fg)}.pick select:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.wait.warn{color:var(--warn)}.fix{display:block;color:var(--mute);font-size:.88rem}.needs p{margin:0}
.more{display:block;width:100%;font:inherit;font-size:.85rem;color:var(--fg);background:none;border:1px dashed var(--mute);border-radius:10px;padding:8px 10px;min-height:44px;cursor:pointer}.more:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.filter+.filter{margin-top:-4px}
.demo{background:var(--soft);border:1px dashed var(--mute);border-radius:10px;padding:8px 14px;margin:0 0 16px}
.say{position:fixed;left:16px;right:16px;bottom:16px;z-index:20;margin:0 auto;max-width:640px;background:var(--fg);color:var(--bg);border-radius:10px;padding:8px 8px 8px 16px;display:flex;gap:12px;align-items:center;justify-content:space-between;overflow-wrap:anywhere;box-shadow:0 6px 24px rgba(0,0,0,.3)}.say[hidden]{display:none}
.say button{font:inherit;font-size:1.2rem;flex:none;width:44px;height:44px;background:none;color:inherit;border:1px solid currentColor;border-radius:8px;cursor:pointer}
@media (max-width:900px){.cols{grid-template-columns:repeat(5,82vw)}#dec th{display:none}#dec tr{display:block;padding:6px 0;border-bottom:1px solid var(--line)}#dec tr[hidden]{display:none}#dec td{display:block;border:0;padding:1px 10px}#dec td:empty{display:none}td .linkbtn{min-height:44px}div.filter{flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px}div.filter button{flex:none;max-width:82vw;overflow-wrap:anywhere}div.filter button,.tabs button,.linkbtn{min-height:44px}div.filter.many{display:none}.pick{display:flex}}
div.filter.lots{display:none}.pick.lots{display:flex}`;

// Runs in the browser. No template literals here: this text sits inside one.
const JS = String.raw`
var D = window.__DATA__, view = 'board', panel = null, openFile = 'task.md', openReport = null, feat = '', area = '', q = '', unfolded = false, unfoldedPlanned = false;
var openGroups = {}, det = {}, older = null, olderBusy = false, olderErr = false, sig = '', drawn = 0, nextAt = {};
var drafts = {}, qerr = {}, sending = {}, gen = 0, lost = false, composing = false;
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function ago(ts){if(!ts)return '';var m=Math.round((Date.now()-Date.parse(ts))/60000);if(m<1)return 'just now';if(m<60)return m+' min';var h=Math.round(m/60);return h<48?h+' h':Math.round(h/24)+' d';}
function hhmm(ts){return ts?ts.slice(0,16).replace('T',' '):'';}
function inline(s){return esc(s).replace(/\x60([^\x60]+)\x60/g,'<code>$1</code>').replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>');}
function by(list,id){return list.filter(function(x){return x.id===id;})[0];}
function md(text){ if(!text) return '<p class="empty">Nothing in this file.</p>';
  var out=[], lines=text.replace(/<!--[\s\S]*?-->/g,'').split('\n'), i=0;
  while(i<lines.length){ var l=lines[i];
    if(/^\x60\x60\x60/.test(l)){var b=[];i++;while(i<lines.length&&!/^\x60\x60\x60/.test(lines[i])){b.push(lines[i]);i++;}i++;out.push('<pre>'+esc(b.join('\n'))+'</pre>');continue;}
    if(/^\|/.test(l)){var rows=[];while(i<lines.length&&/^\|/.test(lines[i])){rows.push(lines[i]);i++;}
      var h='<table>';rows.forEach(function(r,k){if(/^\|[-\s|:]+\|$/.test(r))return;var c=r.split(/(?<!\\)\|/).slice(1,-1);h+='<tr>'+c.map(function(x){return (k===0?'<th>':'<td>')+inline(x.trim())+(k===0?'</th>':'</td>');}).join('')+'</tr>';});out.push(h+'</table>');continue;}
    var m=l.match(/^(#{1,4})\s+(.*)$/); if(m){out.push('<h'+Math.min(m[1].length+1,4)+'>'+inline(m[2])+'</h'+Math.min(m[1].length+1,4)+'>');i++;continue;}
    if(/^\s*([-*]|\d+\.)\s+/.test(l)){var it=[];while(i<lines.length&&/^\s*([-*]|\d+\.)\s+/.test(lines[i])){it.push('<li>'+inline(lines[i].replace(/^\s*([-*]|\d+\.)\s+/,''))+'</li>');i++;}out.push('<ul>'+it.join('')+'</ul>');continue;}
    if(/^>/.test(l)){out.push('<blockquote>'+inline(l.replace(/^>\s?/,''))+'</blockquote>');i++;continue;}
    if(l.trim())out.push('<p>'+inline(l)+'</p>'); i++; }
  return out.join(''); }
function num(n){return String(n).replace(/\B(?=(\d{3})+$)/g,',');}
// said after a text that was cut: outside the text itself, which may end inside a code block or a table
function cutNote(c){return c?'<p class="cut">Cut here: the board loads the first '+num(c.loaded)+' characters of <code>'+esc(c.path)+'</code>, which has '+num(c.chars)+'. The rest is in the file.</p>':'';}
// a list the board does not load whole says so: how many of how many, and where the others are
function moreNote(l,what){return l?'<p class="cut">Showing the '+num(l.shown)+' newest of '+num(l.total)+' '+what+' — the others are in <code>'+esc(l.where)+'</code>.</p>':'';}
// a task with no title of its own takes its id as title: the id is then not written a second time next to it
function idOf(t){return t.title===t.id?'':'<span>'+esc(t.id)+'</span>';}
function plural(n,one,many){return n+' '+(n===1?one:many);}
function open(kind,id,label){return '<button class="linkbtn" data-open="'+kind+':'+esc(id)+'">'+esc(label||id)+'</button>';}
// a task by its name, <feature>/<task-id> — or, for a line of the run log, by its id alone when one task only has it
function taskOf(x){return D.tasks.filter(function(t){return t.name===x||(!t.twin&&t.id===x);})[0];}
function queued(name){return D.queue.filter(function(e){return e.task===name;})[0];}
function tagsOf(t){return (t.ceremony?'<span class="tag'+(t.ceremony==='governed'?' gov':'')+'">'+esc(t.ceremony)+'</span>':'')+t.areas.map(function(a){return '<span class="tag">'+esc(a)+'</span>';}).join('');}
// what a planned task waits for, in the words of backlog.mjs next
function waitOf(t){ if(t.status!=='planned') return '';
  if(t.cycle) return '<span class="wait warn">waits for ever: '+esc(t.cycle.join(' → '))+'</span>';
  if(t.waits.length) return '<span class="wait">waits for '+esc(t.waits.join(', '))+'</span>';
  if(t.unknown.length) return '<span class="wait warn">depends on '+esc(t.unknown.join(', '))+', which exists nowhere</span>';
  return ''; }
// the next that can start are numbered among the cards that are in Planned: one of them that asks a question sits in Waiting for you, and says "can start"
function nextTag(t){ return nextAt[t.name]?'<span class="tag ok">next · '+nextAt[t.name]+'</span>':t.next?'<span class="tag ok">can start</span>':''; }
function card(t){ var run=t.agents.map(function(a){return '<span class="tag run"><span class="dot"></span> '+esc(a.agent)+' · '+ago(a.since)+'</span>';}).join('');
  return '<button class="cardbtn" data-open="task:'+esc(t.name)+'"><b>'+esc(t.title)+'</b><span class="meta">'+idOf(t)+'<span>'+esc(t.feature)+'</span>'+nextTag(t)+(t.status==='done'?'<span class="tag warn">done, not closed</span>':'')+(t.problems.length?'<span class="tag warn">to put right</span>':'')+tagsOf(t)+(t.criteria?'<span class="tag">'+plural(t.criteria,'criterion','criteria')+'</span>':'')+(t.rounds?'<span class="tag">round '+t.rounds+'</span>':'')+run+(t.questions.length?'<span class="tag warn">asks you</span>':'')+'</span>'+waitOf(t)+'</button>'; }
// a closed task: the sentence of what shipped, its date, its name, the commit that closed it — as backlog.mjs archive says it
function closedCard(s){ var e=queued(s.name);
  return '<button class="cardbtn" data-open="shipped:'+esc(s.name)+'"><b>'+esc(s.shipped||'(unreadable first line)')+'</b><span class="meta"><span>'+(esc(s.date)||'no date')+'</span><span>'+esc(s.name)+'</span>'+(s.commit?'<span>'+esc(s.where)+'</span>':'')+(e?'<span class="tag'+(e.judged==='no'?' warn':' ok')+'">judged: '+esc(e.judged)+'</span>':'')+'</span>'+(s.commit?'':'<span class="wait">'+esc(s.where)+'</span>')+'</button>'; }
// A waiting question as a form: one button per option, and always a text field (it grows; Enter is a new line there). w says where it stands (n: Needs you, p: the panel).
// A page that is not served (build, the artifact) cannot record an answer: the options are shown disabled and it says so.
// what asks and is not a task folder: a sweep, a pull request, a lesson — one card per subject, its questions in a panel
function subjectCard(x){ return '<button class="cardbtn" data-open="subject:'+esc(x.id)+'"><b>'+esc(x.id)+'</b><span class="meta"><span class="tag">not a task</span><span class="tag warn">'+plural(x.questions.length,'question','questions')+'</span><span>'+ago(x.questions[0].since)+'</span></span></button>'; }
function qform(x,w){ var k=w+'-'+esc(x.id), live=window.__LIVE__, er=qerr[x.id];
  var h='<form class="q" data-q="'+esc(x.id)+'" data-w="'+w+'" aria-labelledby="qt-'+k+'"'+(sending[x.id]?' aria-busy="true"':'')+' novalidate><p id="qt-'+k+'">'+(w==='n'?'<b>'+esc(x.task||'Forge')+'</b> asks: ':'')+esc(x.text||'a question is waiting')+(x.since?' <span class="meta" style="display:inline">· '+ago(x.since)+'</span>':'')+'</p>';
  if(x.options.length) h+='<div class="qo" role="group" aria-label="Options">'+x.options.map(function(o){return '<button type="button" data-choice="'+esc(o)+'"'+(live?'':' disabled')+'>'+esc(o)+'</button>';}).join('')+'</div>';
  if(!live) return h+'<p class="qn">This page cannot record an answer: answer on the local page (<code>board.mjs serve</code>) or in your agent.</p></form>';
  h+='<div class="qf"><label for="qi-'+k+'">'+(x.options.length?'Other, or not sure — say it in your words':'Your answer')+'</label><textarea id="qi-'+k+'" rows="1" autocomplete="off" data-draft="'+esc(x.id)+'" aria-describedby="qh-'+k+(er?' qe-'+k:'')+'"'+(er&&er.field?' aria-invalid="true"':'')+'>\n'+esc(drafts[x.id]||'')+'</textarea><button type="submit">Send</button></div>';
  h+='<p class="qn" id="qh-'+k+'">Enter makes a new line. Send, or Ctrl+Enter (Cmd+Enter on a Mac), sends the answer.</p>';
  if(er) h+='<p class="qe" id="qe-'+k+'"'+(er.fresh?' role="alert"':'')+'>'+esc(er.text)+'</p>';
  return h+'</form>'; }
// the message sits over the bottom of the page: while it shows, the page gets that much room under its last line
var sayPad=''; // the room the message at the bottom takes: the open panel ends above it too
function say(t){ var b=document.getElementById('say'); b.hidden=!t; document.getElementById('saytext').textContent=t; document.getElementById('main').style.paddingBottom=t?(b.offsetHeight+32)+'px':''; sayPad=t?(b.offsetHeight+40)+'px':''; var as=document.querySelector('aside'); if(as) as.style.paddingBottom=sayPad; }
function fit(t){ t.style.height='auto'; t.style.height=(t.scrollHeight+2)+'px'; }
function forms(id,fn){ [].forEach.call(document.querySelectorAll('form.q'),function(f){ if(f.dataset.q===id) fn(f); }); }
function focusForm(id,w,choice){ var hit=null; [].forEach.call(document.querySelectorAll('form.q'),function(f){ if(f.dataset.q!==id||f.dataset.w!==w) return; [].forEach.call(f.querySelectorAll('button[data-choice]'),function(b){ if(b.dataset.choice===choice) hit=b; }); hit=hit||f.querySelector('textarea'); }); if(hit) hit.focus(); return hit; }
// after a form has left: the next question where the human was, else the panel's close button or the current tab — never the page body
function focusNext(w){ var a=document.querySelector('aside'), el=(w==='p'&&a?a:document).querySelector('form.q button:not([disabled]),form.q textarea'); el=el||(w==='p'&&a?a.querySelector('.x'):document.querySelector('#nav [aria-selected=true]')); if(el) el.focus(); }
// field: the text itself is what is wrong (the field is marked) · net: the server was not reached (the message leaves when it is back)
function failed(id,w,choice,text,net){ qerr[id]={text:text,fresh:true,net:!!net,field:!net&&choice===undefined}; render(); focusForm(id,w,choice); }
function post(id,w,body){ if(sending[id]) return; sending[id]=true; gen++; forms(id,function(f){ f.setAttribute('aria-busy','true'); });
  fetch('answer',{method:'POST',headers:{'Content-Type':'application/json','X-Board-Token':window.__TOKEN__||''},body:JSON.stringify(body)})
    .then(function(r){ return r.text().then(function(t){ var j; try{ j=JSON.parse(t)||{}; }catch(e){ j={unread:true}; } return {status:r.status,j:j}; }); })
    .then(function(x){ delete sending[id]; gen++; lost=false; var j=x.j; if(j.data) D=j.data;
      if(x.status===200&&j.recorded){ var a=j.recorded.choice!==undefined?j.recorded.choice:j.recorded.text; delete drafts[id]; delete qerr[id];
        say('Recorded for '+(j.recorded.task||'Forge')+': '+(a.length>120?a.slice(0,120)+'…':a)+(j.demo?' — this is a demo: kept in memory, nothing was written.':' — your agent reads it at its next Forge command.')); render(); focusNext(w); }
      else if((x.status===409||x.status===404)&&!j.unread){ delete drafts[id]; delete qerr[id]; say(j.error||'This question is no longer waiting. Nothing was recorded.'); render(); focusNext(w); }
      else failed(id,w,body.choice,j.error||('The board answered with an error ('+x.status+'): the answer may not have been recorded. Check with board.mjs answers.')); })
    .catch(function(){ delete sending[id]; gen++; failed(id,w,body.choice,'The board did not answer — is board.mjs serve still running? Nothing was recorded.',true); }); }
// What a panel shows beyond its card. On the served page it is fetched when the panel opens, and again at each re-read while it
// stays open; a page that cannot fetch (build, the artifact) carries a bounded part of it and says what it does not carry.
function need(kind,name){ if(!window.__LIVE__) return; var k=kind+':'+name, d=det[k]||(det[k]={}); if(d.busy) return; d.busy=true;
  var done=function(state,v){ d.busy=false; var was=d.state+JSON.stringify(d.v); if(state==='ok'||state==='gone'){ d.state=state; d.v=v; } else if(!d.v) d.state='err';
    if(was!==d.state+JSON.stringify(d.v)&&(panel&&(panel.kind+':'+panel.id===k||panel.kind+':'+panel.name===k||kind==='shipped'&&panel.kind==='task'&&panel.name===name||kind==='record'&&panel.kind==='decision'&&panel.id===name)||kind==='report'&&openReport===name)) render(); };
  fetch('detail?'+kind+'='+encodeURIComponent(name)).then(function(r){ return r.json().then(function(j){ done(r.status===200?'ok':r.status===404?'gone':'err',r.status===200?j:null); }); }).catch(function(){ done('err'); }); }
// the closed tasks beyond the most recent: fetched when they are unfolded or a feature is chosen (its closed tasks may all be older),
// again at each re-read while that lasts, and forgotten when it ends — so Shipped follows the project like the rest of the page
function loadOlder(){ if(!window.__LIVE__||olderBusy) return; olderBusy=true;
  fetch('archive.json').then(function(r){ return r.json(); }).then(function(j){ olderBusy=false; if(!j||!j.entries) throw 0; var first=older===null, same=!olderErr&&JSON.stringify(older)===JSON.stringify(j.entries); olderErr=false; older=j.entries; if(!same){ render(); if(first) showFold(); } }).catch(function(){ olderBusy=false; var was=olderErr; olderErr=true; if(!was) render(); }); }
// the fold button that has the focus is brought back in view (the header covers the top of the screen): after a fold or an unfold,
// and when the older closed tasks it asked for arrive and move it
function showFold(){ var b=document.activeElement, hd=document.querySelector('header'); if(!b||!b.dataset||!b.dataset.fold||!b.getBoundingClientRect) return; var r=b.getBoundingClientRect(); if(r.top<(hd?hd.offsetHeight:0)||r.bottom>window.innerHeight) b.scrollIntoView({block:'center'}); }
function refresh(){ if(panel&&(panel.kind==='task'||panel.kind==='shipped')) need(panel.kind,panel.name||panel.id); if(panel&&panel.kind==='decision') need('record',panel.id); if(openReport) need('report',openReport); if(unfolded||feat) loadOlder(); else older=null; }
// What a re-read brought. The page is drawn again only when it differs from what is shown: a text being selected, a column swiped
// sideways, a list scrolled stay as they are. The durations ("3 min") move once a minute, and never under a selection.
function sigOf(d){ var g=d.generated; d.generated=''; var x=JSON.stringify(d); d.generated=g; return x; }
function selecting(){ return !!(window.getSelection&&String(window.getSelection())); }
function took(d){ var x=sigOf(d), same=x===sig; D=d; if(same&&(Date.now()-drawn<60000||selecting())){ head(); return false; } render(); return true; }
function head(){ document.getElementById('gen').textContent=D.project+' · as of '+hhmm(D.generated)+' UTC'+(window.__LIVE__?(lost?' · not updating: board.mjs serve does not answer':' · live'):''); }
// the commands in what puts a finding right, set apart from the words around them
function fixOf(x){ var re=/node forge\/\S+\.mjs(?: (?:"[^"]*"|(?:'[^']*'|\\')+|[^\s—,;:)]+))*|git mv (?:"[^"]*"|\S+) (?:"[^"]*"|\S+)/g, out='', at=0, m; while((m=re.exec(x))){ out+=esc(x.slice(at,m.index))+'<code>'+esc(m[0])+'</code>'; at=m.index+m[0].length; } return out+esc(x.slice(at)); }
function waitNote(state,what){ return state==='err'?'<p class="cut" role="status">The board did not answer — is <code>board.mjs serve</code> still running? '+what+' could not be loaded; it is tried again every 5 seconds.</p>':'<p class="empty" role="status">Loading '+what.toLowerCase()+'…</p>'; }
// The text of a whole file — a lasting record, a report, an attachment, another file of epics/sweeps/. The served page fetches it when
// it opens; a page that cannot fetch carries the newest up to a bound, and says of another where its text is.
function fileText(kind,f){ if(f.text!==undefined) return '<div class="md">'+md(f.text)+'</div>'+cutNote(f.cut);
  if(!window.__LIVE__) return '<p class="cut">This page is a snapshot: of the '+(kind==='record'?'lasting records':'reports and their files')+' it carries those that fit in '+num(kind==='record'?D.snapshot.records:D.snapshot.sweeps)+' characters, newest first. This one is not among them: its text is in <code>'+esc(f.path)+'</code>, and on the local page (<code>board.mjs serve</code>).</p>';
  var d=det[kind+':'+(kind==='record'?f.id:f.name)]||{};
  if(d.state==='gone') return '<p class="cut" role="status"><code>'+esc(f.path)+'</code> is no longer there: it was renamed or removed.</p>';
  return d.v?'<div class="md">'+md(d.v.text)+'</div>'+cutNote(d.v.cut):waitNote(d.state,'The text of this file'); }
// a row that opens something: reached by Tab, opened by Enter or Space, and named for a screen reader by what it opens
function row(key,name,more){ return '<tr tabindex="0" '+(more||'')+'data-open="'+esc(key)+'" aria-label="Open '+esc(name)+'">'; }
function needLine(n){ return n.question?qform(n.question,'n'):esc(n.what)+(n.since?' <span class="meta" style="display:inline">· '+ago(n.since)+'</span>':'')+(n.fix?'<span class="fix">→ '+fixOf(n.fix)+'</span>':''); }
// One filter: a row of buttons; past 8 choices, a list to choose from on a narrow screen (the row would be many screens wide); past 20, at every width
function chooser(kind,what,all,opts,cur){ var many=opts.length>8, lots=opts.length>20?' lots':'';
  var h='<div class="filter'+(many?' many':'')+lots+'" role="group" aria-label="Filter by '+what+'"><button data-'+kind+'="" aria-pressed="'+(cur==='')+'">'+all+'</button>'+opts.map(function(o){return '<button data-'+kind+'="'+esc(o[0])+'" aria-pressed="'+(cur===o[0])+'">'+esc(o[1])+'</button>';}).join('')+'</div>';
  if(many) h+='<label class="pick'+lots+'"><span>'+what.charAt(0).toUpperCase()+what.slice(1)+'</span><select data-pick="'+kind+'"><option value="">'+all+'</option>'+opts.map(function(o){return '<option value="'+esc(o[0])+'"'+(cur===o[0]?' selected':'')+'>'+esc(o[1])+'</option>';}).join('')+'</select></label>';
  return h; }
function board(){ var cols=[['planned','Planned'],['building','Being built'],['judging','Being judged'],['you','Waiting for you'],['done','Shipped']];
  var h=''; if(D.layout) h+='<section class="needs"><h2>This project is in an older layout</h2><p>'+inline(D.layout.message)+'</p></section>';
  if(D.needs.length){h+='<section class="needs"><h2>Needs you</h2><ul>'+D.needs.map(function(n){return '<li>'+needLine(n)+'</li>';}).join('')+'</ul></section>';}
  if(D.layout) return h;
  var names=[], areas=areasOf(D.tasks); D.tasks.forEach(function(t){if(names.indexOf(t.feature)<0)names.push(t.feature);});
  // a feature whose tasks are all closed is still offered: Shipped holds what it shipped
  (D.closedFeatures||[]).forEach(function(n){if(names.indexOf(n)<0)names.push(n);});
  // a filter whose feature or area has left the backlog is dropped, not kept on a list that shows nothing
  var left=[feat&&names.indexOf(feat)<0?feat:'',area&&areas.indexOf(area)<0?area:''].filter(Boolean);
  if(left.length){ if(left[0]===feat) feat=''; if(left.indexOf(area)>=0) area=''; say('"'+left.join('", "')+'" is no longer in the backlog: that filter was dropped.'); }
  if(names.length>1) h+=chooser('feat','feature','All features',names.map(function(n){var f=by(D.features,n);return [n,f?f.title:n];}),feat);
  if(areas.length) h+=chooser('area','area','All areas',areas.map(function(a){return [a,a];}),area);
  h+='<div class="cols">'+cols.map(function(c){ var list=D.tasks.filter(function(t){return t.column===c[0]&&(!feat||t.feature===feat)&&(!area||t.areas.indexOf(area)>=0);});
    var body='', n=list.length;
    if(c[0]==='planned'){ list.sort(function(a,b){return a.order-b.order;});
      // folded like Shipped, past 12 cards: the next that can start and the tasks that wait or have something to put right stay; the others that can start unfold
      var rest=list.length>12?list.filter(function(t){return t.order===10&&!t.problems.length;}):[], fold=rest.length?'<button class="more" data-fold="planned" aria-expanded="'+unfoldedPlanned+'">'+(unfoldedPlanned?'Show fewer':'Show the '+num(rest.length)+' others')+'</button>':'';
      body=(unfoldedPlanned?fold:'')+list.filter(function(t){return unfoldedPlanned||rest.indexOf(t)<0;}).map(card).join('')+fold; }
    else body=list.map(card).join('');
    if(c[0]==='you'&&!feat&&!area){ n+=D.subjects.length; body+=D.subjects.map(subjectCard).join(''); }
    if(c[0]==='done'){ var all=window.__LIVE__&&older?older:D.shipped, mine=all.filter(function(s){return !feat||s.feature===feat;}), partial=window.__LIVE__&&!older&&D.shippedTotal>D.shipped.length;
      if(D.earlier&&!feat&&!area) body+='<span class="wait">Closed before the three folders: <code>'+esc(D.earlier)+'</code></span>';
      // git that did not answer is said on each card: it is not a main branch that was not found (the sentence is written here, never carried in the data)
      if(D.shippedTotal&&D.mainBranch===null&&!area&&!all.some(function(s){return s.where.indexOf('git did not answer')>=0;})) body+='<span class="wait">main branch: '+esc(${JSON.stringify(NO_MAIN)})+'</span>';
      // a closed task keeps no area: under an area filter the column shows the open tasks only, and says so
      if(area){ if(D.shippedTotal) body+='<p class="empty">A closed task keeps no area: none is shown under this filter.</p>'; }
      // have: how many unfolding will show — every closed task on the served page (fetched then), what the page carries otherwise
      else { var have=partial&&!feat?D.shippedTotal:mine.length, sh=unfolded?mine:mine.slice(0,12), waits=(unfolded||feat)&&partial; n+=feat?mine.length:D.shippedTotal;
        var foldS=have>12&&!(feat&&partial)?'<button class="more" data-fold="shipped" aria-expanded="'+unfolded+'">'+(waits?'Fold':unfolded?'Show the 12 most recent only':'Show the '+num(have-12)+' older')+'</button>':'';
        body+=(unfolded&&!waits?foldS:'')+sh.map(closedCard).join('');
        if(waits) body+=waitNote(olderErr?'err':'','The older closed tasks');
        else if((unfolded||feat)&&D.limits.closed) body+=moreNote(D.limits.closed,'closed tasks'); // a built page: a chosen feature may have closed tasks it does not carry
        body+=foldS; } }
    return '<section class="col" data-col="'+c[0]+'"><h2><span>'+c[1]+'</span><span>'+n+'</span></h2>'+(body||'<p class="empty">Nothing here.</p>')+'</section>'; }).join('')+'</div>';
  if(!D.tasks.length&&!D.shippedTotal) h+='<p class="empty">No task yet. Run /forge with what you want: it appears here.</p>';
  return h; }
// the areas a view offers are those of what it shows — the tasks on the board, the ideas under Later: a filter never shows an empty view
function areasOf(list){ var a=[]; list.forEach(function(t){t.areas.forEach(function(x){if(a.indexOf(x)<0)a.push(x);});}); return a.sort(); }
function narrow(){ return !!(window.matchMedia&&window.matchMedia('(max-width:900px)').matches); }
function ideaOf(slug){return D.ideas.filter(function(i){return i.slug===slug;})[0];}
function waitsOf(i){return i.waits.map(function(w){return ideaOf(w)?open('idea',w,ideaOf(w).title):taskOf(w)?open('task',taskOf(w).name):(i.nowhere||[]).indexOf(w)>=0?'<span class="tag name warn">'+esc(w)+' — exists nowhere</span>':'<span class="tag name">'+esc(w)+'</span>';}).join(' ');}
function ideas(){ var areas=areasOf(D.ideas), last=null; if(areas.indexOf(area)<0) area='';
  var list=D.ideas.filter(function(i){return !area||i.areas.indexOf(area)>=0;});
  // on a narrow screen, past 12 ideas, a feature is its heading and how many it holds: a tap unfolds it. The feature of the idea that is open is unfolded.
  var folds=narrow()&&list.length>12, counts={}; list.forEach(function(i){counts[i.feature]=(counts[i.feature]||0)+1;});
  if(panel&&panel.kind==='idea'&&ideaOf(panel.id)) openGroups[ideaOf(panel.id).feature]=true;
  var h='<section class="box"><h2>Later'+(D.ideas.length?' — '+(D.limits.ideas?num(list.length)+' of '+num(D.limits.ideas.total):num(list.length)):'')+'</h2><p>What comes later: a title and a few lines each, in <code>epics/ideas/</code>, by feature, each with what it waits for. <code>/forge-plan</code> details one into a task: it then leaves this list and appears in Planned.</p>';
  if(areas.length) h+=chooser('area','area','All areas',areas.map(function(a){return [a,a];}),area);
  // one column, so that a phone shows a row as it is: the title, its first line, what it waits for, where it is
  h+=list.length?'<table>'+list.map(function(i){ var f=by(D.features,i.feature), name=f?f.title:i.feature||'No feature', shut=folds&&!openGroups[i.feature];
    var group=i.feature!==last?'<tr><th scope="colgroup">'+(folds?'<button class="more" data-group="'+esc(i.feature)+'" aria-expanded="'+!shut+'">'+esc(name)+' · '+counts[i.feature]+'</button>':esc(name))+'</th></tr>':''; last=i.feature;
    if(shut) return group;
    return group+row('idea:'+i.slug,i.title)+'<td><b>'+esc(i.title)+'</b>'+(i.first?'<div>'+inline(i.first)+'</div>':'')+(i.waits.length?'<div class="meta"><span>Waits for</span>'+waitsOf(i)+'</div>':'')+'<div class="meta">'+esc([i.slug,i.from&&'from '+i.from,i.date].filter(Boolean).join(' · '))+'</div></td></tr>';}).join('')+'</table>'+moreNote(D.limits.ideas,'items').replace('newest','first'):D.ideas.length?'<p class="empty">Nothing for later in this area.</p>':'<p>Nothing is noted for later — <code>backlog.mjs idea "&lt;title&gt;"</code> keeps one.</p>';
  return h+'</section>'; }
function agents(){ var h='<section class="box"><h2>Running now</h2>';
  h+=D.running.length?'<table><tr><th>Agent</th><th>Task</th><th>Since</th><th>Command</th><th>Note</th></tr>'+D.running.map(function(e){return (taskOf(e.task)?row('task:'+taskOf(e.task).name,'the task '+taskOf(e.task).name):'<tr>')+'<td><span class="dot"></span> '+esc(e.agent)+'</td><td>'+esc(e.task||'—')+'</td><td>'+ago(e.ts)+'</td><td>'+esc(e.command||'')+'</td><td>'+esc(e.text||'')+'</td></tr>';}).join('')+'</table>':'<p>No agent is running, or none was recorded.</p>';
  h+='</section><section class="box"><h2>What happened</h2><p>Each line is written by Forge when it starts an agent, gets it back, or asks you something.</p>';
  h+=D.events.length?'<ul class="tl">'+D.events.map(function(e){ var cls=e.event==='ask'?'warn':e.result==='fail'?'bad':e.result==='pass'?'ok':e.event==='start'?'run':''; return '<li><time>'+hhmm(e.ts)+'</time><span class="tag '+cls+'">'+esc(e.event)+(e.result?' · '+esc(e.result):'')+'</span><b>'+esc(e.agent||'')+'</b><span>'+esc(e.task||'')+'</span><span>'+esc(e.text||'')+'</span></li>'; }).join('')+'</ul>':'<p>Nothing recorded yet.</p>';
  return h+'</section>'; }
function decisions(){ var n=D.decisions.length;
  var h='<section class="box"><h2>Decisions'+(n?' — '+(D.limits.records?num(n)+' of '+plural(D.limits.records.total,'lasting record','lasting records'):plural(n,'lasting record','lasting records')):'')+'</h2><p>The lasting records: the files of <code>docs/decisions/</code>, each by its title, its date and its first line — the search reads those. What was decided when a task closed is kept with that task — open it under <b>Shipped</b>, on the board.</p>';
  if(!n) return h+'<p>No lasting record yet.</p></section>';
  h+=moreNote(D.limits.records,'lasting records')+partNote(D.decisions,'lasting records','docs/decisions/');
  h+='<input class="search" type="search" placeholder="Search the decisions" aria-label="Search the decisions" value="'+esc(q)+'" data-search="1">';
  h+='<table id="dec"><tr><th>Date</th><th>Record</th><th></th></tr>'+D.decisions.map(function(d){return row('decision:'+d.id,'the record '+d.title,'data-text="'+esc((d.title+' '+d.first+' '+d.date).toLowerCase())+'" ')+'<td class="nw">'+(esc(d.date)||'<span class="mute">no date</span>')+'</td><td>'+esc(d.title)+(d.first?'<div class="mute">'+inline(d.first)+'</div>':'')+'</td><td class="tg">'+(d.superseded?'<span class="tag warn">superseded</span>':'')+listed(d)+'</td></tr>';}).join('')+'</table><p class="empty" id="nomatch" role="status" hidden></p>';
  return h+'</section>'; }
// A page that cannot fetch says, above a list, how many of its lines carry their text; a line that is listed only is tagged.
function listed(f){ return !window.__LIVE__&&f.text===undefined?'<span class="tag">listed only</span>':''; }
function partNote(list,what,where){ var n=list.filter(function(f){return f.text!==undefined;}).length; return window.__LIVE__||n===list.length?'':'<p class="cut">This page is a snapshot: '+num(n)+' of the '+num(list.length)+' '+what+' carry their text here. The others are listed only — their text is in <code>'+where+'</code>, and on the local page (<code>board.mjs serve</code>).</p>'; }
function applySearch(){ var t=document.getElementById('dec'); if(!t) return; var w=q.toLowerCase().split(/\s+/).filter(Boolean); var shown=0; [].forEach.call(t.querySelectorAll('tr[data-text]'),function(r){ r.hidden=!w.every(function(x){return r.dataset.text.indexOf(x)>=0;}); if(!r.hidden) shown++; });
  // a search that finds nothing says so, and what it reads: a word of a record's text is not looked for
  var m=document.getElementById('nomatch'); if(m){ m.hidden=!!shown||!w.length; m.textContent=m.hidden?'':'No lasting record has "'+q.trim()+'" in its title, its date or its first line. The search does not read the text of a record.'; } }
// a file of epics/sweeps/ by its name: a report, an attachment (with the report it belongs to), or another file
function sweepFile(name){ var hit=null; D.reports.forEach(function(r){ if(r.name===name) hit={file:r}; r.attachments.forEach(function(a){ if(a.name===name) hit={file:a,of:r}; }); }); D.otherFiles.forEach(function(o){ if(o.name===name) hit={file:o}; }); return hit; }
function attached(r,a){ return '<button class="linkbtn" data-report="'+esc(a.name)+'">'+esc(a.name.slice(r.name.length).replace(/^[-_. ]+/,'')||a.name)+'</button>'; }
function reports(){ var x=openReport?sweepFile(openReport):null;
  if(x){ var r=x.file; return '<p class="filter"><button class="linkbtn" data-report="">← All reports</button>'+(x.of?'<button class="linkbtn" data-report="'+esc(x.of.name)+'">← The report it is attached to: '+esc(x.of.name)+'</button>':'')+'</p>'+
    '<section class="box" style="padding:6px 16px 16px"><p class="meta">'+esc(r.path)+'</p>'+(r.attachments&&r.attachments.length?'<p class="filter"><span class="mute">Attached:</span>'+r.attachments.map(function(a){return attached(r,a);}).join('')+'</p>':'')+fileText('report',r)+'</section>'; }
  var h='<section class="box"><h2>Reports</h2>'; h+=D.reports.length?partNote(D.reports,'reports','epics/sweeps/')+'<table><tr><th>Date</th><th>Kind</th><th>Verdict</th></tr>'+D.reports.map(function(r){return row('report:'+r.name,'the report '+r.name,'data-report="'+esc(r.name)+'" ')+'<td class="nw">'+esc(r.date)+'</td><td class="tg">'+esc(r.kind)+'</td><td>'+(r.verdict?esc(r.verdict):'<span class="mute">no verdict line</span>')+(listed(r)?' '+listed(r):'')+(r.attachments.length?'<div class="meta"><span>Attached:</span>'+r.attachments.map(function(a){return attached(r,a);}).join('')+'</div>':'')+'</td></tr>';}).join('')+'</table>'+moreNote(D.limits.reports,'reports'):'<p>No sweep, regression or code sweep report yet.</p>';
  if(D.otherFiles.length) h+='</section><section class="box"><h2>Other files in epics/sweeps/</h2><p>Not reports: a report is named by its date, or by ux-, chaos-, code- or regression- and its date.</p><table><tr><th>File</th></tr>'+D.otherFiles.map(function(o){return row('report:'+o.name,o.path,'data-report="'+esc(o.name)+'" ')+'<td>'+esc(o.path)+'</td></tr>';}).join('')+'</table>'+moreNote(D.limits.otherFiles,'other files').replace('newest','first');
  h+='</section><section class="box"><h2>Regression pack</h2>'; h+=D.scenarios.length?'<table><tr><th>Id</th><th>Scenario</th><th>Script</th></tr>'+D.scenarios.map(function(s){return '<tr><td>'+esc(s.id)+'</td><td>'+esc(s.title)+'</td><td><span class="tag '+(s.recorded?'ok':'warn')+'">'+(s.recorded?'recorded':'not recorded')+'</span></td></tr>';}).join('')+'</table>':'<p>No regression pack yet — /forge-regression writes it.</p>';
  h+='</section><section class="box"><h2>Waiting for a sweep</h2>'; h+=D.queue.length?'<table><tr><th>Date</th><th>Task</th><th>What shipped</th><th>Judged</th><th>Check in particular</th><th>Swept</th></tr>'+D.queue.map(function(s){return row('shipped:'+s.task,'the closed task '+s.task)+'<td class="nw">'+esc(s.date)+'</td><td>'+esc(s.task)+'</td><td>'+esc(s.what)+'</td><td class="tg">'+esc(s.judged)+'</td><td>'+esc(s.check)+'</td><td>'+esc(s.swept)+'</td></tr>';}).join('')+'</table>'+moreNote(D.limits.queue,'closed tasks waiting for a sweep'):'<p>The queue is empty.</p>';
  return h+'</section>'; }
function backlog(){ if(!D.ledger.length) return '<section class="box"><h2>Code backlog</h2><p>Nothing yet — /forge-code-sweep fills it, one file per area.</p></section>';
  return D.ledger.map(function(a){ var open=a.entries.filter(function(e){return e.status==='open'||e.status==='accepted';}), back=a.entries.filter(function(e){return e.status==='backlog';});
    return '<section class="box"><h2>'+esc(a.area)+'</h2><p>'+open.length+' important · '+back.length+' in the backlog · '+(a.entries.length-open.length-back.length)+' closed</p>'+(a.entries.length?'<table><tr><th>Id</th><th>Severity</th><th>Finding</th><th>Status</th><th>Where</th></tr>'+a.entries.map(function(e){return row('finding:'+a.area+'/'+e.id,'the finding '+e.id+': '+e.what)+'<td>'+esc(e.id)+'</td><td><span class="tag '+(/critical|high/i.test(e.severity)?'bad':'')+'">'+esc(e.severity)+'</span></td><td>'+esc(e.what)+'</td><td>'+esc(e.status)+'</td><td>'+inline(e.where)+'</td></tr>';}).join('')+'</table>':'')+'</section>'; }).join(''); }
function lessons(){ var act=D.lessons.filter(function(l){return l.status==='active';}), prop=D.lessons.filter(function(l){return l.status==='proposed';});
  var h='<section class="box"><h2>Lessons — '+act.length+' of 30 active</h2><p>What had to be corrected more than once. Agents read only the ones that apply to their task.</p>';
  h+=D.lessons.length?'<table><tr><th>Id</th><th>Rule</th><th>Scope</th><th>Status</th><th>Last broken</th></tr>'+act.concat(prop).map(function(l){return row('lesson:'+l.id,'the lesson '+l.id+': '+l.rule)+'<td>'+esc(l.id)+'</td><td>'+esc(l.rule)+'<div class="meta">'+esc(l.why)+'</div></td><td>'+esc(l.scope)+'</td><td><span class="tag '+(l.status==='proposed'?'warn':'ok')+'">'+esc(l.status)+'</span></td><td>'+esc(l.broken||'—')+'</td></tr>';}).join('')+'</table>':'<p>No lesson yet — /forge-improve.</p>';
  h+='</section><section class="box"><h2>Corrections noted, not yet lessons</h2>'; h+=D.inbox.length?'<table><tr><th>Date</th><th>Task</th><th>The agent did</th><th>What was wanted</th></tr>'+D.inbox.map(function(r){return '<tr><td>'+esc(r.date)+'</td><td>'+esc(r.task)+'</td><td>'+esc(r.did)+'</td><td>'+esc(r.wanted)+'</td></tr>';}).join('')+'</table>':'<p>The inbox is empty.</p>';
  return h+'</section>'; }
function shell(title,meta,body){ return '<aside role="dialog" aria-label="'+esc(title)+'"><button class="x" data-close="1" aria-label="Close">×</button><h2>'+esc(title)+'</h2><div class="meta">'+meta+'</div>'+body+'</aside>'; }
// what the panel of a task shows beyond its card: fetched (served page), or carried by the page for the tasks a snapshot holds
function taskInfo(t){ if(window.__LIVE__) return det['task:'+t.name]||{}; return {state:'ok',v:D.texts[t.name]||{}}; }
function taskPanel(t){ panel.seen=true; panel.name=t.name; var d=taskInfo(t), v=d.v||{}, files=['task.md','notes.md','review.md','feature.md','activity'].filter(function(f){return f==='activity'||f==='task.md'||t.has.indexOf(f)>=0;});
  var sibs=D.tasks.filter(function(x){return x.feature===t.feature&&x.name!==t.name;}); var f=by(D.features,t.feature);
  var sum='<div class="sum">'+(v.goal?'<h3>Goal</h3><p>'+inline(v.goal)+'</p>':'')+(v.acs&&v.acs.length?'<h3>Acceptance criteria</h3><ul>'+v.acs.map(function(a){return '<li><b>'+esc(a.id)+'</b> '+inline(a.what)+'</li>';}).join('')+'</ul>':'')+
    (t.problems.length?'<h3>To put right in its file</h3><p>'+esc(t.problems.join(' · '))+'</p>':'')+
    (t.depends.length?'<h3>Depends on</h3><p>'+t.depends.map(function(x){return x.state==='open'&&taskOf(x.name)?open('task',x.name):'<span class="tag name'+(x.state==='closed'?'':' warn')+'">'+esc(x.name||x.dep)+' ('+(x.state==='closed'?'closed':x.state==='open'?'open':'exists nowhere')+')</span>';}).join(' ')+'</p>':'')+
    '<h3>Feature</h3><p>'+esc(f?f.title:t.feature)+(f&&f.epic?' · epic '+esc(f.epic):'')+(sibs.length?' — other tasks: '+sibs.map(function(x){return open('task',x.name,x.title===x.id?x.id:x.id+' · '+x.title);}).join(' '):' — its only open task')+'</p>'+
    (t.agents.length?'<h3>Running now</h3><p>'+t.agents.map(function(a){return '<span class="tag run"><span class="dot"></span> '+esc(a.agent)+' · '+ago(a.since)+'</span>';}).join(' ')+'</p>':'')+'</div>';
  if(files.indexOf(openFile)<0) openFile='task.md';
  var dir=t.path.replace(/[^\/]*$/,''), body;
  if(openFile==='activity') body=t.events.length?'<ul class="tl">'+t.events.slice().reverse().map(function(e){return '<li><time>'+hhmm(e.ts)+'</time><span class="tag">'+esc(e.event)+(e.result?' · '+esc(e.result):'')+'</span><b>'+esc(e.agent||'')+'</b><span>'+esc(e.text||'')+'</span></li>';}).join('')+'</ul>':'<p class="empty">Nothing recorded for this task.</p>';
  else if(v.files) body='<div class="md">'+md(v.files[openFile])+'</div>'+cutNote(v.cut[openFile]);
  else if(!window.__LIVE__) body='<p class="cut">This page is a snapshot: it carries the goal, the criteria and the files of '+num(D.snapshot.tasks)+' tasks at most — those someone is on, then the next that can start. This task is not one of them: they are in <code>'+esc(dir)+'</code>, and on the local page (<code>board.mjs serve</code>).</p>';
  else body=waitNote(d.state,'The files of this task');
  return shell(t.title,'<span>'+esc(t.name)+'</span><span class="tag">'+esc(t.status||'no status')+'</span>'+nextTag(t)+tagsOf(t)+'<span>'+esc(t.path)+'</span>',
    (v.why?'<p class="meta">'+esc(v.why)+'</p>':'')+(waitOf(t)?'<p class="meta">'+waitOf(t)+'</p>':'')+(t.questions.length?'<section class="needs" style="margin-top:10px"><h2>Asks you</h2>'+t.questions.map(function(x){return qform(x,'p');}).join('')+'</section>':'')+sum+
    '<div class="tabs">'+files.map(function(x){return '<button data-file="'+x+'" aria-pressed="'+(openFile===x)+'">'+(x==='activity'?'Agents & activity':x)+'</button>';}).join('')+'</div>'+body); }
// a closed task, and what the sweep queue says of it. A line of the queue may name no closed task (made from an older queue): it has its panel too.
function closedOf(name){ var l=(older||[]).concat(D.shipped); for(var i=0;i<l.length;i++) if(l[i].name===name) return l[i]; return null; }
function closedPanel(name){ var live=window.__LIVE__, d=det['shipped:'+name]||{}, s=(live&&d.v)||closedOf(name), e=queued(name);
  // a closed task that was open here and is gone from the archive says so, where it stood: the panel does not vanish under the reader
  if(!s&&!e&&(!live||d.state==='gone')) return live&&panel.seen?shell(name,'<span class="tag warn">gone</span>','<p class="cut" role="status">No file of <code>epics/archive/</code> names '+esc(name)+' any more: it was renamed or removed.</p>'):'';
  panel.seen=true; var body='';
  if(s&&s.decisions) body+='<div class="sum"><h3>Decided</h3>'+(s.decisions.length?'<ul>'+s.decisions.map(function(x){return '<li>'+inline(x)+'</li>';}).join('')+'</ul>':'<p>No decision was kept with this task.</p>')+'<h3>The commit that closed it</h3><p>'+(s.commit?'<code>'+esc(s.commit)+'</code> '+esc(s.subject):esc(s.where))+'</p></div><p class="meta">'+esc(s.path)+'</p>';
  else if(live&&d.state!=='gone') body+=waitNote(d.state,'The decisions of this task');
  else if(s) body+='<p class="cut">This page is a snapshot: it carries the decisions of the '+num(D.snapshot.decisions)+' newest closed tasks. This one is older: its decisions are in <code>'+esc(s.path)+'</code>, and on the local page (<code>board.mjs serve</code>).</p>';
  else body+='<p class="empty">No file of <code>epics/archive/</code> names this task.</p>';
  if(e) body+='<div class="sum"><h3>Waiting for a sweep</h3><p>'+esc(e.what)+'</p><h3>To check in particular</h3><p>'+inline(e.check||'—')+'</p><h3>Swept</h3><p>'+esc(e.swept)+'</p></div>';
  return shell(s?(s.shipped||'(unreadable first line)'):e?e.what:name,(s?'<span>'+(esc(s.date)||'no date')+'</span>':'')+'<span>'+esc(name)+'</span>'+(s?'<span>'+esc(s.where)+'</span>':'')+(e?'<span class="tag">'+esc(e.mode)+'</span><span class="tag'+(e.judged==='no'?' warn':' ok')+'">judged: '+esc(e.judged)+'</span>':''),body); }
// A task that was open in the panel and has left Planned — closed by the agent, the ordinary end of a task, or renamed, removed:
// the panel says which in one line, and gives the closed task when the archive has it. It never vanishes under the reader.
function gonePanel(name){ var d=det['shipped:'+name]; if(!d){ need('shipped',name); d=det['shipped:'+name]||{}; }
  return shell(name,'<span class="tag warn">no longer in Planned</span>','<p class="cut" role="status">'+(d.state==='ok'?'<b>'+esc(name)+'</b> was closed — it is now under Shipped. '+open('shipped',name,'Open what shipped'):d.state==='gone'?'<b>'+esc(name)+'</b> is no longer in <code>epics/planned/</code>, and no file of <code>epics/archive/</code> names it: it was renamed or removed.':'<b>'+esc(name)+'</b> is no longer in <code>epics/planned/</code>. Looking for it under Shipped…')+'</p>'); }
// a panel whose task, subject or entry is gone is closed for good: it does not come back by itself at a later re-read
function detail(){ var h=panelOf(); if(!h) panel=null; return h; }
// a lasting record or an idea that was open and has left the project: its panel says so where it stood, as a task's does
function seen(title,path){ panel.seen=true; panel.title=title; panel.path=path; }
function gone(html){ return window.__LIVE__&&panel.seen?shell(panel.title,'<span class="tag warn">gone</span>','<p class="cut" role="status">'+html+'</p>'):''; }
function panelOf(){ if(!panel) return ''; var k=panel.kind, id=panel.id;
  if(k==='task'){ var t=taskOf(id); return t?taskPanel(t):window.__LIVE__&&panel.seen?gonePanel(panel.name):''; }
  if(k==='decision'){ var d=by(D.decisions,id); if(d) seen(d.title,d.path); return d?shell(d.title,(d.date?'<span>'+esc(d.date)+'</span>':'')+'<span class="tag">lasting record</span>'+(d.superseded?'<span class="tag warn">superseded</span>':'')+'<span>'+esc(d.path)+'</span>',fileText('record',d)):gone('<code>'+esc(panel.path)+'</code> is no longer in <code>docs/decisions/</code>: it was renamed or removed.'); }
  if(k==='subject'){ var u=by(D.subjects,id); return u?shell(u.id,'<span class="tag">not a task</span><span>'+plural(u.questions.length,'question','questions')+' waiting — '+(u.named?'no task of the backlog has this name':'asked without naming a task')+'</span>','<section class="needs" style="margin-top:10px"><h2>Asks you</h2>'+u.questions.map(function(x){return qform(x,'p');}).join('')+'</section>'):''; }
  if(k==='shipped') return closedPanel(id);
  if(k==='idea'){ var i=ideaOf(id); if(i) seen(i.title,i.path); return i?shell(i.title,'<span>'+(esc(i.date)||'no date')+'</span>'+(i.feature?'<span class="tag">'+esc(i.feature)+'</span>':'')+i.areas.map(function(a){return '<span class="tag">'+esc(a)+'</span>';}).join('')+'<span>'+esc(i.path)+'</span>',(i.waits.length?'<div class="meta"><span>Waits for</span>'+waitsOf(i)+'</div>':'')+(i.from?'<p class="meta">From '+esc(i.from)+'</p>':'')+(i.text?'<div class="md">'+md(i.text)+'</div>':'<p class="empty">A title only, so far.</p>')):gone('<code>'+esc(panel.path)+'</code> is no longer in <code>epics/ideas/</code>: it was planned into a task, renamed or removed.'); }
  if(k==='finding'){ var parts=id.split('/'), a=D.ledger.filter(function(x){return x.area===parts[0];})[0], e=a?by(a.entries,parts[1]):null;
    return e?shell(e.what,'<span>'+esc(e.id)+'</span><span class="tag '+(/critical|high/i.test(e.severity)?'bad':'')+'">'+esc(e.severity)+'</span><span class="tag">'+esc(e.status)+'</span><span>'+esc(a.path)+'</span>','<div class="md">'+md(e.text)+'</div>'):''; }
  if(k==='lesson'){ var l=by(D.lessons,id); return l?shell(l.rule,'<span>'+esc(l.id)+'</span><span class="tag '+(l.status==='proposed'?'warn':'ok')+'">'+esc(l.status)+'</span><span>docs/lessons.md</span>','<div class="md">'+md(l.text)+'</div>'):''; }
  return ''; }
function sideways(set){ [].forEach.call(document.querySelectorAll('#main .cols,#main div.filter'),function(e){ var k=e.getAttribute('aria-label')||'cols'; if(set){ if(set[k]) e.scrollLeft=set[k]; } else sideways.at[k]=e.scrollLeft; }); return sideways.at; }
function render(){ drawn=Date.now(); sig=sigOf(D); nextAt={}; D.tasks.filter(function(t){return t.column==='planned'&&t.next;}).sort(function(a,b){return a.next-b.next;}).forEach(function(t,i){nextAt[t.name]=i+1;});
  var views={board:board,agents:agents,ideas:ideas,decisions:decisions,reports:reports,backlog:backlog,lessons:lessons};
  var tabs=[['board','Board'],['agents','Agents'+(D.running.length?' · '+D.running.length:'')],['ideas','Later'+(D.ideas.length?' · '+D.ideas.length:'')],['decisions','Decisions'],['reports','Reports'],['backlog','Code backlog'],['lessons','Lessons']];
  // the page is drawn again at each click and every 5 s: the control that had the focus gets it back (same control, same rank)
  var act=document.activeElement, fk=null, rank=0, sel=null, i, c;
  if(act&&act.closest&&act.closest('#nav,#main')){ fk=fkey(act); c=controls(); for(i=0;i<c.length&&c[i]!==act;i++) if(fkey(c[i])===fk) rank++; if(act.tagName==='INPUT'||act.tagName==='TEXTAREA') sel=[act.selectionStart,act.selectionEnd,act.scrollTop]; }
  document.getElementById('nav').innerHTML=tabs.map(function(t){return '<button role="tab" data-view="'+t[0]+'" aria-selected="'+(view===t[0])+'">'+t[1]+'</button>';}).join('');
  head();
  // what was scrolled stays scrolled: the panel, and — sideways — the columns and each row of filters
  var keep=document.querySelector('aside'); var sc=keep?keep.scrollTop:0; sideways.at={}; var side=sideways();
  document.getElementById('main').innerHTML=(D.demo?'<p class="demo">Demo — a made-up project: nothing is read from this folder'+(window.__LIVE__?', and an answer given here stays in memory until the server stops.':'.')+'</p>':'')+views[view]()+detail();
  var a=document.querySelector('aside'); if(a){ a.scrollTop=sc; a.style.paddingBottom=sayPad; } sideways(side); applySearch();
  for(var id in qerr) qerr[id].fresh=false;
  [].forEach.call(document.querySelectorAll('.qf textarea'),fit);
  // (same control, same rank; when fewer of its kind are left — the second fold button of a column folded back — the last of them)
  if(fk){ c=controls(); var hit=null; for(i=0;i<c.length;i++) if(fkey(c[i])===fk){ hit=c[i]; if(rank--===0) break; } if(hit){ hit.focus({preventScroll:true}); if(sel&&sel[0]!=null&&hit.setSelectionRange){ hit.setSelectionRange(sel[0],sel[1]); hit.scrollTop=sel[2]; } } }
  // a panel is open and the control that had the focus is gone with the redraw: the focus goes to the panel's Close, never to the page body
  if(a&&fk&&(!document.activeElement||document.activeElement===document.body)) a.querySelector('.x').focus({preventScroll:true}); }
function controls(){ return document.querySelectorAll('#nav button,#main button,#main input,#main textarea,#main select,#main tr[tabindex]'); }
function fkey(el){ var f=el.closest('form.q'); return el.tagName+'|'+(el.type||'')+'|'+JSON.stringify(el.dataset)+'|'+(f?f.dataset.q+'|'+f.dataset.w:''); }
function opener(key){ var hit=null; [].forEach.call(document.querySelectorAll('#main [data-open]'),function(b){ if(!hit&&b.dataset.open===key&&!b.closest('aside')) hit=b; }); (hit||document.querySelector('#nav [aria-selected=true]')).focus(); }
document.addEventListener('click',function(e){ var el=e.target.closest('[data-view],[data-open],[data-close],[data-file],[data-report],[data-feat],[data-area],[data-fold],[data-group],[data-choice],[data-say]'); if(!el) return;
  var folding=el.dataset.fold&&(el.dataset.fold==='planned'?unfoldedPlanned:unfolded);
  var f=el.closest('form.q'), was=panel?panel.kind+':'+panel.id:'', wasReport=openReport;
  if(el.dataset.choice!==undefined){ if(f&&!el.disabled) post(f.dataset.q,f.dataset.w,{question:f.dataset.q,choice:el.dataset.choice}); return; }
  if(el.dataset.say){ say(''); (document.querySelector('aside .x')||document.querySelector('#nav [aria-selected=true]')).focus(); return; }
  if(el.dataset.view){view=el.dataset.view;panel=null;openReport=null;if(area&&areasOf(view==='ideas'?D.ideas:D.tasks).indexOf(area)<0)area='';}
  else if(el.dataset.group!==undefined){openGroups[el.dataset.group]=!openGroups[el.dataset.group];}
  else if(el.dataset.report!==undefined){openReport=el.dataset.report||null;view='reports';refresh();}
  else if(el.dataset.open){var i=el.dataset.open.indexOf(':');panel={kind:el.dataset.open.slice(0,i),id:el.dataset.open.slice(i+1)};if(panel.kind==='task')openFile='task.md';refresh();}
  else if(el.dataset.close){panel=null;} else if(el.dataset.file){openFile=el.dataset.file;} else if(el.dataset.feat!==undefined){feat=el.dataset.feat;refresh();} else if(el.dataset.area!==undefined){area=el.dataset.area;} else if(el.dataset.fold==='planned'){unfoldedPlanned=!unfoldedPlanned;} else if(el.dataset.fold){unfolded=!unfolded;refresh();}
  render();
  // a filter that was chosen stays in view in its row; a column folded back from far down shows its head again
  if(el.dataset.feat!==undefined||el.dataset.area!==undefined){ var on=document.activeElement; if(on&&on.scrollIntoView&&on.closest&&on.closest('div.filter')) on.scrollIntoView({block:'nearest',inline:'nearest'}); }
  if(folding){ var col=document.querySelector('#main [data-col="'+(el.dataset.fold==='planned'?'planned':'done')+'"] h2'); if(col&&col.scrollIntoView&&(col.getBoundingClientRect().top<document.querySelector('header').offsetHeight||col.getBoundingClientRect().top>window.innerHeight)){ col.scrollIntoView({block:'center'}); } }
  if(el.dataset.fold) showFold();
  // a panel that opens takes the focus (its forms are then one Tab away); one that closes gives it back to what opened it
  if(el.dataset.open&&document.querySelector('aside')) document.querySelector('aside .x').focus(); else if(el.dataset.close) opener(was);
  // a file that opens: its first button (back to the list); back to the list: the row or the link of what was open
  else if(el.dataset.report!==undefined){ var hit=null; [].forEach.call(document.querySelectorAll('#main [data-report]'),function(b){ if(!hit&&(openReport?b.tagName==='BUTTON':b.dataset.report===wasReport)) hit=b; }); (hit||document.querySelector('#nav [aria-selected=true]')).focus(); } });
document.addEventListener('input',function(e){ if(!e.target.dataset) return; if(e.target.dataset.search){q=e.target.value;applySearch();} else if(e.target.dataset.draft){ var id=e.target.dataset.draft; drafts[id]=e.target.value; fit(e.target);
    // what was wrong is being corrected: the message leaves, without a redraw under the fingers
    if(qerr[id]){ delete qerr[id]; forms(id,function(f){ var m=f.querySelector('.qe'), t=f.querySelector('textarea'); if(m) m.remove(); t.removeAttribute('aria-invalid'); t.setAttribute('aria-describedby',t.id.replace('qi-','qh-')); }); } } });
document.addEventListener('change',function(e){ var k=e.target.dataset&&e.target.dataset.pick; if(!k) return; if(k==='feat') feat=e.target.value; else area=e.target.value; refresh(); render(); });
document.addEventListener('compositionstart',function(){ composing=true; }); document.addEventListener('compositionend',function(){ composing=false; });
document.addEventListener('submit',function(e){ var f=e.target; if(!f.matches||!f.matches('form.q')) return; e.preventDefault(); var i=f.querySelector('textarea'); if(!i) return;
  var t=i.value.trim(); if(!t){ failed(f.dataset.q,f.dataset.w,undefined,'Type an answer, or choose an option. Nothing was sent.'); return; }
  // said here, with the text kept: a field that cut a pasted answer at its limit would send the half of it without a word
  var len=Array.from(t).length; if(len>2000){ failed(f.dataset.q,f.dataset.w,undefined,'An answer is 2,000 characters at most: this one has '+num(len)+'. Shorten it, then send. Nothing was sent.'); return; }
  post(f.dataset.q,f.dataset.w,{question:f.dataset.q,text:t}); });
document.addEventListener('keydown',function(e){ var t=e.target;
  // Tab stays in the open panel: what is behind it is covered, and a focus that goes there cannot be seen
  if(e.key==='Tab'&&panel){ var as=document.querySelector('aside'), f=as?as.querySelectorAll('button:not([disabled]),textarea,input,select,[tabindex]'):[]; if(f.length){ var first=f[0], last=f[f.length-1], sb=document.getElementById('say').hidden?null:document.querySelector('#say button');
    // the message at the bottom is one more stop of the round, after the panel's last control
    if(t===sb){ e.preventDefault(); (e.shiftKey?last:first).focus(); return; }
    if(!as.contains(t)||(e.shiftKey&&t===first)||(!e.shiftKey&&t===last)){ e.preventDefault(); (!as.contains(t)?first:sb||(e.shiftKey?last:first)).focus(); return; } } }
  if(e.key==='Escape'&&panel){var was=panel.kind+':'+panel.id;panel=null;render();opener(was);}
  else if(e.key==='Escape'&&openReport&&view==='reports'){ var wasR=openReport, back=null; openReport=null; render(); [].forEach.call(document.querySelectorAll('#main [data-report]'),function(b){ if(!back&&b.dataset.report===wasR) back=b; }); (back||document.querySelector('#nav [aria-selected=true]')).focus(); }
  else if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&t.matches&&t.matches('.qf textarea')){ e.preventDefault(); t.closest('form').querySelector('button[type=submit]').click(); }
  else if((e.key==='Enter'||e.key===' ')&&t.matches&&t.matches('tr[tabindex]')){ e.preventDefault(); t.click(); } });
render();
// the re-read: a field keeps its text, its focus and its caret through it, so it goes on while one is typed in (not in the middle
// of a composed character); dropped when an answer was sent meanwhile (it would bring the form back)
if(window.__LIVE__) setInterval(function(){ if(composing) return; var g=gen;
  fetch('data.json').then(function(r){return r.json();}).then(function(d){ if(g!==gen) return; var back=lost, cleared=false; lost=false; for(var k in qerr) if(qerr[k].net){ delete qerr[k]; cleared=true; } if(cleared) sig=''; took(d); if(back) head(); refresh(); }).catch(function(){ if(!lost){ lost=true; head(); } }); },5000);
`;

function page(data, live, artifact, token = '') {
  const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, ' ');
  const name = data.project.replace(/[<>&]/g, '');
  const inner = `<header><h1>Forge board <small id="gen"></small></h1><nav id="nav" role="tablist"></nav></header><main id="main"></main><div class="say" id="say" hidden><span id="saytext" role="status"></span><button type="button" data-say="1" aria-label="Dismiss this message">×</button></div><script>window.__DATA__=${json};window.__LIVE__=${live ? 'true' : 'false'};window.__TOKEN__=${JSON.stringify(token)};</script><script>${JS}</script>`;
  // a claude.ai Artifact wraps the file in its own document: title, meta and style first, no <html>/<head>/<body>
  if (artifact) return `<title>${name} Forge board</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n<style>${CSS}</style>\n${inner}\n`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Forge board — ${name}</title><style>${CSS}</style></head><body>${inner}</body></html>`;
}

// ------------------------------------------------------------------ --demo: a made-up project, built in memory
// It is made in the layout the tools read: the objects below have the shape listBacklog, nextTasks, listIdeas, archiveEntries,
// check and listQueue return, and go through the same code as a real project's (backlogPart, detail).
const demoStart = Date.now(); const demoAnswers = [];
const demoAt = (min) => new Date(demoStart - min * 60000).toISOString();
const demoEvents = () => [
  { ts: demoAt(200), agent: 'Code', event: 'start', task: 'lending/T02-lend-form', command: 'forge' },
  { ts: demoAt(150), agent: 'Code', event: 'end', task: 'lending/T02-lend-form', result: 'pass', text: 'handed over: 3 criteria, probe clean' },
  { ts: demoAt(149), agent: 'Review', event: 'start', task: 'lending/T02-lend-form', command: 'forge' },
  { ts: demoAt(120), agent: 'Review', event: 'end', task: 'lending/T02-lend-form', result: 'fail', text: '2 findings: the due date accepts a day in the past' },
  { ts: demoAt(118), agent: 'main', event: 'note', task: 'lending/T02-lend-form', text: 'fix round 1 started' },
  { ts: demoAt(117), agent: 'Code', event: 'start', task: 'lending/T02-lend-form', command: 'forge' },
  { ts: demoAt(95), agent: 'Code', event: 'start', task: 'lending/T03-member-page', command: 'forge' },
  { ts: demoAt(40), agent: 'Code', event: 'end', task: 'lending/T03-member-page', result: 'pass', text: 'handed over' },
  { ts: demoAt(38), agent: 'Flow test', event: 'start', task: 'lending/T03-member-page', command: 'forge' },
  { ts: demoAt(25), agent: 'main', event: 'ask', id: 'demo-refund', task: 'billing/T04-refund', text: 'Refund a deposit by the original payment method, or as store credit?', options: ['Original payment method', 'Store credit'] },
  { ts: demoAt(12), agent: 'main', event: 'ask', id: 'demo-export', task: 'lending/T05-export', text: 'Which columns does the treasurer need in the loans export?' },
];
const demoDay = (d) => demoAt(d * 1440).slice(0, 10);
function fromDemo() {
  const features = [['billing', 'Deposits'], ['lending', 'Lending from anywhere']].map(([name, title]) => ({ name, title, epic: 'members', path: `epics/planned/${name}`, feature_file: true, tasks: 0, goal: '', folders_without_task: [] }));
  const beside = {
    'lending/T02-lend-form': { 'notes.md': '# Notes\n\n## Plan\n- Reuse the item picker of the Items page.\n', 'review.md': '# Review\n\n## Review round 1\n\n- **High** — the due date accepts a day in the past.\n' },
  };
  const task = (name, title, status, ceremony, criteria, more = {}) => {
    const [feature, id] = name.split('/'); const depends_on = more.depends ?? [];
    return { name, feature, id, title, status, type: 'feature', ceremony, ceremony_reason: more.why ?? '', areas: feature === 'billing' ? ['billing'] : ['loans'], depends_on,
      goal: `${title}.`, acs: criteria.map((what, i) => ({ id: `AC-${i + 1}`, what })), problems: [], epic: 'members', path: `epics/planned/${name}/task.md`,
      dependencies: depends_on.map((dep) => ({ dep, name: dep.includes('/') ? dep : `${feature}/${dep}`, state: 'open' })) };
  };
  const tasks = [
    task('billing/T04-refund', 'Refund a deposit when the item comes back', 'in_progress', 'governed', ['The deposit is refunded once, when the loan closes', 'A damaged item keeps its deposit until a volunteer decides'], { why: 'money: a refund — Go before the code, security lens after' }),
    task('billing/T06-late-fees', 'Late fees', 'blocked', 'governed', ['A fee per day late, capped at the deposit'], { why: 'money — blocked: the fee per day is not decided' }),
    task('lending/T00-due-date', 'Show the due date on each loan', 'done', 'lite', ['Each open loan shows the day it is due']),
    task('lending/T01-reminders', 'Remind a member the day before an item is due', 'planned', 'lite', ['A member with a loan due tomorrow gets one message', 'No message for a loan already returned'], { depends: ['T02-lend-form'] }),
    task('lending/T02-lend-form', 'Lend an item from the Loans page', 'in_progress', 'standard', ['The form lends an available item to a member', 'An item already out cannot be lent', 'The due date cannot be in the past']),
    task('lending/T03-member-page', 'A member page with their loans', 'in_progress', 'standard', ['The page lists the open loans of the member', 'A returned loan moves to the history']),
    task('lending/T05-export', 'Export the loans of a season for the treasurer', 'planned', 'lite', ['One file with every loan of the season']),
    task('lending/T07-renew', 'Renew a loan once', 'planned', 'standard', ['A loan that is not late can be renewed once']),
  ];
  for (const f of features) f.tasks = tasks.filter((t) => t.feature === f.name).length;
  const named = (name) => tasks.find((t) => t.name === name);
  const entry = (name, days, shipped, decisions, commit) => { const [feature, id] = name.split('/'); const date = demoDay(days);
    return { name, feature, id, key: `${feature}--${id}`, date, shipped, decisions, path: `epics/archive/${date.slice(0, 4)}/${feature}--${id}.md`, valid: true, problems: [], commit, subject: commit ? `${shipped} [${name}]` : null, commit_unknown: null }; };
  const entries = [
    entry('lending/T10-return', 1, 'Take an item back from the Loans page', ['the return asks for the state of the item, in three choices'], null),
    entry('lending/T11-search', 2, 'Search the items by name', ['the search is kept in the address, so a filtered list can be shared', 'a search across members too was left out: another task'], 'abc1234d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b'),
    entry('members/T01-sign-in', 6, 'Sign-in by email link', ['no password: volunteers forget them, a link needs nothing to remember'], '9f8e7d6c5b4a39281706f5e4d3c2b1a098765432'),
  ];
  const text = (t) => `# Task: ${t.title}\n\n## Meta\n- status: ${t.status}\n- type: feature\n${t.ceremony ? `- ceremony: ${t.ceremony}\n` : ''}- depends_on: [${t.depends_on.join(', ')}]\n- areas: [${t.areas.join(', ')}]\n\n## Goal\n- ${t.title}.\n${t.acs.length ? `\n## Acceptance criteria\n\n| Id | Behaviour | Evidence |\n|----|-----------|----------|\n${t.acs.map((a) => `| ${a.id} | ${a.what} | a test |`).join('\n')}\n` : ''}`;
  return {
    backlog: () => ({ tasks, features }),
    next: () => ({ ready: ['lending/T05-export', 'lending/T07-renew'].map(named), ready_total: 2, unknown_dependency: [], unreadable_status: [],
      waiting: [{ ...named('lending/T01-reminders'), waits_for: ['lending/T02-lend-form'], cycle: null }] }),
    ideas: () => [
      ['a-receipt-for-the-deposit', 'A receipt for the deposit', 4, '', 'billing', [], 'One page a member can print.'],
      ['a-waiting-list-for-an-item-that-is-out', 'A waiting list for an item that is out', 4, '', 'lending', ['lending/T07-renew'], 'A member asks for an item that is out, and is told when it comes back.'],
      ['lend-by-scanning-a-code', 'Lend by scanning a code', 3, 'lending/T02-lend-form', 'lending', ['a-waiting-list-for-an-item-that-is-out'], 'A label on each item; the phone reads it and opens the form already filled.\n\nThe labels are printed from the Items page.'],
      ['a-season-report-for-the-board', 'A season report for the board', 9, '', '', [], 'How many loans, which items never leave the shelf.'],
    ].map(([slug, title, days, from, feature, waits_for, text]) => ({ slug, title, date: demoDay(days), from, feature, depends_on: waits_for, areas: feature === 'billing' ? ['billing'] : feature ? ['loans'] : [], waits_for, text, path: `epics/ideas/${slug}.md` })),
    archive: (feature = null) => ({ main_branch: 'main', entries: entries.filter((e) => !feature || feature.includes(e.feature)) }),
    findings: () => [{ kind: 'done-in-planned', path: 'epics/planned/lending/T00-due-date/', what: 'lending/T00-due-date has status done and is still in planned/', fix: `${BACKLOG} close lending/T00-due-date --shipped "<one sentence of what shipped>" --mode <the command that ran>` }],
    queue: () => [
      { task: 'lending/T10-return', date: demoDay(1), what: 'Take an item back from the Loans page', mode: 'forge-light', judged: 'no', check: 'a return on a phone, with a damaged item', swept: '—' },
      { task: 'lending/T11-search', date: demoDay(2), what: 'Search the items by name', mode: 'forge-light', judged: 'testers', check: 'the search with an accent', swept: '—' }],
    beside: (t) => ({ has: [...Object.keys(beside[t.name] ?? {}), 'feature.md'], rounds: beside[t.name]?.['review.md'] ? 1 : 0 }),
    filesOf: (t) => ({ files: { 'task.md': text(t), ...(beside[t.name] ?? {}), 'feature.md': `# Feature: ${features.find((f) => f.name === t.feature).title}\n\n## Meta\n- epic: members\n` }, cut: {} }),
  };
}
function demo(mode) {
  const day = demoDay;
  const act = activity(demoEvents(), demoAnswers);
  const part = backlogPart(fromDemo(), act, mode);
  const decisions = [{ id: 'docs/decisions/sign-in.md', kind: 'record', path: 'docs/decisions/sign-in.md', date: day(40), title: 'Members sign in by email link, not by password', superseded: false, text: `# Members sign in by email link, not by password\n\nDecided ${day(40)}. Volunteers forget passwords; an email link needs nothing to remember.\n` }];
  const reports = [{ name: `regression-${day(1)}`, kind: 'Regression', date: day(1), verdict: '11 of 12 pass', path: `epics/sweeps/regression-${day(1)}.md`, text: `# Regression — ${day(1)}\n\n**Verdict:** 11 of 12 pass\n\n## Broken\n- R-07 · Return an item late — the fee is not shown.\n\n## Needs you\n- Is a late fee shown before or after the return is confirmed?\n`,
    attachments: [{ name: `regression-${day(1)}-captures`, path: `epics/sweeps/regression-${day(1)}-captures.md`, text: '# Captures\n\n- R-07: the return screen, with no fee line.\n' }] }];
  const ledger = [{ area: 'loans', path: 'docs/code-ledger/loans.md', entries: [
    { id: 'C-1', severity: 'High', what: 'A loan can be closed by a member who does not own it', text: '- kind: defect · size: S\n- where: `loans/close.js:41`\n- check: close a loan of another member — it answers 200\n- status: open · batch B-1', status: 'open', where: '`loans/close.js:41`', kind: 'defect' },
    { id: 'C-2', severity: 'Low', what: 'The due date is formatted in three places', text: '- kind: debt · size: S\n- where: `loans/list.js:12`\n- status: backlog', status: 'backlog', where: '`loans/list.js:12`', kind: 'debt' }] }];
  const lessons = [
    { id: 'L-1', rule: 'A date shown to a member is written in full, never as numbers only', text: '- why: read as month/day by half the members\n- scope: everywhere\n- about: project\n- status: active', status: 'active', scope: 'everywhere', about: 'project', broken: '', why: 'read as month/day by half the members' },
    { id: 'L-2', rule: 'A list that can be empty says what to do next', text: '- why: corrected in two tasks\n- scope: loans\n- about: project\n- status: proposed', status: 'proposed', scope: 'loans', about: 'project', broken: '', why: 'corrected in two tasks' }];
  const inbox = [{ date: day(1), task: 'lending/T02-lend-form', area: 'loans', did: 'put the Lend button under the fold', wanted: 'the main action on the first screen', words: 'I have to scroll to lend' }];
  part.needs.push({ what: '1 Critical or High code finding(s) open: loans C-1' }, { what: '1 lesson(s) proposed and not yet accepted — /forge-improve' });
  return { demo: true, generated: new Date().toISOString(), project: 'Tool library (demo)', ...part, otherFiles: [], decisions, running: act.running, events: act.events.slice().reverse(), reports, ledger, lessons, inbox,
    scenarios: [{ id: 'R-01', title: 'Lend an item and take it back', recorded: true }, { id: 'R-07', title: 'Return an item late', recorded: false }] };
}
// mode: 'serve' — the cards only, what a page that fetches the rest needs · 'build' — with the bounded texts of a page that cannot
const current = (mode) => carried(isDemo ? demo(mode) : collect(mode), mode);
const source = () => (isDemo ? fromDemo() : oldLayout() ? nothing : fromProject);

// The commands that print and end do not call process.exit(): into a pipe, the output is written after this script's last line,
// and an exit before that cuts it at what the pipe holds (65,536 bytes). They fall through to the end of the file.
if (command === 'log') {
  const agent = opt('agent'); const event = opt('event');
  if (!agent || !['start', 'end', 'ask', 'answer', 'note'].includes(event)) fail('log needs --agent <role> and --event start|end|ask|answer|note');
  const result = opt('result'); if (result && !['pass', 'fail'].includes(result)) fail('--result is pass or fail');
  ownDir();
  const line = { ts: new Date().toISOString(), agent, event, task: opt('task'), text: opt('text'), result, command: opt('command') };
  if (event === 'ask') {
    // the id is what an answer names; the options are what the page offers as buttons (it always offers a text field too)
    line.id = qid(line);
    const options = [...new Set((opt('options') ?? '').split(',').map((x) => x.trim()).filter(Boolean))];
    if (options.length) line.options = options;
    console.log(`board: question ${line.id}`);
  }
  appendFileSync(runsFile, `${JSON.stringify(line)}\n`);
}
if (command === 'answers') {
  const { given, taken } = answersRead(); const task = opt('task');
  const list = given.filter((a) => !taken.has(a.question) && (!task || a.task === task));
  // text is printed as JSON strings: one line each, and nothing typed in the page reaches the terminal as a control character —
  // nor as one of the invisible ones that reorder or hide text (bidi overrides and marks, zero-width, soft hyphen, word joiner,
  // line separators, tag characters). In --json as well: an escape inside a JSON string is the same string to whoever parses it.
  const shown = (v, indent) => JSON.stringify(v, null, indent).replace(/[\u007f-\u009f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]|\udb40[\udc00-\udc7f]/g, (c) => [...Array(c.length).keys()].map((i) => `\\u${c.charCodeAt(i).toString(16).padStart(4, '0')}`).join(''));
  if (args.includes('--json')) console.log(shown(list, 2));
  for (const a of args.includes('--json') ? [] : list) console.log(`${String(a.ts).slice(0, 16).replace('T', ' ')}  ${a.task || '—'}  ${a.question}  ${shown(a.asked ?? '')} → ${a.choice !== undefined ? 'chose' : 'wrote'} ${shown(a.choice ?? a.text)}`);
  if (!list.length) console[args.includes('--json') ? 'error' : 'log']('board: no answer waiting');
  else if (args.includes('--take')) appendFileSync(answersFile, `${JSON.stringify({ ts: new Date().toISOString(), taken: list.map((a) => a.question) })}\n`);
}
// for a reader, not for the page: a key with nothing to say (null, an empty text) is left out, so that none reads as a finding
if (command === 'data') console.log(JSON.stringify(current('build'), function bare(key, value) { return !Array.isArray(this) && (value === null || value === '') ? undefined : value; }, 2));
if (command === 'build') {
  const artifact = args.includes('--artifact');
  // a demo page asked with --out touches nothing of the project; without --out it goes to the board's own folder, like any build
  const out = resolve(opt('out', join(boardDir, isDemo ? 'demo.html' : artifact ? 'artifact.html' : 'index.html')));
  if (!isDemo || !relative(boardDir, out).startsWith('..')) ownDir();
  mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, page(current('build'), false, artifact));
  console.log(`board: written → ${relative(root, out)}`);
}
if (command === 'serve') {
  const port = Number(opt('port', 4310)); if (!Number.isInteger(port) || port < 1 || port > 65535) fail('--port is a port number');
  if (!isDemo) ownDir();
  const send = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
  // The one write of the page. Any web page open in the same browser can send a request to 127.0.0.1, so this takes only
  // what such a page cannot send without the browser asking first: JSON as content type (never a plain form), from this very origin.
  // It must also show the token made for this run, which the served page carries: a second barrier against another web page.
  // Not against the machine: a program or another user that can reach the port can load the page and read it. Do not serve on a shared machine.
  const token = randomBytes(24).toString('hex');
  const answer = (req, res) => {
    const host = req.headers.host; const given = Buffer.from(String(req.headers['x-board-token'] ?? ''));
    if (req.method !== 'POST') return send(res, 405, { error: 'An answer is sent by POST. Nothing was recorded.' });
    if (req.headers.origin !== undefined && req.headers.origin !== `http://${host}`) return send(res, 403, { error: 'An answer is taken from the board page only. Nothing was recorded.' });
    if (!/^application\/json\s*(;|$)/i.test(req.headers['content-type'] ?? '')) return send(res, 415, { error: 'An answer is sent as application/json. Nothing was recorded.' });
    if (given.length !== token.length || !timingSafeEqual(given, Buffer.from(token))) return send(res, 403, { error: 'This page does not come from the board that is running now (it was restarted?): reload the page, then answer. Nothing was recorded.' });
    let size = 0; const parts = [];
    req.on('error', () => { /* the browser went away before the end: nothing to record, nobody to answer */ });
    req.on('data',(c) => { size += c.length; if (size <= 65536) parts.push(c); });
    req.on('end', () => {
      try {
        if (size > 65536) return send(res, 413, { error: 'This is too long for an answer. Nothing was recorded.' });
        let input; try { input = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { return send(res, 400, { error: 'The answer could not be read. Nothing was recorded.' }); }
        const verdict = isDemo ? judge(input, demoEvents(), demoAnswers) : judge(input, runs(), answersRead().given);
        // a question that is gone (404, 409) comes back with the data, so the page drops its form
        if (!verdict.line) return send(res, verdict.code, { error: verdict.error, data: verdict.code === 400 ? undefined : current('serve') });
        if (isDemo) demoAnswers.push(verdict.line); else { ownDir(); appendFileSync(answersFile, `${JSON.stringify(verdict.line)}\n`); }
        return send(res, 200, { ok: true, recorded: verdict.line, demo: isDemo, data: current('serve') });
      } catch (error) { return send(res, 500, { error: `The answer could not be recorded: ${error.message}` }); }
    });
    return undefined;
  };
  const server = createServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    try {
      // every path, reads included: a name that merely resolves here (DNS rebinding) gets nothing — neither the tasks nor the token
      if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host)) send(res, 403, { error: 'This board answers on 127.0.0.1 or localhost only, on its own port. Nothing was recorded.' });
      else if (path === '/answer') answer(req, res);
      else if (path === '/data.json') send(res, 200, current('serve'));
      // what a panel shows beyond its card, asked when it opens: one task's files, one closed task's decisions, the text of one lasting
      // record or of one file of epics/sweeps/ — by its name, looked
      // up in what the tools list (a name is never made into a path here)
      else if (path === '/detail') {
        const asked = new URL(req.url, 'http://board').searchParams; const kind = ['task', 'shipped', 'record', 'report'].find((k) => asked.has(k));
        const found = kind ? detail(source(), kind, asked.get(kind)) : null;
        if (found) send(res, 200, found); else send(res, 404, { error: kind === 'task' ? 'No task of this name is in epics/planned/ now: it was closed, renamed or removed.' : kind === 'record' || kind === 'report' ? 'No file of this name is listed by the board now: it was renamed or removed.' : 'No closed task of this name is in epics/archive/ now.' });
      } else if (path === '/archive.json') send(res, 200, { entries: source().archive().entries.map((e) => closed(e, false)) })
      else if (path === '/' || path === '/index.html') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'" }); res.end(page(current('serve'), true, false, token)); }
      else { res.writeHead(404); res.end('not found'); }
    } catch (error) { res.writeHead(500); res.end(plain(error)); }
  });
  server.on('error', (e) => fail(e.code === 'EADDRINUSE' ? `port ${port} is taken — try --port ${port + 1}` : e.message));
  server.listen(port, '127.0.0.1', () => console.log(isDemo ? `board: http://127.0.0.1:${port} — a demo: a made-up project, nothing is read or written. Ctrl+C to stop.` : `board: http://127.0.0.1:${port} — reading ${relative(dirname(root), root)} every 5 s. Ctrl+C to stop.`));
} else if (!['log', 'data', 'build', 'answers'].includes(command)) {
  fail('usage: board.mjs serve [--port 4310] [--demo] | build [--artifact] [--out file.html] [--demo] | data [--demo] | answers [--task <feature>/<task-id>] [--json] [--take] | log --agent <role> --event start|end|ask|answer|note [--task <feature>/<task-id>] [--text …] [--options "Yes,No"]');
}
