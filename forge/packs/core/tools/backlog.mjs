#!/usr/bin/env node
/*
 * Forge backlog — the one reader of the three folders under epics/, and the one way to close a task.
 * No dependency: Node built-ins and git. Run it from the project's root.
 *
 *   epics/ideas/<slug>.md                         what comes later: a title and a few lines, with its feature, what it waits for, its areas
 *   epics/planned/<feature>/[feature.md]          optional: goal, scope, the feature's decisions, `epic: <name>`
 *   epics/planned/<feature>/<task-id>/task.md     what is being worked on, each task detailed: it has acceptance criteria
 *   epics/archive/<year>/<feature>--<task-id>.md  one closed task: a first line, then at most three decisions
 *
 * The state is read from the folders, each time: there is no index to keep, and no commit number is written anywhere.
 * A symbolic link is never followed, file or folder, at any level read here: what is behind it is not the project's. `check` names each.
 *
 *   backlog.mjs list [--status …] [--feature …] [--area …] [--json]     every task of epics/planned/, none dropped; an area is a word, or `shared:<part>` (`shared:db`: two parts run together, bare `shared` runs alone)
 *   backlog.mjs next [--n 5] [--area …] [--json]                        what is in progress, then the planned tasks whose dependencies are
 *        all closed — `A@landed` also once A is `done` and still planned (the first n), then the first n of those that wait and how many more there are
 *   backlog.mjs idea "<title>" [--text "…"] [--from "…"] [--feature f] [--depends x,y] [--areas a,b]   one small file in epics/ideas/
 *   backlog.mjs ideas [--json]                                          by feature, an idea after the ideas it waits for
 *   backlog.mjs close <feature>/<task-id> --shipped "<one sentence>" [--decision "…"]… [--idea "title"]…
 *        --mode forge|forge-light|pilot|debug [--judged no|light|testers|review|full] [--check "…"] [--no-commit] [--keep-package] [--trailer "<line>"]… [--unmet "<why>"]
 *        all of it or nothing: the archive file, each follow-up as an idea of the task's feature, the task's file in the sweep queue
 *        (epics/to-sweep/<feature>--<task-id>.md, written by sweep-queue.mjs), the task folder removed (the feature folder
 *        with it when no task is left, unless --keep-package keeps feature.md open for later waves), and one commit of exactly those paths: `<the sentence> [<feature>/<task-id>]`, the
 *   backlog.mjs close-package <feature> [--no-commit]                   explicitly closes an empty multi-wave package folder (epics/planned/<feature>/) once all waves are done
 *        decisions as its body. Refused while a criterion id of task.md (AC-1, BO-2…) has no line of evidence in notes.md
 *        § Self-check (`AC-2: <what you ran or saw>`), or while its notes say `FAILED:`; a task whose criteria carry no ids
 *        is asked for no evidence. --unmet "<why>", the human's word and never
 *        with --mode forge-light, closes it as it is: the reason goes in the archive line, the queue entry says judged: no.
 *        It removes a task's working files (task.md, notes.md, review.md, evidence/) whether git holds them or not, and
 *        names each one git did not hold; anything else in the folder, or a feature.md not committed, makes it refuse.
 *        What the system left there (.DS_Store, Thumbs.db, desktop.ini) goes with the folder and is never a reason to refuse.
 *        A tracked file outside the folder that cites a path inside it (a record that links a screenshot of evidence/) makes
 *        it refuse too, each one named: what must stay is moved out first. `check --fix` leaves such a folder for the same reason.
 *        --trailer: a line the harness requires at the end of every commit message (attribution, a session link); each is
 *        appended after a blank line, in the order given.
 *        epics/_next-task-prompt.md and epics/lessons-inbox.md, written just before, go in the same commit
 *        A file of the folder already deleted by hand goes in that commit too: the output says how many, and the first
 *   backlog.mjs archive [--feature …] [--json]                          the closed tasks, newest first, each with the commit
 *        that created its archive file on the main branch — found by git each time, whatever was squashed or reworded
 *   backlog.mjs show <feature>/<task-id>                                the entry, that commit and its message
 *   backlog.mjs status [--json]                                         progress (closed/total %), active/ready/waiting tasks, HEAD, and linked git worktrees (flagging dirty/orphaned ones)
 *   backlog.mjs audit [--json]                                          0-token layout & chaos audit: migrations, check findings, classified stray root files/folders in epics/, docs, hooks, naming hints, and refactor steps
 *   backlog.mjs check [--json] [--quiet] [--fix]                        what was forgotten (including unknown root files/folders in epics/), with no model; --fix removes
 *        only a task folder whose archive file names it and whose every file git holds as it is
 *
 * Each --json prints what an exported function returns: listBacklog, nextTasks, backlogStatus, auditBacklog, listIdeas, archiveEntries, check, readModelProfiles.
 *   backlog.mjs hooks status | install | remove                         the optional git hooks of forge/hooks/git/
 *   backlog.mjs profile [name] [--json]                                 inspect or switch profiles.model_profile in forge/project.md (0-token quota/model switch)
 *
 * A project whose forge/project.md says a layout below the one this Forge ships is refused by every command but `hooks`, `audit` and `profile`,
 * with the one sentence that names /forge-init (olderLayout — the board shows the same sentence).
 *
 * Exit code: 0 = done · 3 = check found something · 2 = bad arguments, or refused (nothing was changed) · 1 = failed and undone.
 */
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, realpathSync, renameSync, rmSync, rmdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LITTER, citation, grepTracked, latestLayout, layoutIn } from './migrate.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SELF = 'node forge/packs/core/tools/backlog.mjs';
const EPICS = 'epics';
const PLANNED = `${EPICS}/planned`;
const IDEAS = `${EPICS}/ideas`;
const ARCHIVE = `${EPICS}/archive`;
const QUEUE = `${EPICS}/to-sweep`; // one file per closed task, written by sweep-queue.mjs
const OLD_QUEUE = `${EPICS}/to-sweep.md`; // the one table of the layout before migration 003
const ROOT_DIRS = new Set(['planned', 'archive', 'ideas', 'to-sweep', 'sweeps', 'explore']);
const ROOT_FILES = new Set(['_next-task-prompt.md', 'memory.md', 'lessons-inbox.md']);
const KEPT_JOURNAL = `${ARCHIVE}/journal-before-layout-2.md`; // the closed work of before the three folders, as migration 002 kept it
const ASIDE = `${EPICS}/.closing`; // where a close keeps the folder it removes until its commit is made
const STATUSES = ['planned', 'in_progress', 'blocked', 'done'];
const SENTENCE_MAX = 160;
const DECISIONS_MAX = 3;
const ENTRY_LINES_MAX = 5;
const RUN_EVIDENCE = 'evidence'; // planned/<feature>/evidence/: what a run of several tasks keeps once for all (review-run.diff); it goes with the feature folder like a task's own evidence/
const FEATURE_FILES = ['feature.md', 'HOW_AGENTS_USE_THIS.md']; // what Forge itself writes in a feature folder: it goes with the last task
export const TASK_FILES = ['task.md', 'notes.md', 'review.md']; // a task's working files, with evidence/: what a close removes
export const CARRIED = [`${EPICS}/_next-task-prompt.md`, `${EPICS}/lessons-inbox.md`]; // written just before a close: they go in its commit — these two, and no other file
const HOOKS = ['post-merge', 'pre-push'];
const HOOK_MARK = 'forge:backlog-check'; // the start of a shipped hook's second line
const HOOK_LINE = `${SELF} check --quiet || true`;

/** What a command refuses: nothing was changed. */
class Refusal extends Error {}
const refuse = (m) => { throw new Refusal(m); };

/* ---------- small things ---------- */
const read = (p) => { try { return readFileSync(p, 'utf8').replace(/\r\n?/g, '\n'); } catch { return null; } };
const isDir = (p) => { try { return statSync(p).isDirectory(); } catch { return false; } };
const isLink = (p) => { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } };
const dirs = (p) => (isDir(p) ? readdirSync(p).filter((n) => !n.startsWith('.') && isDir(join(p, n))).sort(natural) : []);
const names = (p) => (isDir(p) ? readdirSync(p).sort(natural) : []);
function natural(a, b) { return a.localeCompare(b, 'en', { numeric: true }); }
const today = () => new Date().toISOString().slice(0, 10);
const oneLine = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** `<feature>/<task-id>` → { feature, id, name, key }. The key is the archive file's name: `<feature>--<task-id>`. */
function taskName(raw, what = 'a task') {
  const m = /^([^/]+)\/([^/]+)$/.exec(raw ?? '');
  if (!m || !NAME.test(m[1]) || !NAME.test(m[2])) refuse(`${what} is named <feature>/<task-id> (letters, digits, . _ -): "${raw ?? ''}" is not`);
  if (m[1].includes('--') || m[2].includes('--')) refuse(`"${raw}": a feature or a task id cannot hold "--" — it separates the two in an archive file's name`);
  return { feature: m[1], id: m[2], name: `${m[1]}/${m[2]}`, key: `${m[1]}--${m[2]}` };
}

/* ---------- git ---------- */
// every path is given to git as it is written: a name is never a pattern
const gitEnv = { ...process.env, GIT_LITERAL_PATHSPECS: '1' };
const git = (root, args, input, timeout) => execFileSync('git', ['-c', 'core.quotePath=false', ...args], { cwd: root, env: gitEnv, encoding: 'utf8', input, timeout, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'], maxBuffer: 1 << 28 }).replace(/\n$/, '');
// A question asked to git to read (never a commit) waits this long at most: a git that hangs must not hang whoever reads —
// the board asks every 5 s. Once git was silent, the archive stops asking for a minute and says so on each entry.
const GIT_WAIT = Number(process.env.FORGE_GIT_WAIT_MS) || 10000;
const GIT_SILENT = 'git did not answer in time';
let gitSilentUntil = 0;
const gitIsSilent = () => Date.now() < gitSilentUntil;
const tryGit = (root, args) => { try { return git(root, args, undefined, GIT_WAIT); } catch (error) { if (error?.code === 'ETIMEDOUT' || error?.signal) gitSilentUntil = Date.now() + 60000; return null; } };
const inRepo = (root) => tryGit(root, ['rev-parse', '--is-inside-work-tree']) === 'true';
// check-ignore takes its paths on stdin: it knows no literal pathspec, and a name must not be read as a pattern
const ignored = (root, path) => { try { execFileSync('git', ['check-ignore', '-q', '-z', '--stdin'], { cwd: root, input: `${path}\0`, stdio: 'pipe' }); return true; } catch { return false; } };
const said = (error) => String(error?.stderr || error?.message || error).trim().split('\n').filter(Boolean).slice(-3).join(' · ');

/**
 * Why nothing is read here — null when it is read: forge/project.md says a layout below the one this Forge ships. The one
 * sentence, for every command of this tool and for the board. No forge/project.md: Forge was not set up here yet, and
 * there is nothing of an older layout to mistake.
 */
export function olderLayout(root = process.cwd()) {
  const text = read(join(root, 'forge/project.md'));
  if (text === null) return null;
  const { written, level } = layoutIn(text); const latest = latestLayout();
  if (latest === null || (level !== null && level >= latest)) return null; // a kit with no forge/migrations/: the shipped layout is unknown, nothing is refused on a guess
  return `forge/project.md ${written === null ? 'has no `layout:` line' : level === null ? `says \`layout: ${written.slice(0, 40)}\`, which is not a whole number` : `says \`layout: ${level}\``}: this project is as an older Forge left it, and this one reads layout ${latest} — run /forge-init in your agent: it shows what the migrations change, asks once, and applies them`;
}

/* ---------- reading a task file (the only parser of task files) ---------- */
// a value stops at the end of its line: `- areas:` left empty is empty, whatever the next line says
const field = (text, key) => (text.match(new RegExp(`^-[ \\t]*${key}[ \\t]*:[ \\t]*(.*)$`, 'mi'))?.[1] ?? '').replace(/<!--.*?-->/g, '').trim();
const section = (text, title) => { const m = text.match(new RegExp(`^##\\s+${title}[^\\n]*\\n([\\s\\S]*?)(?=^##\\s|$(?![\\s\\S]))`, 'mi')); return (m?.[1] ?? '').replace(/<!--[\s\S]*?-->/g, '').trim(); };
const listOf = (raw) => raw.replace(/[[\]"']/g, '').split(',').map((x) => x.trim()).filter(Boolean);
/** A list written on its line (`[a, b]`, `a, b`) or as indented `- item` lines under an empty value. */
function listField(meta, key) {
  const inline = listOf(field(meta, key));
  if (inline.length) return inline;
  const under = new RegExp(`^-[ \\t]*${key}[ \\t]*:[ \\t]*(?:<!--.*?-->)?[ \\t]*\\n((?:[ \\t]+-[ \\t]+.*(?:\\n|$))+)`, 'mi').exec(meta);
  return under ? under[1].split('\n').map((l) => l.replace(/^[ \t]+-[ \t]+/, '').replace(/<!--.*?-->/g, '').replace(/["']/g, '').trim()).filter(Boolean) : [];
}
const first = (raw) => raw.split(/[\s|]/)[0];
const cells = (line) => line.split(/(?<!\\)\|/).slice(1, -1).map((x) => x.trim().replace(/\\\|/g, '|'));
/** The fields live in `## Meta`: a `- status: done` written in the notes of a task is not its status. A file with no such section: what stands before its first section. */
const metaOf = (text) => (/^##[ \t]+Meta\b/mi.test(text) ? section(text, 'Meta') : text.split(/^##\s/m)[0].replace(/<!--[\s\S]*?-->/g, ''));

/**
 * A criterion written as a list item → [id, text]. Its id is read when it leads the item as an id and nothing else can be
 * meant: set in emphasis (`**AC-2** …`) or followed by a colon, a dash, a full stop or a bracket (`AC-2: …`, `[x] AC-2 — …`).
 * `UTF-8 names are kept` has no id.
 */
function listItem(text) {
  const m = /^(?:\[[ xX]\][ \t]*)?(?:([*_`]{1,2})([A-Z]{1,6}-?\d+[a-z]?)\1[ \t]*[:—–.)-]?|([A-Z]{1,6}-?\d+[a-z]?)[ \t]*(?:[:—–)]|\.(?=\s)|-(?=\s)))[ \t]*(\S.*)$/.exec(text);
  return m ? [m[2] ?? m[3], m[4]] : ['', text];
}

/** `shared:<part>` (part: letters, digits, - _) is read as written; a `shared:` with any other part is a bare `shared` — it runs alone — and `check` names it. */
const SHARED_PART = /^shared:[a-z0-9_-]+$/;
const wrongPart = (a) => /^shared\s*:/.test(a) && !SHARED_PART.test(a);
const readAreas = (raw) => raw.map((a) => a.toLowerCase()).map((a) => (wrongPart(a) ? 'shared' : a));

/** The fields of a task.md. Nothing is guessed: what is missing or unknown is named in `problems`. */
function readTask(text) {
  const problems = []; const meta = metaOf(text);
  let title = (text.match(/^#[ \t]*Task:[ \t]*(\S.*)$/m)?.[1] ?? text.match(/^#[ \t]+(?!Task:)(\S.*)$/m)?.[1] ?? '').trim();
  if (title.includes('{{')) title = ''; // the template's placeholder is not a title
  if (!title) problems.push('no title');
  const status = first(field(meta, 'status'));
  if (!status) problems.push('no status');
  else if (!STATUSES.includes(status)) problems.push(`unknown status "${status}"`);
  // The criteria, whatever their shape: under a heading of any level that says acceptance criteria (or critères d'acceptation,
  // or AC) and nothing else but a parenthesis or a colon — `## AC unit wiring` is another section —, each row of a table, each
  // item of a list, each other line. No id is asked for. Not one: a table's header and its rule, a row with nothing after its
  // first cell (the template's), a bare dash, TBD. What sits in a comment or a fenced block is an example, not the task's: it is
  // left out before the heading is looked for. The first such section that holds a criterion is the one read.
  const plain = text.replace(/<!--[\s\S]*?-->/g, '').replace(/^[ \t]*(```|~~~)[^\n]*\n(?:[\s\S]*?\n)?[ \t]*\1[ \t]*$/gm, '');
  const rule = (l) => /^[\s|:-]*-[\s|:-]*$/.test(l) && l.includes('|');
  const criteriaOf = (under) => under.split('\n').map((l) => l.trim()).filter((l, i, all) => l && !rule(l) && !rule(all[i + 1] ?? ''))
    .map((l) => (l.startsWith('|') ? cells(l) : listItem(l.replace(/^(?:[-*+]|\d+[.)])(?:[ \t]+|$)/, '')))).filter((r) => r[1] && !/^(?:tbd|todo|…|\.{3})$/i.test(r[1])).map((r) => ({ id: r[0], what: r[1] }));
  const acs = [...plain.matchAll(/^#{1,6}[ \t]+(?:acceptance criteria|crit[èe]res d.acceptation|AC)(?:[ \t]*\([^)\n]*\))?[ \t]*:?[ \t#]*\n([\s\S]*?)(?=^#{1,6}[ \t]|$(?![\s\S]))/gmi)]
    .map((m) => criteriaOf(m[1])).find((found) => found.length) ?? [];
  return {
    title, status,
    type: first(field(meta, 'type')), ceremony: first(field(meta, 'ceremony')), ceremony_reason: field(meta, 'ceremony_reason'),
    areas: readAreas(listField(meta, 'areas')), // `UI` and `ui` are one area, `Shared` is `shared`
    wrong_areas: listField(meta, 'areas').filter((a) => wrongPart(a.toLowerCase())),
    depends_on: listField(meta, 'depends_on'),
    goal: section(text, 'Goal').replace(/^-\s*/gm, '').slice(0, 400), acs, problems,
  };
}

/* ---------- the evidence of each criterion (`close` asks for it) ---------- */
// Asked of notes.md § Self-check (or Auto-contrôle, Auto-vérification), where the author says what was seen — never of the
// words of task.md, which describe behaviour. A criterion id is the first cell of its row, or what leads its list item, when
// it is a name and a number (`AC-1`, `[BO] AC-2`, `**BO-1**`); a task whose criteria carry none is asked for nothing. For each
// id, the Self-check (every round of it; comments left out) must hold a line that names it with something after it — `AC1`
// names `AC-1`, and a range that names both ends (`AC-1 to AC-5`, `AC-1..AC-5`, `AC-1–AC-5`) names every id in it. Several
// lines name it: the last one that starts with it, else the last one that says something after it. An id task.md does not
// name is not asked about.
const ID = /^(?:\[[^\]]*\]\s*)?(\p{L}{1,12})[-_. ]?(\d+[a-z]?)$/u;
const criterionId = (cell) => { const m = ID.exec(cell.replace(/[*_~`]/g, '').trim()); return m ? m[0].replace(/^\[[^\]]*\]\s*/, '') : ''; };
// a courtesy, not the guard: evidence that opens with one of these words, standing alone, is not evidence. The list stays short
const AFTER = String.raw`\s*$|\s*[|;)]|\.(?:\s|$)|\s*[—–([]|\s+-\s`;
const NOT_EVIDENCE = new RegExp(`^(?:(not (?:built|done|run|implemented|met))(?:\\s+yet)?(?:${AFTER}|\\s*[,:])|(partial|todo|left open|pending|skipped|deferred|failed|n\\/a|❌|non construite?s?|pas faite?s?|partiel(?:le)?s?|à faire)(?:${AFTER}))`, 'iu');
const LEADS = /^[\s|>*_~`+\-[\]xX✓✔✅\d.)(]*$/; // what may stand before an id that starts its line: a bullet, a box, a cell's bar, emphasis
const RANGE = /(\p{L}{1,12})[-_. ]?(\d+)\s*(?:to|à|through|\.{2,3}|[–-])\s*\1[-_. ]?(\d+)/giu;
/**
 * What is missing for a task to be closed as met: null (nothing), { section: false, ids } (no § Self-check at all), or
 * { ids: [{ id, says, box }] } — the ids with no line, an empty one, or one that says the criterion is not met (`says`: the
 * word; `box`: its box is not ticked).
 */
function missingEvidence(acs, notes) {
  const ids = [...new Set(acs.map((a) => criterionId(a.id)).filter(Boolean))];
  if (!ids.length) return null;
  const plain = (notes ?? '').replace(/<!--[\s\S]*?-->/g, '');
  const checks = [...plain.matchAll(/^(#{1,6})[ \t]+(?:Self[- ]check|Auto-contr[ôo]le|Auto-v[ée]rification)(?!\p{L})[^\n]*\n?/gmiu)].map((m) => { const rest = plain.slice(m.index + m[0].length); const end = rest.search(new RegExp(`^#{1,${m[1].length}}[ \\t]`, 'm')); return end === -1 ? rest : rest.slice(0, end); });
  if (!checks.length) return { section: false, ids };
  // a range that names both ends is written out: one line per id of it
  const lines = checks.join('\n').split('\n').flatMap((l) => {
    const r = [...l.matchAll(RANGE)].find((m) => LEADS.test(l.slice(0, m.index)) && +m[3] > +m[2] && +m[3] - +m[2] <= 50);
    return r ? Array.from({ length: +r[3] - +r[2] + 1 }, (_, i) => `${l.slice(0, r.index)}${r[1]}-${+r[2] + i}${l.slice(r.index + r[0].length)}`) : [l];
  });
  const without = ids.map((id) => {
    const [, name, number] = ID.exec(id);
    const named = new RegExp(`(?<![\\p{L}\\p{N}_-])${name}[-_. ]?${number}(?![\\p{L}\\p{N}_]|[-.]?\\d)`, 'iu');
    const found = lines.map((l) => [l, named.exec(l)]).filter(([, m]) => m).map(([l, m]) => ({ lead: l.slice(0, m.index), evidence: l.slice(m.index + m[0].length).replace(/^[\s|:*_~`\])—–=>→.-]+/, '').replace(/[\s|*_~]+$/, '') }));
    const line = found.filter((f) => LEADS.test(f.lead)).pop() ?? found.filter((f) => f.evidence).pop() ?? found.pop();
    const box = !!line && /\[ \]/.test(line.lead);
    const word = line ? NOT_EVIDENCE.exec(line.evidence) : null;
    return line?.evidence && !box && !word ? null : { id, says: word?.[1] ?? word?.[2] ?? '', box };
  }).filter(Boolean);
  return without.length ? { section: true, ids: without } : null;
}
/** The line by which a task's notes say its run failed — '' when they do not: `FAILED: …` in § Code handoff, or as the first line of the notes. */
function saidFailed(notes) {
  const plain = (notes ?? '').replace(/<!--[\s\S]*?-->/g, '');
  const handoffs = [...plain.matchAll(/^(#{1,6})[ \t]+Code handoff\b[^\n]*\n?/gmi)].map((m) => { const rest = plain.slice(m.index + m[0].length); const end = rest.search(new RegExp(`^#{1,${m[1].length}}[ \\t]`, 'm')); return end === -1 ? rest : rest.slice(0, end); });
  const first = plain.split('\n').find((l) => l.trim() && !/^#/.test(l)) ?? '';
  for (const l of [first, ...handoffs.join('\n').split('\n')]) { const m = /^[\s>*_~`+-]*FAILED:[*_~`\s]*(.*)$/.exec(l); if (m) return m[1].trim() || 'FAILED'; }
  return '';
}

// the epic is the line `- epic: <name>` — never a sentence that happens to start with the word
const epicOf = (text) => field(text ?? '', 'epic');

/** A folder name the tool can close, made from one it cannot: what `check` and migration 002 tell the human to rename to. */
const closableName = (name) => name.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/-{2,}/g, '-').replace(/^[^A-Za-z0-9]+/, '').replace(/-+$/, '') || 'x';
const closable = (name) => NAME.test(name) && !name.includes('--');

/* ---------- reading the three folders ---------- */
/** One archive file → its entry. `problems` names what `check` reports; `valid` = it names the task its file name says. */
function readEntry(text, path) {
  const key = path.split('/').pop().replace(/\.md$/, '');
  const lines = text.replace(/\n+$/, '').split('\n');
  const m = /^(\d{4}-\d{2}-\d{2}) · ([^/\s]+)\/(\S+) · (\S.*)$/.exec(lines[0] ?? '');
  const problems = [];
  if (!m) problems.push('its first line is not "<date> · <feature>/<task-id> · <one sentence>"');
  else if (`${m[2]}--${m[3]}` !== key) problems.push(`its first line names ${m[2]}/${m[3]}, its file name ${key}`);
  const valid = problems.length === 0;
  if (lines.length > ENTRY_LINES_MAX) problems.push(`it has ${lines.length} lines — an archive file is ${ENTRY_LINES_MAX} lines at most`);
  const cut = key.indexOf('--');
  const feature = m?.[2] ?? (cut === -1 ? key : key.slice(0, cut)); const id = m?.[3] ?? (cut === -1 ? '' : key.slice(cut + 2));
  return { name: `${feature}/${id}`, feature, id, key, date: m?.[1] ?? '', shipped: m?.[4] ?? '', decisions: lines.slice(1).map((l) => l.replace(/^\s*-\s*/, '').trim()).filter(Boolean), path, valid, problems };
}

/** Everything under epics/, read once: the tasks (each with its dependencies resolved), the features, the closed tasks, the ideas. */
function readBacklog(root = process.cwd()) {
  const tasks = []; const features = [];
  // A link is never followed, at any level walked here: what is behind it may be outside the project, and what is listed
  // here ends on a page made to be shared. Each one is kept in `links`, for `check` to name; nothing of it is read.
  const links = [];
  const own = (rel) => { if (!isLink(join(root, rel))) return true; links.push(rel); return false; };
  for (const feature of own(PLANNED) ? dirs(join(root, PLANNED)).filter((f) => own(`${PLANNED}/${f}`)) : []) {
    const fdir = `${PLANNED}/${feature}`;
    const featureText = own(`${fdir}/feature.md`) ? read(join(root, fdir, 'feature.md')) : null;
    const epic = epicOf(featureText);
    const inside = dirs(join(root, fdir)).filter((id) => own(`${fdir}/${id}`));
    for (const id of inside) for (const f of TASK_FILES.slice(1)) own(`${fdir}/${id}/${f}`); // a task's other files: named, for whoever shows them
    const ids = inside.filter((id) => existsSync(join(root, fdir, id, 'task.md')) && own(`${fdir}/${id}/task.md`));
    features.push({
      name: feature, path: fdir, epic, feature_file: featureText !== null, tasks: ids.length,
      title: (featureText?.match(/^#[ \t]*Feature:[ \t]*(\S.*)$/m)?.[1] ?? feature).trim(), goal: section(featureText ?? '', 'Goal').replace(/^-\s*/gm, '').slice(0, 400),
      merge_stop: field(featureText ?? '', 'merge_stop'),
      folders_without_task: inside.filter((id) => !ids.includes(id) && id !== RUN_EVIDENCE), // a leftover: notes or a review, and no task.md
    });
    for (const id of ids) {
      const path = `${fdir}/${id}/task.md`; const task = readTask(read(join(root, path)) ?? '');
      // a name `close` would refuse is said here, where the task is first seen — not at the day it is closed
      const bad = [feature, id].filter((n) => !closable(n));
      if (bad.length) task.problems.push(`this name cannot be closed (letters, digits, . _ - only, no "--"): rename ${bad.map((n) => `"${n}" to "${closableName(n)}"`).join(' and ')}`);
      tasks.push({ name: `${feature}/${id}`, feature, id, ...task, epic, path });
    }
  }
  const archive = [];
  for (const year of own(ARCHIVE) ? dirs(join(root, ARCHIVE)).filter((y) => /^\d{4}$/.test(y) && own(`${ARCHIVE}/${y}`)) : []) {
    for (const file of names(join(root, ARCHIVE, year)).filter((n) => n.endsWith('.md') && own(`${ARCHIVE}/${year}/${n}`))) {
      const path = `${ARCHIVE}/${year}/${file}`;
      archive.push(readEntry(read(join(root, path)) ?? '', path));
    }
  }
  archive.sort((a, b) => b.date.localeCompare(a.date) || natural(a.name, b.name)); // newest first
  const ideas = (own(IDEAS) ? names(join(root, IDEAS)) : []).filter((n) => n.endsWith('.md') && !n.startsWith('.') && own(`${IDEAS}/${n}`)).map((file) => {
    const path = `${IDEAS}/${file}`; const text = read(join(root, path)) ?? ''; const slug = file.replace(/\.md$/, '');
    const body = text.split('\n').filter((l) => !/^#\s/.test(l) && !/^-\s*(date|from|feature|depends_on|areas)\s*:/i.test(l)).join('\n').trim();
    return { slug, title: (text.match(/^#[ \t]*Idea:[ \t]*(\S.*)$/m)?.[1] ?? text.match(/^#[ \t]+(\S.*)$/m)?.[1] ?? slug).trim(), date: field(text, 'date'), from: field(text, 'from'), feature: field(text, 'feature'), depends_on: listField(text, 'depends_on'), areas: readAreas(listField(text, 'areas')), wrong_areas: listField(text, 'areas').filter((a) => wrongPart(a.toLowerCase())), text: body, path };
  });
  // the sweep queue is read by its own tool, which skips links too: they are named here with the others
  const queued = []; if (own(QUEUE)) for (const n of names(join(root, QUEUE)).filter((x) => x.endsWith('.md') && !x.startsWith('.'))) if (own(`${QUEUE}/${n}`)) queued.push(`${QUEUE}/${n}`);
  const backlog = { tasks, features, archive, ideas, links, queued };
  for (const t of tasks) t.dependencies = dependencies(t, backlog);
  // an idea waits for what is not closed yet: another idea (its file's name), or a task
  for (const i of ideas) i.waits_for = dependencies(i, backlog, true).filter((d) => d.state !== 'closed').map((d) => d.name ?? d.dep);
  // an idea after the ideas it waits for; the ideas of one feature together, a feature after the features its ideas wait for
  const by = new Map(ideas.map((i) => [i.slug, i])); const inOrder = new Set(); const groups = new Set();
  const visit = (i, trail) => { if (inOrder.has(i) || trail.includes(i)) return; for (const d of i.waits_for) if (by.has(d)) visit(by.get(d), [...trail, i]); inOrder.add(i); };
  for (const i of ideas) visit(i, []);
  const place = (f, trail) => { if (groups.has(f) || trail.includes(f)) return; for (const i of inOrder) if (i.feature === f) for (const d of i.waits_for) if (by.has(d)) place(by.get(d).feature, [...trail, f]); groups.add(f); };
  for (const i of inOrder) place(i.feature, []);
  backlog.ideas = [...groups].flatMap((f) => [...inOrder].filter((i) => i.feature === f));
  return backlog;
}

const keyOf = (t) => `${t.feature}--${t.id}`;
/**
 * What each dependency of a task is: closed (an archive file that names it), open (still in planned/) or unknown — with the
 * task it resolves to. A bare id is a task of the same feature; failing that, the only task of that id in the whole project.
 */
function dependencies(task, backlog, withIdeas = false) {
  const known = new Map(); // key → [name, state]; an open task wins over an old archive file of the same name
  if (withIdeas) for (const i of backlog.ideas) known.set(i.slug, [i.slug, 'idea']);
  for (const e of backlog.archive.filter((x) => x.valid)) known.set(e.key, [e.name, 'closed']);
  for (const t of backlog.tasks) known.set(keyOf(t), [t.name, 'open']);
  return task.depends_on.map((written) => {
    const landed = /@landed$/.test(written); const dep = landed ? written.slice(0, -'@landed'.length) : written; // `<task>@landed`: satisfied once that task is done, not only once closed
    let key = dep.includes('/') ? dep.replace('/', '--') : known.has(dep) ? dep : `${task.feature}--${dep}`;
    if (!dep.includes('/') && !known.has(key)) {
      const same = [...known.keys()].filter((k) => k.endsWith(`--${dep}`));
      if (same.length === 1) [key] = same;
    }
    const [name, state] = known.get(key) ?? [null, 'unknown'];
    return { dep: written, name, state, ...(landed && { landed: true }) }; // the flag only where `@landed` was written: the other shapes stay as they were
  });
}

/** The loops of depends_on among the open tasks: [[a, b, a], …] — each task of a loop waits for ever. */
function cycles(backlog) {
  const next = new Map(backlog.tasks.map((t) => [t.name, t.dependencies.filter((d) => d.state === 'open').map((d) => d.name)]));
  const found = []; const done = new Set();
  const visit = (name, trail) => {
    const at = trail.indexOf(name);
    if (at !== -1) { const loop = trail.slice(at); if (!found.some((f) => f.length === loop.length + 1 && loop.every((n) => f.includes(n)))) found.push([...loop, name]); return; }
    if (done.has(name)) return;
    for (const dep of next.get(name) ?? []) visit(dep, [...trail, name]);
    done.add(name);
  };
  for (const name of next.keys()) visit(name, []);
  return found;
}

/** Two tasks may run at the same time only when each says where it works, neither touches all the shared code (bare `shared`), and the areas differ — `shared:db` and `shared:app` differ. */
const canRunTogether = (a, b) => a.areas.length > 0 && b.areas.length > 0 && !a.areas.includes('shared') && !b.areas.includes('shared') && !a.areas.some((x) => b.areas.includes(x));

/* ---------- templates ---------- */
const template = (name) => read(join(HERE, '..', 'templates', name));

function ideaText(values) {
  const tpl = template('idea.md') ?? '# Idea: {{title}}\n\n- date: {{date}}\n- from: {{from}}\n- feature: {{feature}}\n- depends_on: {{depends_on}}\n- areas: {{areas}}\n\n{{text}}\n';
  // a `- key:` line with nothing to say is left out
  const filled = tpl.split('\n').map((l) => { const m = /\{\{(\w+)\}\}/.exec(l); return !m ? l : !values[m[1]] && l.startsWith('- ') ? null : l.replace(m[0], () => values[m[1]] ?? ''); }).filter((l) => l !== null).join('\n');
  return `${filled.replace(/\n+$/, '')}\n`;
}

const slug = (title) => title.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');

const entryText = ({ date, name, shipped, decisions }) => `${[`${date} · ${name} · ${shipped}`, ...decisions.map((d) => `  - ${d}`)].join('\n')}\n`;
/** The message of the commit that carries a closed task — built from its archive entry, so the two cannot differ. */
const messageOf = (entry) => `${[`${entry.shipped} [${entry.name}]`, ...(entry.decisions.length ? ['', ...entry.decisions.map((d) => `- ${d}`)] : [])].join('\n')}\n`;

/* ---------- changes that can be undone ---------- */
/** Each change is recorded with what undoes it; `rollback` plays them backwards. */
function transaction(root) {
  const undo = [];
  const mkdirs = (rel) => { // the folders made on the way are removed again, when still empty
    const parts = rel.split('/');
    for (let i = 1; i <= parts.length; i++) {
      const p = join(root, ...parts.slice(0, i));
      if (!existsSync(p)) { mkdirSync(p); undo.push(() => { try { rmdirSync(p); } catch { /* something else is in it now */ } }); }
    }
  };
  return {
    undo,
    /** Creates a file; never overwrites (`wx`). */
    create(rel, text) { mkdirs(dirname(rel)); writeFileSync(join(root, rel), text, { flag: 'wx' }); undo.push(() => unlinkSync(join(root, rel))); },
    /** Takes a folder out of the way (it is deleted only at the very end). */
    aside(rel, to) { mkdirs(dirname(to)); renameSync(join(root, rel), join(root, to)); undo.push(() => renameSync(join(root, to), join(root, rel))); },
    /** Returns what could not be undone: [] when the project is as it was. */
    rollback() { const left = []; for (const back of undo.reverse()) { try { back(); } catch (error) { left.push(said(error)); } } return left; },
  };
}

/**
 * What git holds of each file under a folder: 'held' (in HEAD, unchanged), 'edited' (in HEAD, and differs), 'never' (not in HEAD).
 * → Map(path → state), or null when git cannot say (no repository, no commit yet).
 */
function heldByGit(root, rel) {
  if (!inRepo(root) || tryGit(root, ['rev-parse', '-q', '--verify', 'HEAD']) === null) return null;
  // path → the content HEAD holds. The content itself is compared, never `git diff`: git does not look at a file it was told
  // to assume unchanged (assume-unchanged, skip-worktree), and an edit made there would be deleted as if git had it
  const inHead = new Map(git(root, ['ls-tree', '-r', '-z', 'HEAD', '--', rel]).split('\0').filter(Boolean).map((l) => [l.slice(l.indexOf('\t') + 1), l.split(/\s/)[2]]));
  const files = filesUnder(join(root, rel)).map((abs) => abs.slice(root.length + 1).split(sep).join('/'));
  const known = files.filter((f) => inHead.has(f));
  const isLink = (f) => lstatSync(join(root, f)).isSymbolicLink();
  // what git would store for each file as it is on disk (its filters applied); for a link, where it points
  const plain = known.filter((f) => !isLink(f));
  const now = new Map();
  // hash-object reads its paths from the top of the work tree, not from here: a project may live below the root of its repository
  const below = git(root, ['rev-parse', '--show-prefix']);
  if (plain.length) git(root, ['hash-object', '--stdin-paths'], `${plain.map((f) => below + f).join('\n')}\n`).split('\n').forEach((hash, i) => now.set(plain[i], hash));
  for (const f of known.filter(isLink)) now.set(f, git(root, ['hash-object', '--stdin'], readlinkSync(join(root, f))));
  return new Map(files.map((f) => [f, !inHead.has(f) ? 'never' : now.get(f) !== inHead.get(f) ? 'edited' : 'held']));
}
/**
 * Why a folder cannot be removed by this tool — null when it can. Asked before any change, by `close` and by `check --fix`:
 * a file name git's line-by-line commands cannot take, and files git holds under the folder that are not on disk (a sparse
 * checkout, skip-worktree): those were never seen here, never counted, never named — removing the folder must not delete them.
 */
function unfit(root, rel) {
  const odd = filesUnder(join(root, rel)).map((abs) => abs.slice(root.length + 1).split(sep).join('/')).filter((f) => /[\n\r]/.test(f));
  if (odd.length) return `${odd.map((f) => JSON.stringify(f)).join(', ')}: a file name that holds a line break cannot be compared with git — rename or delete ${odd.length === 1 ? 'it' : 'them'} first`;
  if (!inRepo(root)) return null;
  // `ls-files -v`: "S" = skip-worktree, a lower-case letter = assume-unchanged. A file simply deleted by hand is not one of
  // these: git status shows it, and its removal goes in the close's commit as before
  const away = git(root, ['ls-files', '-v', '-z', '--', rel]).split('\0').filter(Boolean).filter((l) => /^[Sa-z] /.test(l)).map((l) => l.slice(2)).filter((f) => { try { lstatSync(join(root, f)); return false; } catch { return true; } });
  return away.length ? `git holds ${plural(away.length, 'file')} of ${rel}/ that ${away.length === 1 ? 'is' : 'are'} not here and that it was told not to look at (a sparse checkout, or skip-worktree — the first: ${away[0]}): bring ${away.length === 1 ? 'it' : 'them'} back first (git sparse-checkout disable, or git update-index --no-skip-worktree and git checkout), then run again` : null;
}
/**
 * The tracked files outside a folder that cite a path inside it — what removing the folder would break: a sentence that names
 * them and the way on, or null. One `git grep` of the folder's path; what a citation is, is migrate.mjs's reading (`citation`).
 * Asked before any change, by `close` and by `check --fix`. A git that cannot answer is a reason too: nothing is removed blind.
 */
function citedOutside(root, rel) {
  if (!inRepo(root)) return null;
  let found;
  try { found = grepTracked(root, [`${rel}/`]); } catch (error) { return `git could not say what cites a path of ${rel}/ (${error.message}): settle that`; }
  const cites = new Set();
  // the run's review package cites every task folder of the run and goes with the feature: it is no citation
  const package_ = (f) => f.split('/').pop() === 'review-run.diff' || /^epics\/planned\/[^/]+\/evidence\//.test(f);
  // the kit's own files hold examples, not citations of this project's tasks
  for (const { file, text } of found.filter((f) => !f.file.startsWith(`${rel}/`) && !f.file.startsWith('forge/') && !package_(f.file))) {
    for (const m of text.matchAll(citation([rel]))) { const after = text.slice(m.index + m[0].length); if (after.startsWith('/')) cites.add(`${file} cites ${rel}${/^[^\s)\]>"'`]*/.exec(after)[0].replace(/[.,;:]+$/, '')}`); }
  }
  if (!cites.size) return null;
  return `${[...cites].slice(0, 5).join(', ')}${cites.size > 5 ? ` and ${cites.size - 5} more (all of them: git grep -n -F '${rel}/')` : ''}: move what must stay (for example to \`docs/\` or \`epics/explore/\`), correct the citation${cites.size === 1 ? '' : 's'}`;
}
/** Git looks again at files it was told to assume unchanged: their removal must be seen, and committed. */
const lookAgain = (root, paths) => { if (paths.length) for (const bit of ['--no-assume-unchanged', '--no-skip-worktree']) git(root, ['update-index', bit, '-z', '--stdin'], `${paths.join('\0')}\0`); };

/**
 * What closing a task removes: its folder — and its feature's folder when no other task is left, only Forge's own files are
 * beside it, and git holds them as they are. `refuse` = a reason to change nothing; `kept` = why the feature folder stays.
 */
function removal(root, task, backlog, { keepPackage = false } = {}) {
  const fdir = `${PLANNED}/${task.feature}`; const tdir = `${fdir}/${task.id}`;
  for (const d of [PLANNED, fdir]) if (lstatSync(join(root, d)).isSymbolicLink()) return { refuse: `${d} is a link to somewhere else, not a folder: what is behind it is not this tool's to delete — replace the link by the folder, then close` };
  if (lstatSync(join(root, tdir)).isSymbolicLink()) return { refuse: `${tdir} is a link to somewhere else, not a folder: what is behind it is not this tool's to delete — replace the link by the folder, or remove it, then close` };
  const odd = unfit(root, tdir);
  if (odd) return { refuse: odd };
  // the working files of a task are the layout's; anything else was put there by someone, and is not this tool's to delete
  const foreign = filesUnder(join(root, tdir)).map((abs) => abs.slice(join(root, tdir).length + 1).split(sep).join('/')).filter((f) => !TASK_FILES.includes(f) && !f.startsWith('evidence/'));
  if (foreign.includes('evidence')) return { refuse: `${tdir}/evidence is not a folder (a file, or a link to somewhere else): replace it or delete it, then close` };
  if (foreign.length) return { refuse: `${tdir}/ holds ${foreign.join(', ')}, which ${foreign.length === 1 ? 'is' : 'are'} not a task's working file (${TASK_FILES.join(', ')}, evidence/): move ${foreign.length === 1 ? 'it' : 'them'} out or delete ${foreign.length === 1 ? 'it' : 'them'}, then close` };
  const others = names(join(root, fdir)).filter((n) => n !== task.id && !LITTER.includes(n));
  if (backlog.tasks.some((t) => t.feature === task.feature && t.id !== task.id)) return { target: tdir, wholeFeature: false };
  if (keepPackage) return { target: tdir, wholeFeature: false, kept: `kept open (--keep-package); close it later with ${SELF} close-package ${task.feature}` };
  const runEvidence = others.filter((n) => n === RUN_EVIDENCE && lstatSync(join(root, fdir, n)).isDirectory()); // a real folder: a file or a link of that name is something else, and keeps the feature folder
  const rest = others.filter((n) => !FEATURE_FILES.includes(n) && !runEvidence.includes(n));
  if (rest.length) return { target: tdir, wholeFeature: false, kept: `it still holds ${rest.join(', ')}: move or delete them, then the folder` };
  const own = others.filter((n) => !runEvidence.includes(n)).map((n) => `${fdir}/${n}`); // the run's evidence is disposable like a task's: deleted whether git holds it or not, and named by the close
  const held = heldByGit(root, fdir);
  // what git cannot hold at all (no repository, an ignored epics/) is never deleted for a human who could not have committed it
  const beyond = own.filter((f) => !held || ignored(root, f));
  if (beyond.length) return { target: tdir, wholeFeature: false, kept: `git does not hold ${beyond.join(', ')}: delete the folder yourself once nothing in it is needed` };
  const loose = own.filter((f) => held.get(f) !== 'held');
  if (loose.length) return { refuse: `${task.name} is the last task of its feature, and ${loose.map((f) => `${f} ${held.get(f) === 'never' ? 'was never committed' : 'has an uncommitted edit'}`).join(', ')}: commit ${loose.length === 1 ? 'it' : 'them'} first — the feature folder goes with its last task` };
  return { target: fdir, wholeFeature: true };
}
/**
 * Every file under a folder, but what the system left there (LITTER). A symbolic link is one entry, whatever it points to:
 * it is never walked — what is behind it is not in the folder, and is not this tool's to count, name or delete.
 */
function filesUnder(abs) {
  let is; try { is = lstatSync(abs); } catch { return []; }
  if (!is.isDirectory()) return LITTER.includes(abs.split(sep).pop()) ? [] : [abs];
  return readdirSync(abs).flatMap((n) => filesUnder(join(abs, n)));
}

/* ---------- commands: read ---------- */
const csv = (v) => (v === undefined ? null : String(v).split(',').map((x) => x.trim()).filter(Boolean));
const describe = (t) => `${t.name} — ${t.title || '(no title)'}`;
/** Not detailed: a task that has not started and has no acceptance criterion. Work in progress, blocked or done is never that. */
const notStartable = (t) => t.status === 'planned' && !t.acs.length;

/** What `list` shows: { tasks, features } — every task of epics/planned/, filtered when asked. */
export function listBacklog(root = process.cwd(), { status = null, feature = null, area = null } = {}) {
  const { tasks, features } = readBacklog(root);
  area = area?.map((a) => a.toLowerCase()) ?? null;
  return { tasks: tasks.filter((t) => (!status || status.includes(t.status)) && (!feature || feature.includes(t.feature)) && (!area || t.areas.some((a) => area.includes(a)))), features, total: tasks.length };
}

function cmdList(root, o) {
  const { tasks: shown, features, total } = listBacklog(root, { status: csv(o.status), feature: csv(o.feature), area: csv(o.area) });
  if (o.json) { console.log(JSON.stringify({ tasks: shown, features, total }, null, 2)); return 0; }
  for (const t of shown) {
    console.log(`  ${describe(t)} · ${t.status || 'no status'}${notStartable(t) ? ' · not detailed' : ''} · areas: ${t.areas.join(', ') || '—'} · depends_on: ${t.depends_on.join(', ') || '—'}${t.epic ? ` · epic: ${t.epic}` : ''}`);
    if (t.problems.length) console.log(`    ! to put right in ${t.path}: ${t.problems.join(', ')}`);
  }
  console.log(`backlog: ${plural(shown.length, 'task')}${shown.length === total ? '' : ` of ${total}`} in ${EPICS}/planned/ (${shown.filter(notStartable).length} not detailed, ${shown.filter((t) => t.status === 'in_progress').length} in progress)`);
  return 0;
}

/**
 * What `next` shows. `in_progress`: the tasks someone is on; `ready`: the planned tasks whose dependencies are all closed (the first `n`, each with the others it can
 * run together with) — never one that is not detailed (`check` names it); `waiting`: those that wait, each dependency with its state, and the loop when they wait for ever;
 * `unknown_dependency`: those that name a task that exists nowhere. The three lists hold tasks of the same shape. `blocked`, `done_unclosed`: the names of the tasks
 * that are neither — said by `next` when nothing can start.
 */
export function nextTasks(root = process.cwd(), { n = 5, area = null } = {}) {
  const backlog = readBacklog(root);
  area = area?.map((a) => a.toLowerCase()) ?? null;
  const loops = cycles(backlog);
  // `A@landed` is met while A is open when A is done: built and landed on the working branch, not closed
  const landing = (d) => d.landed && d.state === 'open' && backlog.tasks.find((x) => x.name === d.name)?.status === 'done';
  const ready = []; const unknown = []; const waiting = [];
  for (const t of backlog.tasks.filter((x) => x.status === 'planned' && x.acs.length && (!area || x.areas.some((a) => area.includes(a))))) {
    const missing = t.dependencies.filter((d) => d.state === 'unknown').map((d) => d.dep);
    if (missing.length) unknown.push({ ...t, unknown: missing });
    else if (t.dependencies.some((d) => d.state === 'open' && !landing(d))) waiting.push({ ...t, waits_for: t.dependencies.filter((d) => d.state === 'open' && !landing(d)).map((d) => d.name), cycle: loops.find((l) => l.includes(t.name)) ?? null });
    else ready.push({ ...t, from_landing: t.dependencies.filter(landing).map((d) => d.name) });
  }
  const named = (status) => backlog.tasks.filter((t) => t.status === status && (!area || t.areas.some((a) => area.includes(a)))).map((t) => t.name);
  const shown = ready.slice(0, n).map((t, _, all) => ({ ...t, together: all.filter((u) => u !== t && canRunTogether(t, u)).map((u) => u.name) }));
  return { in_progress: backlog.tasks.filter((t) => t.status === 'in_progress' && (!area || t.areas.some((a) => area.includes(a)))), ready: shown, ready_total: ready.length, unknown_dependency: unknown, waiting, unreadable_status: backlog.tasks.filter((t) => !STATUSES.includes(t.status)).map((t) => t.name), not_detailed: backlog.tasks.filter(notStartable).map((t) => t.name),
    // neither can start nor is running: what `next` would otherwise pass over in silence
    blocked: named('blocked'), done_unclosed: named('done') };
}

function cmdNext(root, o) {
  const n = o.n === undefined ? 5 : Number(o.n);
  if (!Number.isInteger(n) || n < 1) refuse('--n is a whole number, 1 or more');
  const found = nextTasks(root, { n, area: csv(o.area) });
  if (o.json) { console.log(JSON.stringify(found, null, 2)); return 0; }
  const { ready: shown, unknown_dependency: unknown, waiting, unreadable_status: unread } = found;
  if (found.in_progress.length) console.log(`  in progress: ${found.in_progress.map(describe).join(' · ')}`);
  shown.forEach((t, i) => console.log(`  ${i + 1}. ${describe(t)} · areas: ${t.areas.join(', ') || '—'}${t.from_landing.length ? ` · from the landing of ${t.from_landing.join(', ')}` : ''}${t.together.length ? ` · can run together with: ${t.together.join(', ')}` : ''}`));
  if (waiting.length) {
    console.log('  waiting:');
    for (const t of waiting.slice(0, n)) console.log(`    ${describe(t)} · waits for ${t.waits_for.join(', ')}${t.cycle ? ` · for ever: ${t.cycle.join(' → ')}` : ''}`);
    if (waiting.length > n) console.log(`    … and ${waiting.length - n} more, each with what it waits for: ${SELF} next --n ${waiting.length}`);
  }
  if (unknown.length) {
    console.log('  apart — a dependency that exists nowhere (neither planned nor archived):');
    for (const t of unknown) console.log(`    ${describe(t)} · depends_on: ${t.unknown.join(', ')}`);
  }
  console.log(`backlog: ${found.in_progress.length ? `${found.in_progress.length} in progress · ` : ''}${shown.length} of ${plural(found.ready_total, 'task')} that can start${waiting.length ? ` · ${waiting.length} waiting for a dependency` : ''}${unknown.length ? ` · ${unknown.length} with an unknown dependency` : ''}${unread.length ? ` · ${unread.length} with no readable status (${SELF} list)` : ''}${found.not_detailed.length ? ` · ${found.not_detailed.length} not detailed (${SELF} check)` : ''}`);
  // "0 of 0" alone reads as an empty backlog: a task that is blocked, or done and never closed, is said — one line, with the command that names them
  const stuck = [found.blocked.length && `${found.blocked.length} blocked`, found.done_unclosed.length && `${found.done_unclosed.length} done and not closed`].filter(Boolean);
  if (!found.ready_total && stuck.length) console.log(`backlog: nothing can start — ${stuck.join(' · ')}: ${SELF} list`);
  const noted = listBugs(root);
  if (noted.bugs.length) console.log(`backlog: ${bugsLine(noted)} — ${SELF} ideas --bugs`);
  return 0;
}

/** What `ideas` shows: { ideas }. */
export const listIdeas = (root = process.cwd()) => ({ ideas: readBacklog(root).ideas });

/** A defect somebody saw and did not fix: an idea whose title starts with "Bug:". Oldest first — the ones nobody will empty by themselves. */
const isBug = (i) => /^bug\s*:/i.test(i.title);
const ageDays = (date) => { const t = Date.parse(date); return Number.isFinite(t) ? Math.max(0, Math.floor((Date.now() - t) / 86400000)) : null; };
export function listBugs(root = process.cwd()) {
  const bugs = readBacklog(root).ideas.filter(isBug).map((i) => ({ ...i, age_days: ageDays(i.date) })).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  return { bugs, oldest_days: bugs.reduce((m, b) => (b.age_days !== null && b.age_days > m ? b.age_days : m), 0) };
}
const bugsLine = ({ bugs, oldest_days: d }) => `${plural(bugs.length, 'bug')} noted and not fixed, the oldest for ${plural(d, 'day')}`;

function cmdIdeas(root, o) {
  if (o.bugs) {
    const found = listBugs(root);
    if (o.json) { console.log(JSON.stringify(found, null, 2)); return 0; }
    for (const b of found.bugs) console.log(`  ${b.slug} — ${b.title}${b.date ? ` · ${b.date}` : ''}${b.age_days === null ? '' : ` · ${plural(b.age_days, 'day')}`}${b.from ? ` · from: ${b.from}` : ''} · ${b.path}`);
    console.log(`backlog: ${found.bugs.length ? bugsLine(found) : 'no bug noted'} in ${IDEAS}/`);
    return 0;
  }
  const { ideas } = listIdeas(root);
  if (o.json) { console.log(JSON.stringify({ ideas }, null, 2)); return 0; }
  let group = ''; let under = '';
  for (const i of ideas) {
    if (i.feature !== group) { console.log(`  ${(group = i.feature) || 'no feature'}:`); under = '  '; }
    console.log(`  ${under}${i.slug} — ${i.title}${i.date ? ` · ${i.date}` : ''}${i.from ? ` · from: ${i.from}` : ''}${i.waits_for.length ? ` · waits for ${i.waits_for.map((w) => (i.depends_on.includes(`${w}@landed`) ? `${w}@landed` : w)).join(', ')}` : ''} · ${i.path}`);
  }
  // ideas that wait for each other: said, and their order is then any
  for (const loop of cycles({ tasks: ideas.map((i) => ({ name: i.slug, dependencies: i.waits_for.filter((w) => ideas.some((x) => x.slug === w)).map((name) => ({ name, state: 'open' })) })) })) console.log(`  ! ${loop.join(' → ')}: each waits for the other, for ever`);
  console.log(`backlog: ${plural(ideas.length, 'idea')} in ${IDEAS}/`);
  return 0;
}

/* ---------- commands: create ---------- */
function newIdea(root, tx, { title, text, from, date, feature = '', depends = [], areas = [] }) {
  title = oneLine(title);
  if (feature && !closable(feature)) refuse(`a feature is named with letters, digits, . _ - and no "--": "${feature}" is not`);
  const s = slug(title);
  if (!s) refuse(`an idea needs a title with letters or digits: "${title}"`);
  const path = `${IDEAS}/${s}.md`;
  if (existsSync(join(root, path))) refuse(`${path} already exists — nothing is overwritten`);
  tx.create(path, ideaText({ title, text: (text ?? '').trim(), from: oneLine(from), date: date ?? today(), feature, depends_on: depends.join(', '), areas: areas.join(', ') }));
  return path;
}

/** Runs the changes of one command; whatever fails, the project is put back as it was. */
function atomically(root, work) {
  const tx = transaction(root);
  try { return work(tx); } catch (error) {
    const left = tx.rollback();
    if (left.length) error.message += ` — AND THE UNDO FAILED: ${left.join('; ')}`;
    else if (!(error instanceof Refusal)) error.message += ' — undone: nothing was changed';
    throw error;
  }
}

function cmdIdea(root, o, [title]) {
  if (!title) refuse('usage: backlog.mjs idea "<title>" [--text "…"] [--from "…"] [--feature f] [--depends x,y] [--areas a,b]');
  const path = atomically(root, (tx) => newIdea(root, tx, { title, text: o.text, from: o.from, date: o.date, feature: oneLine(o.feature), depends: csv(o.depends) ?? [], areas: csv(o.areas) ?? [] }));
  console.log(`backlog: idea ${path}`);
  const made = readBacklog(root); const nowhere = dependencies(made.ideas.find((i) => i.path === path), made, true).filter((d) => d.state === 'unknown').map((d) => d.dep);
  if (nowhere.length) console.log(`  ! depends on ${nowhere.join(', ')}, which exist${nowhere.length === 1 ? 's' : ''} nowhere (no idea, no task)`);
  return 0;
}

/* ---------- commands: close ---------- */
function cmdClose(root, o, [raw]) {
  const t = taskName(raw);
  const backlog = readBacklog(root);
  const task = backlog.tasks.find((x) => x.name === t.name);
  const closed = backlog.archive.find((e) => e.key === t.key);
  if (closed && !closed.valid) refuse(`an archive file is already at ${closed.path}, and ${closed.problems[0]} — put it right first (${SELF} check)`);
  if (closed) refuse(`${t.name} is already archived (${closed.path})${task ? ` — its folder is still there: ${SELF} check --fix` : ''}`);
  const link = [PLANNED, `${PLANNED}/${t.feature}`, `${PLANNED}/${t.name}`].find((l) => backlog.links.includes(l));
  if (link) refuse(`${link} is a link to somewhere else, not a folder: what is behind it is not this tool's to read or delete — replace the link by the folder, or remove it, then close`);
  if (!task) refuse(`no task ${t.name} in ${PLANNED}/ (${SELF} list)`);
  if (o.followup) refuse('--followup is now --idea "<title>": a follow-up is filed as an idea of the task\'s feature, and planned when its turn comes');
  const done = oneLine(o.shipped);
  if (!done) refuse('--shipped "<one sentence of what shipped>" is needed');
  // a criterion with no evidence: written first, or — the human's word, never a light run's — closed as it is and said
  const why = oneLine(o.unmet);
  if (o.unmet !== undefined && !why) refuse('--unmet "<why>" needs the reason: which criterion is not met, and why the human closes it all the same');
  if ([...why].length > SENTENCE_MAX) refuse(`the reason of --unmet is ${[...why].length} characters — ${SENTENCE_MAX} at most`);
  if (why && o.mode === 'forge-light') refuse('--unmet is not for a light run: one that did not finish has failed and closes nothing — the task stays open, and /forge-pilot takes it from there');
  const shipped = why ? `${done} — unmet: ${why}` : done;
  // sweep-queue.mjs reads its options by name: a text that looks like one would be taken for it
  if ([shipped, oneLine(o.check)].some((v) => v.startsWith('--'))) refuse('the sentence and --check are plain text: neither starts with "--"');
  if ([...done].length > SENTENCE_MAX) refuse(`the sentence is ${[...done].length} characters — ${SENTENCE_MAX} at most; the rest is a --decision`);
  const decisions = (o.decision ?? []).map(oneLine);
  if (decisions.length > DECISIONS_MAX) refuse(`${decisions.length} decisions — ${DECISIONS_MAX} at most: keep the ones that still matter`);
  if (decisions.some((d) => !d)) refuse('a --decision is empty');
  // which values --mode and --judged take is the queue tool's to say: it is asked first, and its refusal is this command's
  const judged = why ? 'no' : o.judged ?? 'no'; const mode = o.mode; // closed with a criterion unmet: whoever judged it did not pass it
  if (!mode) refuse('--mode is needed: the command that ran this task (the values `sweep-queue.mjs add --mode` takes)');
  const date = o.date ?? today();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) refuse('--date is YYYY-MM-DD');
  const trailers = (o.trailer ?? []).map((line) => line.trim());
  if (trailers.some((line) => !line || /[\n\r]/.test(line))) refuse('--trailer is one line of text, as the harness asks for it at the end of a commit message');

  // the ideas: all checked before the first change
  const ideas = (o.idea ?? []).map((title) => ({ title: oneLine(title), slug: slug(oneLine(title)) }));
  for (const i of ideas) {
    if (!i.slug) refuse(`an idea needs a title with letters or digits: "${i.title}"`);
    if (ideas.filter((x) => x.slug === i.slug).length > 1) refuse(`the idea "${i.title}" is given twice`);
    if (existsSync(join(root, IDEAS, `${i.slug}.md`))) refuse(`the idea ${IDEAS}/${i.slug}.md already exists`);
  }
  const archivePath = `${ARCHIVE}/${date.slice(0, 4)}/${t.key}.md`;
  const queuePath = `${QUEUE}/${t.key}.md`;
  const aside = `${ASIDE}/${t.key}`;
  if (existsSync(join(root, aside))) refuse(`${aside}/ exists: an earlier close of ${t.name} was interrupted — move it back to ${PLANNED}/${t.feature}/ or delete it, then run again`);

  // will this close be committed? git's own refusals are found now, not half way
  let commit = !o['no-commit']; let whyNot = commit ? '' : '--no-commit';
  if (commit && !inRepo(root)) { commit = false; whyNot = 'this folder is not a git repository'; }
  if (commit && ignored(root, archivePath)) { commit = false; whyNot = `git ignores ${EPICS}/ here`; }
  if (commit) {
    if (tryGit(root, ['rev-parse', '-q', '--verify', 'HEAD']) === null) refuse('this repository has no commit yet — commit first, or close with --no-commit');
    for (const busy of ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD']) if (tryGit(root, ['rev-parse', '-q', '--verify', busy]) !== null) refuse(`git is in the middle of something (${busy}) — finish it first, or close with --no-commit`);
  }

  const gone = removal(root, task, backlog, { keepPackage: Boolean(o['keep-package']) });
  if (gone.refuse) refuse(gone.refuse);
  // the feature folder goes too: the same questions for all of it — a task that is not on disk is still a task
  if (gone.wholeFeature) { const odd = unfit(root, gone.target); if (odd) refuse(`${t.name} is the last task of its feature on disk, and ${odd}`); }
  // what another file still points at is not deleted under it
  const cited = citedOutside(root, gone.target);
  if (cited) refuse(`${cited}, then close${gone.wholeFeature ? ` — or pass --keep-package if more waves remain in ${t.feature} (close it later with ${SELF} close-package ${t.feature})` : ''}`);
  // safeguard: refuse to close while newly created stray files/folders sit at epics/ root
  const freshStrays = newRootStrays(root);
  if (freshStrays.length) refuse(`new stray ${plural(freshStrays.length, 'entry')} outside the Forge layout at ${EPICS}/ root (${freshStrays.join(', ')}) — move to docs/, ${IDEAS}/, or ${EPICS}/_next-task-prompt.md, or delete (or run /forge-scrum), then close`);
  // the last question, once the command itself is in order: has each criterion its evidence?
  const notesPath = join(root, dirname(task.path), 'notes.md');
  const notes = lstatSync(notesPath, { throwIfNoEntry: false })?.isFile() ? read(notesPath) : null;
  // the trace a failed run leaves binds: its task is not closed over it
  const failed = why ? '' : saidFailed(notes);
  if (failed) refuse(`this task's notes say it FAILED: ${failed} — finish it, or remove that line when it is no longer true`);
  const lacking = why ? null : missingEvidence(task.acs, notes);
  // the shape is said, with the first id as its example; --unmet is not offered to a light run, which it is refused to
  const how = (id) => `: one line each in notes.md § Self-check, the id first — \`${id}: <what you ran or saw>\`${o.mode === 'forge-light' ? '' : ', or — when the human said to close it as it is — --unmet "<why>"'}`;
  if (lacking && !lacking.section) refuse(`notes.md has no § Self-check, and task.md names ${lacking.ids.join(', ')}${how(lacking.ids[0])}`);
  if (lacking) refuse(`${lacking.ids.map((x) => `${x.id}${x.box ? ' (its box is not ticked)' : x.says ? ` (it says "${x.says}")` : ''}`).join(', ')} ${lacking.ids.length > 1 ? 'have' : 'has'} no evidence${how(lacking.ids[0].id)}`);
  // a light run closed as judged by its tester says what the tester said: a main that skips the tester cannot write that line
  if (o.mode === 'forge-light' && judged === 'light')
    for (const [who, re] of [['Tester', /^\s*[-*]?\s*\**(light )?tester\**\s*:\s*\S/im], ['Adversary', /^\s*[-*]?\s*\**adversary\**\s*:\s*\S/im]])
      if (!re.test(notes ?? '')) refuse(`--judged light, and notes.md has no line \`${who}: <its verdict, what it found>\`: run the two judges (/forge-light § 3) and write what each said there, or close with --judged no`);
  const fileCount = filesUnder(join(root, gone.target)).length;
  // what is deleted for good is said: a file git never had, or whose last edit it does not have
  // (where there is no git at all, none of them was ever in it)
  const held = heldByGit(root, gone.target) ?? new Map(filesUnder(join(root, gone.target)).map((abs) => [abs.slice(root.length + 1).split(sep).join('/'), 'never']));
  const lost = (state) => [...held].filter(([, is]) => is === state).map(([f]) => f.slice(gone.target.length + 1)).sort();
  const carried = commit ? CARRIED.filter((f) => existsSync(join(root, f)) && !ignored(root, f) && git(root, ['status', '--porcelain', '--', f])) : [];
  // only what git knows of the removed folder goes in the commit; a file it never knew simply disappears with the folder
  const tracked = commit ? git(root, ['ls-files', '-z', '--', gone.target]).split('\0').filter(Boolean) : [];
  // a file git holds and that is no longer on disk was deleted by hand before the close: this tool did not remove it, and
  // its deletion goes in the commit all the same — said, so that the commit holds nothing the output did not name
  const alreadyGone = tracked.filter((f) => { try { lstatSync(join(root, f)); return false; } catch { return true; } }).sort(natural);
  const entry = { date, name: t.name, shipped, decisions };
  const made = [];
  let sha = '';
  const indexFile = commit ? resolve(root, git(root, ['rev-parse', '--git-path', 'index'])) : null;

  atomically(root, (tx) => {
    // 1. the sweep queue, by the tool that owns its format — first, so that its refusal leaves nothing to undo
    // (its own file, so that two tasks closed on two branches never write the same one). The tool never overwrites: a file
    // that was already there is not this close's to remove
    // lstat, not exists: a link that points nowhere is still something at that path, and is not this close's to remove
    const there = (rel) => { try { lstatSync(join(root, rel)); return true; } catch { return false; } };
    const hadDir = there(QUEUE); const hadFile = there(queuePath);
    tx.undo.push(() => { if (!hadFile) rmSync(join(root, queuePath), { force: true }); if (!hadDir) { try { rmdirSync(join(root, QUEUE)); } catch { /* it holds something else now */ } } });
    try {
      execFileSync(process.execPath, [join(HERE, 'sweep-queue.mjs'), 'add', '--task', t.name, '--what', shipped, '--mode', mode, '--judged', judged, '--check', oneLine(o.check), '--date', date, '--dir', QUEUE], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (error) { if (error.status === 2) refuse(`the sweep queue refused the entry — ${said(error).replace(/^sweep-queue: /, '')}`); throw new Error(`the sweep queue failed: ${said(error)}`); }
    // 2. the archive file, the ideas — each a follow-up of this task, so of its feature
    tx.create(archivePath, entryText(entry)); made.push(['archive', archivePath]);
    for (const i of ideas) made.push(['idea', newIdea(root, tx, { title: i.title, text: '', from: t.name, date, feature: t.feature })]);
    // 3. the task's folder leaves planned/ — kept aside until the commit is made, so that a failure can put it back
    tx.aside(gone.target, aside);
    // 4. one commit of exactly these paths; whatever else is staged or modified stays as it is
    if (commit) {
      const index = existsSync(indexFile) ? readFileSync(indexFile) : null;
      tx.undo.push(() => { if (index) writeFileSync(indexFile, index); });
      const added = [queuePath, ...made.map(([, p]) => p), ...carried];
      const paths = [...new Set([...added, ...tracked])];
      try {
        lookAgain(root, tracked);
        git(root, ['add', '--', ...added]);
        git(root, ['commit', '-q', '-F', '-', '--only', '--', ...paths], `${messageOf(entry)}${trailers.length ? `\n${trailers.join('\n')}\n` : ''}`);
      } catch (error) { throw new Error(`git did not take the commit (${said(error)})`); }
    }
  });
  if (commit) sha = tryGit(root, ['rev-parse', '--short', 'HEAD']) ?? ''; // read once the commit stands: nothing after it may undo the close

  // the close stands; what was set aside can go
  let litter = '';
  try { rmSync(join(root, aside), { recursive: true }); if (!readdirSync(join(root, ASIDE)).length) rmdirSync(join(root, ASIDE)); } catch (error) { litter = `${aside}/ could not be deleted (${said(error)}) — delete it yourself`; }

  console.log(`backlog: closed ${t.name} — ${shipped}`);
  for (const [kind, path] of made) console.log(`  ${kind.padEnd(8)} ${path}`);
  console.log(`  queue    ${queuePath} (judged: ${judged}${why && o.judged && o.judged !== 'no' ? ` — --unmet; ${o.judged} was given` : ''})`);
  console.log(`  removed  ${gone.target}/ (${plural(fileCount, 'file')}${gone.wholeFeature ? '; no task is left in this feature, its feature.md went with it' : ''})`);
  if (lost('never').length) console.log(`  deleted, never in git: ${lost('never').join(' · ')}`);
  if (lost('edited').length) console.log(`  deleted with an uncommitted edit: ${lost('edited').join(' · ')}`);
  // closed all the same — what shipped is the human's to say — but a status that says the work never started is said: one mistyped id closes a task nobody built
  if (!['in_progress', 'done', 'blocked'].includes(task.status)) console.log(`  ! ${t.name} had ${task.status ? `status ${task.status}` : 'no status'}: closed as shipped all the same`);
  if (alreadyGone.length) console.log(`  also committed: ${plural(alreadyGone.length, 'file')} already deleted, the first: ${alreadyGone[0]}`);
  if (gone.kept) console.log(`  kept     ${PLANNED}/${t.feature}/ — no task is left in it, but ${gone.kept}`);
  for (const f of carried) console.log(`  carried  ${f}`);
  // an entry migration 003 made from a row that named no task may be this task's, queued a second time just now — or other
  // work not swept yet: which, only a reader can say. They are named; no command is printed with one of them in it
  const dated = backlog.queued.map((f) => [/\/(\d{4}-\d{2}-\d{2})--([^/]+)\.md$/.exec(f), f]).filter(([m]) => m).map(([m, f]) => `${m[1]}/${m[2]} (${field(read(join(root, f)) ?? '', 'what') || '—'})`);
  if (dated.length) console.log(`  ! the queue holds ${dated.length === 1 ? '1 entry' : `${dated.length} entries`} from before the three folders, named by a date and a commit: ${dated.slice(0, 5).join(' · ')}${dated.length > 5 ? ` … and ${dated.length - 5} more` : ''}. If one of them is this task's work, it is now queued twice — remove that one: node forge/packs/core/tools/sweep-queue.mjs swept --task <date>/<commit> --by sweep --done. Otherwise leave them`);
  if (litter) console.log(`  !        ${litter}`);
  if (commit) {
    console.log(`  commit   ${sha} ${messageOf(entry).split('\n')[0]}`);
    const left = git(root, ['status', '--porcelain']).split('\n').filter(Boolean);
    if (left.length) console.log(`  left uncommitted — this commit holds only the paths above:\n${left.slice(0, 20).map((l) => `    ${l}`).join('\n')}${left.length > 20 ? `\n    … and ${left.length - 20} more` : ''}`);
  } else console.log(`  nothing committed (${whyNot}) — these paths are yours to commit${trailers.length ? `\n  --trailer not used: add these lines to your own commit\n${trailers.map((l) => `    ${l}`).join('\n')}` : ''}`);
  return 0;
}

/** Explicitly closes an empty package folder (epics/planned/<feature>/) once all its waves are done. */
function cmdClosePackage(root, o, [raw]) {
  const feature = oneLine(raw);
  if (!feature || !NAME.test(feature) || feature.includes('--')) refuse('usage: backlog.mjs close-package <feature> [--no-commit]');
  const fdir = `${PLANNED}/${feature}`;
  const backlog = readBacklog(root);
  const link = [PLANNED, fdir].find((l) => backlog.links.includes(l));
  if (link) refuse(`${link} is a link to somewhere else, not a folder: replace the link by the folder, then close-package`);
  if (!existsSync(join(root, fdir)) || !isDir(join(root, fdir))) refuse(`no package folder ${fdir}/ (${SELF} list)`);
  const openTasks = backlog.tasks.filter((t) => t.feature === feature);
  if (openTasks.length) refuse(`package ${feature} still has ${plural(openTasks.length, 'open task')} (${openTasks.map((t) => t.id).join(', ')}) — close them first`);
  const odd = unfit(root, fdir);
  if (odd) refuse(`${fdir}/ cannot be removed: ${odd}`);
  const entries = names(join(root, fdir)).filter((n) => !LITTER.includes(n));
  const runEvidence = entries.filter((n) => n === RUN_EVIDENCE && lstatSync(join(root, fdir, n)).isDirectory());
  const foreign = entries.filter((n) => !FEATURE_FILES.includes(n) && !runEvidence.includes(n));
  if (foreign.length) refuse(`${fdir}/ still holds ${foreign.join(', ')}: move or delete ${foreign.length === 1 ? 'it' : 'them'}, then close-package`);
  const own = entries.filter((n) => !runEvidence.includes(n)).map((n) => `${fdir}/${n}`);
  let commit = !o['no-commit']; let whyNot = commit ? '' : '--no-commit';
  if (commit && !inRepo(root)) { commit = false; whyNot = 'this folder is not a git repository'; }
  if (commit && ignored(root, fdir)) { commit = false; whyNot = `git ignores ${EPICS}/ here`; }
  if (commit) {
    if (tryGit(root, ['rev-parse', '-q', '--verify', 'HEAD']) === null) refuse('this repository has no commit yet — commit first, or close-package with --no-commit');
    for (const busy of ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD']) if (tryGit(root, ['rev-parse', '-q', '--verify', busy]) !== null) refuse(`git is in the middle of something (${busy}) — finish it first, or close-package with --no-commit`);
    const held = heldByGit(root, fdir);
    const loose = own.filter((f) => held && !ignored(root, f) && held.get(f) !== 'held');
    if (loose.length) refuse(`${loose.map((f) => `${f} ${held.get(f) === 'never' ? 'was never committed' : 'has an uncommitted edit'}`).join(', ')}: commit ${loose.length === 1 ? 'it' : 'them'} first`);
  }
  const cited = citedOutside(root, fdir);
  if (cited) refuse(`${cited}, then close-package`);
  const freshStrays = newRootStrays(root);
  if (freshStrays.length) refuse(`new stray ${plural(freshStrays.length, 'entry')} outside the Forge layout at ${EPICS}/ root (${freshStrays.join(', ')}) — move to docs/, ${IDEAS}/, or ${EPICS}/_next-task-prompt.md, or delete (or run /forge-scrum), then close-package`);
  const aside = `${ASIDE}/${feature}--package`;
  if (existsSync(join(root, aside))) refuse(`${aside}/ exists: an earlier close-package was interrupted — move it back to ${fdir}/ or delete it, then run again`);
  const fileCount = filesUnder(join(root, fdir)).length;
  const tracked = commit ? git(root, ['ls-files', '-z', '--', fdir]).split('\0').filter(Boolean) : [];
  const indexFile = commit ? resolve(root, git(root, ['rev-parse', '--git-path', 'index'])) : null;
  atomically(root, (tx) => {
    tx.aside(fdir, aside);
    if (commit && tracked.length) {
      const index = existsSync(indexFile) ? readFileSync(indexFile) : null;
      tx.undo.push(() => { if (index) writeFileSync(indexFile, index); });
      try {
        lookAgain(root, tracked);
        git(root, ['commit', '-q', '-F', '-', '--only', '--', ...tracked], `Close package ${feature}\n`);
      } catch (error) { throw new Error(`git did not take the commit (${said(error)})`); }
    }
  });
  let litter = '';
  try { rmSync(join(root, aside), { recursive: true }); if (!readdirSync(join(root, ASIDE)).length) rmdirSync(join(root, ASIDE)); } catch (error) { litter = `${aside}/ could not be deleted (${said(error)}) — delete it yourself`; }
  const sha = commit && tracked.length ? tryGit(root, ['rev-parse', '--short', 'HEAD']) ?? '' : '';
  console.log(`backlog: closed package ${feature}`);
  console.log(`  removed  ${fdir}/ (${plural(fileCount, 'file')})`);
  if (litter) console.log(`  !        ${litter}`);
  if (commit && tracked.length) console.log(`  commit   ${sha} Close package ${feature}`);
  else console.log(`  nothing committed (${commit ? 'no tracked file in package folder' : whyNot})`);
  return 0;
}

/* ---------- commands: the archive ---------- */
/** forge/project.md → commands.main_branch, when the project names it. */
function namedMainBranch(root) {
  const block = /^commands:[^\n]*\n((?:[ \t]+[^\n]*\n?|[ \t]*\n)*)/m.exec(read(join(root, 'forge/project.md')) ?? '');
  const line = block && /^[ \t]+main_branch:[ \t]*([^#\n]+)/m.exec(block[1]);
  return line ? line[1].trim().replace(/^["']|["']$/g, '') : '';
}

/** The main branch, and the refs that hold it here: the local branch and the remote's. */
function mainBranch(root) {
  if (gitIsSilent() || !inRepo(root)) return { branch: null, refs: [] };
  const remotes = (tryGit(root, ['remote']) ?? '').split('\n').filter(Boolean).sort((a, b) => (b === 'origin') - (a === 'origin'));
  const refsOf = (name) => [`refs/heads/${name}`, ...remotes.map((r) => `refs/remotes/${r}/${name}`)].filter((ref) => tryGit(root, ['rev-parse', '-q', '--verify', `${ref}^{commit}`]) !== null);
  let branch = namedMainBranch(root);
  if (!branch) for (const r of remotes) { const head = tryGit(root, ['symbolic-ref', '-q', '--short', `refs/remotes/${r}/HEAD`]); if (head) { branch = head.slice(r.length + 1); break; } }
  if (!branch) branch = ['main', 'master'].find((name) => refsOf(name).length) ?? '';
  return { branch: branch || null, refs: branch ? refsOf(branch) : [] };
}

const MOVED = 'moved since — the closing commit cannot be told apart';

/**
 * archive file → the commit that created it on the main branch: Map(path → { commit, subject }), or { commit: null, unknown }
 * when git cannot know. One walk of git's history for all of them. An entry moved inside the archive (filed under another
 * year) keeps the commit that first created it: renames are followed back. One that was moved and edited in a single commit
 * is not a rename for git: it is said to have moved (`unknown`), never given the commit of the move.
 */
export function commitsOf(root = process.cwd(), refs = mainBranch(root).refs) {
  const by = new Map();
  if (!refs.length) return by;
  // in a shallow clone the oldest commit git has seems to create every file it holds: what it "created" cannot be known
  const boundary = new Set(tryGit(root, ['rev-parse', '--is-shallow-repository']) === 'true' ? (read(resolve(root, git(root, ['rev-parse', '--git-path', 'shallow']))) ?? '').split('\n').filter(Boolean) : []);
  const out = tryGit(root, ['log', '-M', '--diff-filter=ARD', '--name-status', '--relative', '--format=%x00%H%x09%s', ...refs, '--', ARCHIVE]) ?? '';
  const now = new Map(); // an older name → the path that file has today
  const fileName = (path) => path.slice(path.lastIndexOf('/') + 1);
  for (const record of out.split('\0').filter(Boolean)) {
    const [head, ...lines] = record.split('\n'); const [commit, subject] = [head.slice(0, head.indexOf('\t')), head.slice(head.indexOf('\t') + 1)];
    const changes = lines.filter(Boolean).map((l) => l.split('\t'));
    // the same file name removed in one place of the archive and created in another by one commit: the entry was moved and
    // edited so much that git no longer sees a rename. That commit did not close the task, and which one did is not followed
    const removed = new Set(changes.filter(([status]) => status === 'D').map(([, from]) => fileName(from)));
    for (const [status, from, to] of changes) {
      if (status === 'D') continue;
      if (status.startsWith('R')) { const path = now.get(to) ?? to; if (!by.has(path)) now.set(from, path); continue; }
      const path = now.get(from) ?? from;
      if (by.has(path)) continue; // newest first: the last time it was created
      if (boundary.has(commit)) by.set(path, { commit: null, subject: null, unknown: 'a shallow clone: git has no history before this point here (git fetch --unshallow)' });
      else if (removed.has(fileName(from))) by.set(path, { commit: null, subject: null, unknown: MOVED });
      else by.set(path, { commit, subject });
    }
  }
  return by;
}

/** What `archive` shows: { main_branch, entries } — the closed tasks, newest first, each with its commit on the main branch. */
export function archiveEntries(root = process.cwd(), { feature = null } = {}) {
  const main = mainBranch(root); const by = commitsOf(root, main.refs);
  const silent = gitIsSilent() ? GIT_SILENT : null; // asked, and no answer: no entry is said to be "not on the main branch"
  const entries = readBacklog(root).archive.filter((e) => !feature || feature.includes(e.feature)).map((e) => ({ ...e, commit: silent ? null : by.get(e.path)?.commit ?? null, subject: silent ? null : by.get(e.path)?.subject ?? null, commit_unknown: silent ?? by.get(e.path)?.unknown ?? null }));
  // a project that came from the layout before the three folders: its earlier closes are in the file migration 002 kept whole
  return { main_branch: main.branch, entries, earlier: !feature && existsSync(join(root, KEPT_JOURNAL)) ? KEPT_JOURNAL : null };
}
const NOT_YET = 'not on the main branch yet';
export const NO_MAIN = 'none found — name it in forge/project.md → commands.main_branch'; // the one wording, for `archive` and the board
/** Which commit closed an entry, in words: its short number, or why there is none to give. The one wording, for every reader. */
export const where = (e) => (e.commit ? e.commit.slice(0, 9) : e.commit_unknown === MOVED ? MOVED : e.commit_unknown ? `commit cannot be known — ${e.commit_unknown}` : NOT_YET);

function cmdArchive(root, o) {
  const data = archiveEntries(root, { feature: csv(o.feature) });
  if (o.json) { console.log(JSON.stringify(data, null, 2)); return 0; }
  for (const e of data.entries) console.log(`  ${e.date || '(no date)'} · ${e.name} · ${e.shipped || '(unreadable first line)'} · ${where(e)}`);
  console.log(`backlog: ${plural(data.entries.length, 'closed task')} in ${ARCHIVE}/ · main branch: ${data.main_branch ?? NO_MAIN}${data.earlier ? ` · closed before the three folders: ${data.earlier}` : ''}`);
  return 0;
}

function entryOf(root, raw) {
  const t = taskName(raw);
  const found = archiveEntries(root, { feature: [t.feature] }).entries.filter((e) => e.name === t.name);
  if (!found.length) refuse(`${t.name} has no archive file in ${ARCHIVE}/ (${SELF} archive)`);
  return found[0];
}

function cmdShow(root, o, [raw]) {
  const e = entryOf(root, raw);
  process.stdout.write(read(join(root, e.path)).replace(/\n*$/, '\n'));
  console.log(`\n${e.path}`);
  if (!e.commit) { console.log(where(e)); return 0; }
  console.log(`commit ${e.commit}\n`);
  console.log(git(root, ['show', '-s', '--format=%B', e.commit]).trimEnd());
  return 0;
}

/* ---------- commands: check ---------- */
/**
 * What `check` says of a task that has not started and has no acceptance criterion. Moving it to ideas is named only when its
 * folder holds nothing but task.md: what else is there is named, and nothing says to delete it.
 */
function notDetailed(root, t) {
  const sh = (v) => `'${String(v).replace(/'/g, `'\\''`)}'`;
  const goal = oneLine(t.goal); const dir = `${PLANNED}/${t.name}`;
  const beside = filesUnder(join(root, dir)).map((abs) => abs.slice(join(root, dir).length + 1).split(sep).join('/')).filter((f) => f !== 'task.md');
  // a title the command would take for an option, or make no file name from, is given after the task's id
  const title = !t.title || t.title.startsWith('-') || !slug(t.title) ? oneLine(`${t.id} ${t.title}`) : t.title;
  return {
    what: `${t.name} is not detailed (no acceptance criteria in ${t.path})`,
    fix: `write its acceptance criteria in ${t.path} (/forge-plan ${t.name})${beside.length ? ` — its folder also holds ${beside.join(', ')}` : `, or move it to ideas — ${SELF} idea ${sh(title)} --feature ${sh(t.feature)}${t.depends_on.length ? ` --depends ${sh(t.depends_on.join(','))}` : ''}${t.areas.length ? ` --areas ${sh(t.areas.join(','))}` : ''}${goal ? ` --text ${sh(goal)}` : ''}, then delete ${dir}/`}`,
  };
}

/** What was forgotten: [{ kind, path, what, fix }]. Reads only. */
export function check(root = process.cwd()) {
  const backlog = readBacklog(root); const found = [];
  const add = (kind, path, what, fix) => found.push({ kind, path, what, fix });
  const closedKeys = new Map(); for (const e of backlog.archive) closedKeys.set(e.key, [...(closedKeys.get(e.key) ?? []), e]);
  // an archive file proves a close only when it names the task: a malformed one is its own finding, never a reason to remove
  const proof = (key) => (closedKeys.get(key) ?? []).find((e) => e.valid);
  const mv = (from, to) => `git mv "${from}" "${to}"`;

  for (const t of backlog.tasks) {
    const dir = `${PLANNED}/${t.name}/`;
    if (proof(keyOf(t))) add('archived-folder', dir, `${t.name} is already archived (${proof(keyOf(t)).path}) and its folder is still there`, `${SELF} check --fix — it removes the folder when git holds every file of it as it is; otherwise look, then delete it yourself`);
    else if (notStartable(t)) add('not-detailed', dir, notDetailed(root, t).what, notDetailed(root, t).fix);
    else if (t.status === 'done') add('done-in-planned', dir, `${t.name} has status done and is still in planned/ — close it, unless its run's end review has not happened yet`, `${SELF} close ${t.name} --shipped "<one sentence of what shipped>" --mode <the command that ran>`);
    if (closable(t.feature) && !closable(t.id)) add('unclosable-name', dir, `the task id "${t.id}" cannot be closed: letters, digits, . _ - only, and no "--"`, mv(`${PLANNED}/${t.name}`, `${PLANNED}/${t.feature}/${closableName(t.id)}`));
    for (const a of t.wrong_areas) add('wrong-area', t.path, `${t.name} names the area "${a}": a part is letters, digits, - and _ only, so it is read as a bare \`shared\` and runs alone`, `write \`shared:<part>\` with such a part (shared:db), or plain \`shared\`, in ${t.path}`);
    for (const d of t.dependencies.filter((x) => x.state === 'unknown')) add('unknown-dependency', t.path, `${t.name} depends on ${d.dep}, which exists nowhere (neither planned nor archived)`, backlog.ideas.some((i) => i.slug === d.dep) ? `it is an idea, not planned yet: plan it first (/forge-plan ${d.dep}), or remove it from depends_on in ${t.path}` : `closed before the three folders? it is done: remove it from depends_on in ${t.path} — else correct the name there`);
  }
  for (const loop of cycles(backlog)) add('dependency-cycle', backlog.tasks.find((t) => t.name === loop[0]).path, `${loop.join(' → ')}: each waits for the other, for ever`, `remove one of these from a depends_on (${loop.slice(0, -1).map((n) => backlog.tasks.find((t) => t.name === n).path).join(', ')})`);
  for (const f of backlog.features) {
    if (!closable(f.name)) add('unclosable-name', `${f.path}/`, `the feature name "${f.name}" cannot be closed: letters, digits, . _ - only, and no "--"`, mv(f.path, `${PLANNED}/${closableName(f.name)}`));
    // what a merge brings back after a close: a review, notes — and no task.md
    for (const id of f.folders_without_task.filter((x) => !backlog.links.includes(`${f.path}/${x}/task.md`))) add('folder-without-task', `${f.path}/${id}/`, proof(`${f.name}--${id}`) ? `a folder with no task.md — ${f.name}/${id} is archived (${proof(`${f.name}--${id}`).path}): a leftover of its close` : 'a folder with no task.md: not a task', proof(`${f.name}--${id}`) ? 'look at what it holds, then delete it' : `give it its task.md, or delete it`);
  }
  for (const f of backlog.features.filter((x) => !x.tasks && !backlog.ideas.some((i) => i.feature === x.name))) add('empty-feature', `${f.path}/`, `the feature ${f.name} has no task`, `plan a task in it (/forge-plan) or close the package (${SELF} close-package ${f.name})`);
  const lower = new Map(); for (const t of backlog.tasks) lower.set(t.name.toLowerCase(), [...(lower.get(t.name.toLowerCase()) ?? []), t]);
  for (const same of [...lower.values()].filter((l) => l.length > 1)) add('same-name', same.map((t) => t.path).join(' · '), `${same.length} tasks have the same name but for the case: ${same.map((t) => t.name).join(', ')}`, 'rename one of the folders');
  for (const same of [...closedKeys.values()].filter((l) => l.length > 1)) add('same-name', same.map((e) => e.path).join(' · '), `${same[0].name} was closed ${same.length} times: two tasks had the same name`, 'keep one archive file; give the other task its own id in its file name and first line');
  for (const l of backlog.links) add('link', l, 'is a link: Forge does not follow links', 'replace it by the file or the folder it points to, or remove it');
  for (const f of backlog.queued) { try { readFileSync(join(root, f)); } catch { add('queue-unreadable', f, 'a file of the sweep queue that cannot be read: it is left out of the queue', 'look at what it is, then replace it or remove it'); } }
  for (const i of backlog.ideas) for (const a of i.wrong_areas) add('wrong-area', i.path, `the idea ${i.slug} names the area "${a}": a part is letters, digits, - and _ only, so it is read as a bare \`shared\``, `write \`shared:<part>\` with such a part (shared:db), or plain \`shared\`, in ${i.path}`);
  for (const e of backlog.archive) for (const p of e.problems) add('archive-malformed', e.path, p, `rewrite it: line 1 "<date> · <feature>/<task-id> · <one sentence>", then at most ${DECISIONS_MAX} lines "  - <decision>"`);

  // one walk of epics/ for what is in no folder of the layout
  const stray = []; const old = [];
  const walk = (rel, depth) => {
    if (depth > 8) return;
    for (const name of names(join(root, rel))) {
      if (name.startsWith('.') || name === 'node_modules') continue;
      const path = `${rel}/${name}`;
      if (isLink(join(root, path))) continue; // never followed: the ones the layout reads are named above
      if (!isDir(join(root, path))) { if (name === 'task.md' && !/^epics\/planned\/[^/]+\/[^/]+\/task\.md$/.test(path)) stray.push(path); continue; }
      const outside = ![PLANNED, ARCHIVE, IDEAS, `${EPICS}/sweeps`, `${EPICS}/explore`].some((own) => path.startsWith(`${own}/`)); // a report may hold any folder
      if (outside && (name === 'features' || name === 'tasks')) old.push(path); // the top-most one is enough…
      walk(path, depth + 1); // …but a task.md below it is still looked for
    }
  };
  walk(EPICS, 0);
  // A project below the current layout is refused before this is read (olderLayout): what is found here of an older layout
  // came back afterwards, with a branch worked or closed the old way — the migration has nothing to do, the remedy is by hand.
  for (const path of stray) {
    const was = path.startsWith(`${PLANNED}/`) ? null : /(?:^|\/)([^/]+)\/tasks\/([^/]+)\/task\.md$/.exec(path); // a task folder as the older layouts held it, under its feature's folder
    const to = was && `${PLANNED}/${was[1]}/${was[2]}`;
    add('misplaced-task', path, 'a task.md outside planned/<feature>/<task-id>/', to && !existsSync(join(root, to)) ? `the layout before the three folders, back with a branch: ${existsSync(join(root, dirname(to))) ? '' : `mkdir -p ${dirname(to)} && `}${mv(dirname(path), to)}` : dirname(path) === EPICS ? `give it its folder: mkdir -p ${PLANNED}/<feature>/<task-id> && mv ${path} ${PLANNED}/<feature>/<task-id>/ — or delete it if it is a leftover` : `move its folder: git mv ${dirname(path)} ${PLANNED}/<feature>/<task-id> — or delete it if it is a leftover`);
  }
  if (existsSync(join(root, EPICS, 'decisions.md'))) add('old-layout', `${EPICS}/decisions.md`, 'the journal of the layout before the three folders, back with a branch closed the old way', `give each of the entries added since the migration its archive file (${ARCHIVE}/<year>/<feature>--<task-id>.md, line 1 "<date> · <feature>/<task-id> · <one sentence>"), then git rm ${EPICS}/decisions.md`);
  // the word left for the next session: a path it names that is no longer there (a migration moved it, a close removed it)
  for (const gone of new Set([...(isLink(join(root, CARRIED[0])) ? '' : read(join(root, CARRIED[0])) ?? '').matchAll(/[A-Za-z0-9_.\/-]+\/(?:task|feature)\.md/g)].map((m) => m[0]).filter((p) => !existsSync(join(root, p)) && !existsSync(join(root, EPICS, p))))) add('stale-pointer', CARRIED[0], `it points at ${gone}, which is not there`, `rewrite it without the path: what is next is asked of ${SELF} next`);
  if (existsSync(join(root, OLD_QUEUE)) && !isDir(join(root, OLD_QUEUE))) add('old-layout', OLD_QUEUE, `the sweep queue as one table: it is now one file per closed task, in ${QUEUE}/`, `it came back with a branch closed the old way: queue each of its rows, every value copied from the row (node forge/packs/core/tools/sweep-queue.mjs add --task <feature>/<task-id> --what "…" --mode … --judged … --check "…" --date …), then delete it`);
  for (const path of old.filter((p) => !old.some((q) => p.startsWith(`${q}/`)))) {
    const files = filesUnder(join(root, path));
    // a folder that holds nothing but misplaced task files is already said, once, by those lines
    if (files.length && files.every((f) => f.endsWith('task.md') && stray.some((s) => join(root, s) === f))) continue;
    add('old-layout', `${path}/`, 'a folder of the layout before the three folders', 'move what it still holds, then remove it');
  }
  for (const name of names(join(root, ASIDE))) add('interrupted-close', `${ASIDE}/${name}/`, 'a close was interrupted and left the task folder aside', `move it back to ${PLANNED}/<feature>/ and close again, or delete it if ${ARCHIVE}/ has its file`);
  // unknown files or folders sitting directly at epics/ root (skip anything already covered above)
  for (const s of scanRootStrays(root)) {
    const base = s.path.replace(/\/$/, '');
    if (found.some((f) => f.path === base || f.path === `${base}/` || f.path.startsWith(`${base}/`))) continue;
    add('stray-in-epics', s.path, `${s.type === 'dir' ? 'folder' : 'file'} outside the Forge layout (${s.category})`, `${s.suggestion} — or run /forge-scrum`);
  }
  return found;
}

/** Why `check --fix` may not remove an archived task's folder — null when it may: git gives back every file of it. */
function notFixable(root, task, backlog) {
  const entries = backlog.archive.filter((e) => e.key === keyOf(task));
  if (entries.length !== 1 || !entries[0].valid) return 'its archive file is not the only one, or does not name it';
  if (!inRepo(root) || tryGit(root, ['rev-parse', '-q', '--verify', 'HEAD']) === null) return 'git cannot say what it holds of the folder (no repository, or no commit)';
  if (lstatSync(join(root, PLANNED, task.feature, task.id)).isSymbolicLink()) return 'it is a link to somewhere else, not a folder';
  const odd = unfit(root, `${PLANNED}/${task.name}`);
  if (odd) return odd;
  const held = heldByGit(root, `${PLANNED}/${task.name}`);
  if (!held) return 'git cannot say what it holds of the folder (no repository, or no commit)';
  const loose = [...held].filter(([, is]) => is !== 'held').map(([f, is]) => `${f} (${is === 'never' ? 'never committed' : 'an uncommitted edit'})`);
  return loose.length ? `git could not give back ${loose.join(', ')}` : citedOutside(root, `${PLANNED}/${task.name}`);
}

function cmdCheck(root, o) {
  let found = check(root); const fixed = []; const notFixed = [];
  if (o.fix) {
    // the one case with nothing to decide: a well-formed archive file names the task, and git holds its whole folder as it is.
    // Only the task's folder: never its feature's, never a feature.md.
    const backlog = readBacklog(root);
    for (const f of found.filter((x) => x.kind === 'archived-folder')) {
      const task = backlog.tasks.find((t) => `${PLANNED}/${t.name}/` === f.path);
      const why = notFixable(root, task, backlog);
      if (why) { notFixed.push({ path: f.path, why }); continue; }
      // a file git was told to assume unchanged is the same as git's here (it was compared): git must still see it go
      lookAgain(root, git(root, ['ls-files', '-z', '--', `${PLANNED}/${task.name}`]).split('\0').filter(Boolean));
      rmSync(join(root, PLANNED, task.feature, task.id), { recursive: true });
      fixed.push(f.path);
    }
    found = check(root);
  }
  if (o.json) { console.log(JSON.stringify({ findings: found, fixed, not_fixed: notFixed }, null, 2)); return found.length ? 3 : 0; }
  for (const path of fixed) console.log(`backlog: removed ${path} — its task is in the archive and git holds its files; the removal goes with your next commit`);
  for (const n of notFixed) console.log(`backlog: not removed ${n.path} — ${n.why}: look at it, then delete it yourself`);
  if (o.quiet) { for (const f of found) console.log(`forge: ${f.path} — ${f.what} → ${f.fix}`); return found.length ? 3 : 0; }
  for (const f of found) console.log(`  ${f.path} — ${f.what}\n    → ${f.fix}`);
  console.log(found.length ? `backlog: ${plural(found.length, 'thing')} to put right` : 'backlog: nothing was forgotten');
  return found.length ? 3 : 0;
}

/* ---------- commands: the optional git hooks ---------- */
function cmdHooks(root, o, [action]) {
  if (!['status', 'install', 'remove'].includes(action)) refuse('usage: backlog.mjs hooks status | install | remove');
  if (!inRepo(root)) refuse('this folder is not a git repository — there is no hook to speak of');
  const source = join(HERE, '..', '..', '..', 'hooks', 'git');
  const hooksDir = resolve(root, git(root, ['rev-parse', '--git-path', 'hooks']));
  const top = git(root, ['rev-parse', '--show-toplevel']);
  // what already runs this repository's hooks: the tool never takes its place
  const managers = [
    [tryGit(root, ['config', '--get', 'core.hooksPath']), 'core.hooksPath is set'],
    [existsSync(join(top, '.husky')), 'husky (.husky/)'],
    [['lefthook.yml', 'lefthook.yaml', '.lefthook.yml', '.lefthook.yaml', 'lefthook.toml', 'lefthook.json'].some((f) => existsSync(join(top, f))), 'lefthook'],
    [existsSync(join(top, '.pre-commit-config.yaml')), 'pre-commit (.pre-commit-config.yaml)'],
  ].filter(([here]) => here).map(([, name]) => name);
  const state = HOOKS.map((name) => {
    const path = join(hooksDir, name); const text = read(path);
    // ours only when it is, byte for byte, the hook this Forge ships: one the user edited since is theirs
    return { name, path, state: text === null ? 'absent' : text === read(join(source, name)) ? 'forge' : text.split('\n').some((l) => l.startsWith(`# ${HOOK_MARK} `)) ? 'edited' : 'other' };
  });
  const byHand = `add this line to your own ${HOOKS.join(' and ')} hooks instead:  ${HOOK_LINE}`;

  if (action === 'status') {
    for (const h of state) console.log(`  ${h.name.padEnd(10)} ${h.state === 'forge' ? 'installed (Forge)' : h.state === 'edited' ? "a Forge hook that was edited, or an older Forge's — left alone" : h.state === 'other' ? 'another hook is there — left alone' : 'not installed'}`);
    if (managers.length) console.log(`  hooks are managed here by: ${managers.join(', ')} — ${byHand}`);
    return 0;
  }
  if (action === 'install') {
    if (managers.length) refuse(`hooks are managed here by ${managers.join(', ')}: nothing was installed — ${byHand}`);
    const edited = state.filter((h) => h.state === 'edited');
    if (edited.length) refuse(`${edited.map((h) => h.path).join(' and ')} ${edited.length === 1 ? 'is a Forge hook that was' : 'are Forge hooks that were'} edited since, or installed by an older Forge: nothing was replaced — delete ${edited.length === 1 ? 'it' : 'them'} yourself if nothing in ${edited.length === 1 ? 'it' : 'them'} is yours, then install again`);
    const other = state.filter((h) => h.state === 'other');
    if (other.length) refuse(`${other.map((h) => h.path).join(' and ')} already exist${other.length === 1 ? 's' : ''} and ${other.length === 1 ? 'is' : 'are'} not Forge's: nothing was installed or replaced — ${byHand}`);
    for (const h of state) if (!existsSync(join(source, h.name))) refuse(`forge/hooks/git/${h.name} is missing from this Forge`);
    mkdirSync(hooksDir, { recursive: true });
    for (const h of state) { writeFileSync(h.path, readFileSync(join(source, h.name))); chmodSync(h.path, 0o755); }
    console.log(`backlog: hooks installed in ${hooksDir} (${HOOKS.join(', ')}) — they run "${SELF} check --quiet", print what was forgotten, and never block git`);
    return 0;
  }
  const ours = state.filter((h) => h.state === 'forge');
  for (const h of ours) unlinkSync(h.path);
  console.log(`backlog: ${ours.length ? `removed ${ours.map((h) => h.name).join(', ')}` : 'no Forge hook was installed'}${state.some((h) => h.state === 'other' || h.state === 'edited') ? ' — the other hooks, and a Forge hook that was edited, were left alone' : ''}`);
  return 0;
}

/* ---------- commands: status (0-token progress + linked worktrees) ---------- */
/** Linked git worktrees besides the primary checkout, with uncommitted counts and recovery hint. */
function linkedWorktrees(root) {
  if (!inRepo(root)) return [];
  const raw = tryGit(root, ['worktree', 'list', '--porcelain']);
  if (!raw) return [];
  const trees = [];
  let cur = null;
  for (const line of raw.split('\n')) {
    if (line.startsWith('worktree ')) { if (cur) trees.push(cur); cur = { path: line.slice(9), branch: null, head: null }; }
    else if (line.startsWith('HEAD ') && cur) cur.head = line.slice(5, 12);
    else if (line.startsWith('branch ') && cur) cur.branch = line.slice(7).replace(/^refs\/heads\//, '');
  }
  if (cur) trees.push(cur);
  // index 0 is the main worktree; any linked worktree is reported with its dirty count and recovery command
  return trees.slice(1).map((w) => {
    if (!existsSync(w.path)) return { ...w, dirty_count: 0, missing: true, recovery: 'git worktree prune' };
    const status = tryGit(w.path, ['status', '--porcelain']);
    const dirty = status ? status.split('\n').filter(Boolean).length : 0;
    return { ...w, dirty_count: dirty, missing: false, recovery: dirty ? `git -C ${JSON.stringify(w.path)} add -A && git -C ${JSON.stringify(w.path)} commit -m "wip: cut"` : null };
  });
}

/**
 * Snapshot of the backlog and linked worktrees with no model: progress counts (closed/total/%),
 * per-package breakdown (package number/total, task position k/N out of how many the package had,
 * human titles, and merge_stop), active/ready/waiting/blocked/done tasks, git HEAD, and linked worktrees.
 */
export function backlogStatus(root = process.cwd()) {
  const backlog = readBacklog(root);
  const next = nextTasks(root, { n: Math.max(backlog.tasks.length, 1) });
  const validArchive = backlog.archive.filter((e) => e.valid);
  const closed = validArchive.length;
  const open = backlog.tasks.length;
  const total = closed + open;
  const head = inRepo(root) ? tryGit(root, ['log', '-1', '--format=%h %cs %s']) : null;
  const openFeatures = backlog.features.filter((f) => f.tasks > 0);
  const ofPackages = openFeatures.length;
  const packages = openFeatures.map((f, idx) => {
    const fOpen = backlog.tasks.filter((t) => t.feature === f.name);
    const fClosed = validArchive.filter((e) => e.feature === f.name);
    const allIds = [...new Set([...fClosed.map((e) => e.id), ...fOpen.map((t) => t.id)])].sort(natural);
    const pkgTotal = allIds.length;
    return {
      name: f.name,
      title: f.title,
      number: idx + 1,
      of: ofPackages,
      closed: fClosed.length,
      open: fOpen.length,
      total: pkgTotal,
      merge_stop: f.merge_stop || 'end of package',
      tasks: fOpen.map((t) => ({
        name: t.name,
        id: t.id,
        title: t.title,
        status: t.status,
        position: allIds.indexOf(t.id) + 1,
        of: pkgTotal,
      })),
    };
  });
  return {
    closed, open, total, percent: total ? Math.round((closed / total) * 100) : 0,
    packages,
    in_progress: next.in_progress.map((t) => t.name),
    ready: next.ready.map((t) => t.name),
    waiting: next.waiting.length,
    blocked: next.blocked,
    done_unclosed: next.done_unclosed,
    head,
    worktrees: linkedWorktrees(root),
  };
}

function cmdStatus(root, o) {
  const s = backlogStatus(root);
  if (o.json) { console.log(JSON.stringify(s, null, 2)); return 0; }
  const extra = [s.packages.length > 1 && `${s.packages.length} packages`, s.blocked.length && `${s.blocked.length} blocked`, s.done_unclosed.length && `${s.done_unclosed.length} done (unclosed)`].filter(Boolean);
  console.log(`backlog: ${s.closed}/${s.total} (${s.percent}%) closed · ${s.in_progress.length} in progress · ${s.ready.length} ready · ${s.waiting} waiting${extra.length ? ` · ${extra.join(' · ')}` : ''}`);
  for (const p of s.packages) {
    const num = p.of > 1 ? `${p.number}/${p.of}` : `${p.number}`;
    const label = p.title && p.title !== p.name ? `${p.name} — ${p.title}` : p.name;
    console.log(`  package ${num} (${label}): ${p.closed}/${p.total} closed · merge stop: ${p.merge_stop}`);
    for (const t of p.tasks) {
      const title = t.title ? ` — ${t.title}` : '';
      console.log(`    ${t.position}/${t.of} [${t.status}]${title} (${t.name})`);
    }
  }
  if (s.head) console.log(`  head: ${s.head}`);
  for (const w of s.worktrees) {
    const tag = w.missing ? 'missing' : w.dirty_count ? `${plural(w.dirty_count, 'dirty file')}` : 'clean';
    console.log(`  worktree: ${w.path} (${w.branch ?? w.head ?? 'detached'}, ${tag})${w.recovery ? ` → ${w.recovery}` : ''}`);
  }
  return 0;
}

/* ---------- safeguard & 0-token audit (for /forge-scrum) ---------- */
function isCanonicalRoot(name, dir) {
  return dir ? ROOT_DIRS.has(name) : ROOT_FILES.has(name);
}

/** Classify a direct child of epics/ outside the Forge layout, with a 0-token preview and suggested destination. */
function classifyStray(root, name, dir) {
  const rel = `${EPICS}/${name}`;
  const abs = join(root, rel);
  let category = dir ? 'stray-folder' : 'stray-file';
  let suggestion = dir
    ? 'move active tasks to epics/planned/<feature>/, durable docs to docs/, or delete if obsolete'
    : 'move to docs/ if durable, turn into an idea (backlog.mjs idea), or delete if temporary';
  if (/(?:^|[-_])(brief|briefs|spec|specs|design|mockup|mockups)(?:$|[-_.])/i.test(name)) {
    category = 'briefs';
    suggestion = 'move outside epics/ (e.g. docs/briefs/) and cite it from docs/vision.md or task.md';
  } else if (!dir && /(?:reste|todo|status|roadmap|backlog|lots|plan|index|recap|summary|progress|avancement)/i.test(name)) {
    category = 'manual-index';
    suggestion = 'absorb unplanned items as ideas (backlog.mjs idea), then delete it — backlog.mjs status/next replaces manual lists';
  } else if (!dir && /(?:session|next|handoff|reprise|prompt|parallel|branch|question)/i.test(name)) {
    category = 'session-note';
    suggestion = 'fold what still matters into epics/_next-task-prompt.md or epics/ideas/, then delete it';
  } else if (dir && /^(?:[A-Z]-|epic-|feature-)/.test(name)) {
    category = 'old-epic-folder';
    suggestion = 'move active tasks into epics/planned/<feature>/, durable docs into docs/, then remove the folder';
  }
  let lines = 0; let preview = ''; let files = [];
  if (dir) {
    const inside = filesUnder(abs).map((f) => f.slice(abs.length + 1).replaceAll(sep, '/'));
    files = inside.slice(0, 5);
    preview = inside.length ? `${plural(inside.length, 'file')} (${files.join(', ')}${inside.length > 5 ? ', …' : ''})` : 'empty folder';
  } else {
    const text = read(abs);
    if (text !== null) {
      const split = text.split('\n');
      lines = split.length;
      preview = oneLine(split.find((l) => l.trim()) ?? '').slice(0, 100);
    }
  }
  return { path: dir ? `${rel}/` : rel, name, type: dir ? 'dir' : 'file', category, lines, files, preview, suggestion };
}

/** Direct children of epics/ outside the canonical Forge layout (dotfiles, links, and system litter skipped). */
function scanRootStrays(root) {
  const dirPath = join(root, EPICS);
  if (!existsSync(dirPath) || isLink(dirPath) || !isDir(dirPath)) return [];
  const out = [];
  for (const name of names(dirPath)) {
    if (name.startsWith('.') || name === 'node_modules' || LITTER.includes(name)) continue;
    const rel = `${EPICS}/${name}`;
    if (isLink(join(root, rel))) continue;
    const dir = isDir(join(root, rel));
    if (isCanonicalRoot(name, dir)) continue;
    out.push(classifyStray(root, name, dir));
  }
  return out;
}

/** Newly created (untracked or staged-added) stray entries at epics/ root — blocks close without breaking legacy repos. */
function newRootStrays(root) {
  const dirPath = join(root, EPICS);
  if (!existsSync(dirPath) || isLink(dirPath) || !isDir(dirPath)) return [];
  if (!inRepo(root) || ignored(root, EPICS)) return [];
  const raw = tryGit(root, ['status', '--porcelain', '-z', '-uall', '--', EPICS]);
  if (!raw) return [];
  const recs = raw.split('\0');
  const found = new Set();
  for (let i = 0; i < recs.length; i++) {
    const rec = recs[i];
    if (rec.length < 4) continue;
    const xy = rec.slice(0, 2);
    const p = rec.slice(3);
    if (xy[0] === 'R' || xy[0] === 'C') i++; // skip source path in -z rename/copy record
    if (xy !== '??' && xy[0] !== 'A' && xy[1] !== 'A') continue;
    if (!p.startsWith(`${EPICS}/`)) continue;
    const top = p.slice(EPICS.length + 1).split('/')[0];
    if (!top || top.startsWith('.') || top === 'node_modules' || LITTER.includes(top)) continue;
    const topRel = `${EPICS}/${top}`;
    if (isLink(join(root, topRel))) continue;
    const dir = isDir(join(root, topRel));
    if (isCanonicalRoot(top, dir)) continue;
    found.add(dir ? `${topRel}/` : topRel);
  }
  return [...found].sort(natural);
}

/**
 * 0-token chaos & layout audit for /forge-scrum: migrations, check findings, classified stray root entries,
 * canonical docs, git hooks status, non-blocking naming/merge_stop hints, and ordered refactor steps.
 */
export function auditBacklog(root = process.cwd()) {
  const projectText = read(join(root, 'forge/project.md'));
  const latest = latestLayout();
  const { level: current } = projectText === null ? { level: null } : layoutIn(projectText);
  const oldMsg = olderLayout(root);
  const layout = { current, latest, needs_migration: oldMsg !== null, message: oldMsg };
  const findings = check(root);
  const strays = scanRootStrays(root);
  const docs = {
    project: existsSync(join(root, 'forge/project.md')),
    vision: existsSync(join(root, 'docs/vision.md')),
    features: existsSync(join(root, 'docs/features.md')),
    lessons: existsSync(join(root, 'docs/lessons.md')),
  };
  let hooksInstalled = false;
  if (inRepo(root)) {
    const hooksDirRaw = tryGit(root, ['rev-parse', '--git-path', 'hooks']);
    if (hooksDirRaw) {
      const hooksDir = resolve(root, hooksDirRaw);
      hooksInstalled = HOOKS.every((h) => (read(join(hooksDir, h)) ?? '').includes(HOOK_MARK));
    }
  }
  const backlog = readBacklog(root);
  const bareCode = /^[A-Za-z]{1,2}\d+(?:\.\d+)?[a-z]?$/;
  const naming = {
    cryptic_packages: backlog.features.filter((f) => f.tasks > 0 && bareCode.test(f.name)).map((f) => f.name),
    cryptic_tasks: backlog.tasks.filter((t) => bareCode.test(t.id) || bareCode.test(t.title)).map((t) => t.name),
    missing_merge_stop: backlog.features.filter((f) => f.tasks > 0 && !f.merge_stop).map((f) => f.name),
  };
  const steps = [];
  if (layout.needs_migration) steps.push('Run node forge/packs/core/tools/migrate.mjs plan (then apply after approval) to reach the latest layout');
  if (findings.some((f) => f.kind === 'archived-folder')) steps.push(`Run ${SELF} check --fix to remove already-archived task folders held by git`);
  if (strays.length) steps.push(`Triage ${plural(strays.length, 'stray entry')} at ${EPICS}/ root (move briefs to docs/, absorb lists into ${IDEAS}/ or _next-task-prompt.md, delete obsolete notes)`);
  const otherChecks = findings.filter((f) => f.kind !== 'archived-folder' && f.kind !== 'stray-in-epics');
  if (otherChecks.length) steps.push(`Resolve ${plural(otherChecks.length, 'remaining check finding')} (${[...new Set(otherChecks.map((f) => f.kind))].join(', ')})`);
  if (inRepo(root) && !hooksInstalled) steps.push(`Install optional git safeguard hooks: ${SELF} hooks install`);
  if (!docs.vision) steps.push('Run /forge-init to establish docs/vision.md and docs/features.md');
  const clean = !layout.needs_migration && findings.length === 0 && strays.length === 0;
  return { clean, layout, findings, strays, docs, hooks_installed: hooksInstalled, naming, steps };
}

function cmdAudit(root, o) {
  const a = auditBacklog(root);
  if (o.json) { console.log(JSON.stringify(a, null, 2)); return a.clean ? 0 : 3; }
  console.log(`backlog audit: ${a.clean ? 'clean — matches Forge layout' : `${plural(a.findings.length, 'finding')} · ${plural(a.strays.length, 'stray root entry')} in ${EPICS}/`}${a.layout.needs_migration ? ' · migration pending' : ''} · hooks: ${a.hooks_installed ? 'installed' : 'not installed'}`);
  if (a.layout.needs_migration) console.log(`  migration: ${a.layout.message}`);
  if (a.strays.length) {
    console.log(`  stray root entries in ${EPICS}/:`);
    for (const s of a.strays) console.log(`    - ${s.path} [${s.category}]${s.preview ? ` — ${s.preview}` : ''}\n      → ${s.suggestion}`);
  }
  const other = a.findings.filter((f) => f.kind !== 'stray-in-epics');
  if (other.length) {
    console.log('  other check findings:');
    for (const f of other) console.log(`    - ${f.path} [${f.kind}] — ${f.what}\n      → ${f.fix}`);
  }
  if (a.naming.cryptic_packages.length || a.naming.cryptic_tasks.length) {
    console.log(`  naming hints (optional): ${[a.naming.cryptic_packages.length && `packages: ${a.naming.cryptic_packages.join(', ')}`, a.naming.cryptic_tasks.length && `tasks: ${a.naming.cryptic_tasks.join(', ')}`].filter(Boolean).join(' · ')}`);
  }
  if (a.steps.length) {
    console.log('  refactor plan:');
    a.steps.forEach((step, idx) => console.log(`    ${idx + 1}. ${step}`));
  }
  return a.clean ? 0 : 3;
}

/* ---------- model / quota profiles (forge/project.md) ---------- */
const PROJECT_FILE = 'forge/project.md';

function stripYamlComment(raw) {
  let out = '';
  let quote = null;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quote) {
      out += ch;
      if (ch === quote && raw[i - 1] !== '\\') quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      out += ch;
    } else if (ch === '#' && (i === 0 || /\s/.test(raw[i - 1]))) {
      break;
    } else {
      out += ch;
    }
  }
  return out.trim();
}

function unquoteYaml(val) {
  const s = stripYamlComment(val);
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) return s.slice(1, -1);
  return s;
}

function splitTopLevelCommas(s) {
  const parts = [];
  let cur = '';
  let depth = 0;
  let quote = null;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote) {
      cur += ch;
      if (ch === quote && s[i - 1] !== '\\') quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
    } else if (ch === '{' || ch === '[') {
      depth++;
      cur += ch;
    } else if (ch === '}' || ch === ']') {
      depth = Math.max(0, depth - 1);
      cur += ch;
    } else if (ch === ',' && depth === 0) {
      parts.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur);
  return parts;
}

function parseInlineMap(val) {
  const s = stripYamlComment(val);
  if (!s.startsWith('{') || !s.endsWith('}')) return null;
  const inner = s.slice(1, -1).trim();
  if (!inner) return {};
  const obj = {};
  for (const part of splitTopLevelCommas(inner)) {
    const idx = part.indexOf(':');
    if (idx < 0) continue;
    const k = unquoteYaml(part.slice(0, idx));
    const rawV = part.slice(idx + 1).trim();
    if (!k) continue;
    const nested = parseInlineMap(rawV);
    if (nested !== null) obj[k] = nested;
    else {
      const v = unquoteYaml(rawV);
      obj[k] = /^\d+$/.test(v) ? Number(v) : v;
    }
  }
  return obj;
}

function parseProfileBlock(lines, start, baseIndent) {
  const out = {};
  let i = start;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim() || line.trimStart().startsWith('#')) { i++; continue; }
    const indent = line.length - line.trimStart().length;
    if (indent <= baseIndent) break;
    const m = /^([A-Za-z0-9._-]+)\s*:\s*(.*)$/.exec(line.trim());
    if (!m) { i++; continue; }
    const [, key, rest] = m;
    const cleaned = stripYamlComment(rest);
    if (cleaned === '') {
      const nested = parseProfileBlock(lines, i + 1, indent);
      out[key] = nested.value;
      i = nested.next;
    } else {
      const inline = parseInlineMap(cleaned);
      if (inline !== null) out[key] = inline;
      else {
        const v = unquoteYaml(cleaned);
        out[key] = /^\d+$/.test(v) ? Number(v) : v;
      }
      i++;
    }
  }
  return { value: out, next: i };
}

function findProfilesSpan(lines) {
  const start = lines.findIndex((l) => /^profiles\s*:\s*(#.*)?$/.test(l));
  if (start < 0) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    const l = lines[i];
    if (!l.trim() || l.trimStart().startsWith('#')) continue;
    if (l.length - l.trimStart().length === 0) { end = i; break; }
  }
  return { start, end };
}

export function readModelProfiles(root = process.cwd()) {
  const filePath = join(root, PROJECT_FILE);
  if (isLink(filePath)) refuse(`${PROJECT_FILE} is a symbolic link`);
  const text = read(filePath);
  if (text === null) refuse(`${PROJECT_FILE} not found — run /forge-init first`);
  const lines = text.split('\n');
  const span = findProfilesSpan(lines);
  if (!span) return { active: null, profiles: {}, available: [], defaults: {}, file: PROJECT_FILE };
  const parsed = parseProfileBlock(lines.slice(span.start + 1, span.end), 0, 0).value;
  const active = typeof parsed.model_profile === 'string' && parsed.model_profile ? parsed.model_profile : null;
  const rawProfiles = parsed.model_profiles && typeof parsed.model_profiles === 'object' ? parsed.model_profiles : {};
  const profiles = {};
  for (const [name, cfg] of Object.entries(rawProfiles)) {
    if (cfg && typeof cfg === 'object') profiles[name] = cfg;
  }
  const defaults = {};
  for (const k of ['subagent_model', 'coder_model', 'reviewer_model', 'agents_at_once', 'testers_model']) {
    if (parsed[k] !== undefined) defaults[k] = parsed[k];
  }
  return { active, profiles, available: Object.keys(profiles), defaults, file: PROJECT_FILE };
}

export function switchModelProfile(root = process.cwd(), name) {
  if (!name || !NAME.test(name)) refuse(`profile name must use letters, digits, . _ - ("${name ?? ''}" is not)`);
  const info = readModelProfiles(root);
  if (!info.available.length) refuse(`no profiles.model_profiles defined in ${PROJECT_FILE} — add named presets under profiles.model_profiles first`);
  if (!Object.prototype.hasOwnProperty.call(info.profiles, name)) {
    refuse(`unknown model profile "${name}" — available: ${info.available.join(', ')}`);
  }
  const filePath = join(root, PROJECT_FILE);
  const raw = readFileSync(filePath, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  const span = findProfilesSpan(lines);
  let activeIdx = -1;
  let mapIdx = -1;
  let childIndent = null;
  for (let i = span.start + 1; i < span.end; i++) {
    const l = lines[i];
    if (!l.trim() || l.trimStart().startsWith('#')) continue;
    const indent = l.length - l.trimStart().length;
    if (childIndent === null) childIndent = indent;
    if (indent !== childIndent) continue;
    if (/^model_profile\s*:/.test(l.trim())) activeIdx = i;
    if (/^model_profiles\s*:/.test(l.trim())) mapIdx = i;
  }
  if (activeIdx >= 0) {
    lines[activeIdx] = lines[activeIdx].replace(/^(\s*model_profile\s*:\s*)([^#\n]*?)(\s*(?:#.*)?)$/, `$1${name}$3`);
  } else if (mapIdx >= 0) {
    const pad = ' '.repeat(childIndent ?? 2);
    lines.splice(mapIdx, 0, `${pad}model_profile: ${name}`);
  } else {
    refuse(`could not locate profiles.model_profiles in ${PROJECT_FILE}`);
  }
  writeFileSync(filePath, lines.join(eol), 'utf8');
  return { active: name, previous: info.active, changed: info.active !== name, profile: info.profiles[name], available: info.available, file: PROJECT_FILE };
}

function formatModelVal(v) {
  if (v && typeof v === 'object') return Object.entries(v).map(([k, val]) => `${k}=${val}`).join(', ');
  return String(v);
}

function formatProfileLine(cfg) {
  return Object.entries(cfg).map(([k, v]) => `${k}: ${formatModelVal(v)}`).join(' · ');
}

function usesAntigravityInherit(cfg) {
  if (!cfg || typeof cfg !== 'object') return false;
  return ['coder_model', 'reviewer_model', 'subagent_model'].some((k) => {
    const v = cfg[k];
    return v === 'inherit' || (v && typeof v === 'object' && v.antigravity === 'inherit');
  });
}

function cmdProfile(root, o, pos) {
  if (pos.length > 1) refuse(`profile takes at most one name: ${SELF} profile [name] [--json]`);
  if (pos.length === 1) {
    const res = switchModelProfile(root, pos[0]);
    if (o.json) { console.log(JSON.stringify(res, null, 2)); return 0; }
    console.log(`backlog profile: ${res.changed ? `${res.previous ?? '(none)'} → ${res.active}` : `${res.active} (already active)`} in ${res.file}`);
    console.log(`  ${formatProfileLine(res.profile)}`);
    if (usesAntigravityInherit(res.profile)) {
      console.log('  note: antigravity uses inherit — select Claude or GPT in Antigravity\'s model picker to run 100% on that quota.');
    }
    return 0;
  }
  const info = readModelProfiles(root);
  if (o.json) { console.log(JSON.stringify(info, null, 2)); return 0; }
  if (!info.available.length) {
    console.log(`backlog profile: no profiles.model_profiles configured in ${info.file}`);
    if (Object.keys(info.defaults).length) console.log(`  defaults: ${formatProfileLine(info.defaults)}`);
    return 0;
  }
  console.log(`backlog profile: active=${info.active ?? '(none)'} · available: ${info.available.join(', ')}`);
  for (const name of info.available) {
    const mark = name === info.active ? '*' : ' ';
    console.log(`  ${mark} ${name}: ${formatProfileLine(info.profiles[name])}`);
  }
  console.log(`  switch: ${SELF} profile <name>  (or in chat: "profile: <name>")`);
  return 0;
}

/* ---------- the command line ---------- */
const COMMANDS = {
  list: { run: cmdList, valued: ['status', 'feature', 'area'], flags: ['json'] },
  next: { run: cmdNext, valued: ['n', 'area'], flags: ['json'] },
  status: { run: cmdStatus, flags: ['json'] },
  audit: { run: cmdAudit, flags: ['json'] },
  idea: { run: cmdIdea, valued: ['text', 'from', 'date', 'feature', 'depends', 'areas'] },
  ideas: { run: cmdIdeas, flags: ['json', 'bugs'] },
  close: { run: cmdClose, valued: ['shipped', 'judged', 'mode', 'check', 'date', 'unmet'], many: ['decision', 'followup', 'idea', 'trailer'], flags: ['no-commit', 'keep-package'] },
  'close-package': { run: cmdClosePackage, flags: ['no-commit'] },
  archive: { run: cmdArchive, valued: ['feature'], flags: ['json'] },
  show: { run: cmdShow },
  check: { run: cmdCheck, flags: ['json', 'quiet', 'fix'] },
  hooks: { run: cmdHooks },
  profile: { run: cmdProfile, flags: ['json'] },
};

function parse(args, { valued = [], many = [], flags = [] }) {
  const options = {}; const positional = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (!a.startsWith('--')) { positional.push(a); continue; }
    const name = a.slice(2);
    if (flags.includes(name)) { options[name] = true; continue; }
    if (!valued.includes(name) && !many.includes(name)) refuse(`unknown option ${a}`);
    if (args[i + 1] === undefined) refuse(`${a} needs a value`);
    const value = args[++i];
    if (many.includes(name)) (options[name] ??= []).push(value);
    else options[name] = value;
  }
  return { options, positional };
}

function main(argv) {
  const [command, ...args] = argv;
  const spec = COMMANDS[command];
  try {
    if (!spec) refuse(`usage: backlog.mjs ${Object.keys(COMMANDS).join(' | ')} … (the head of this file says what each takes)`);
    const { options, positional } = parse(args, spec);
    // elsewhere it would report an empty project, or start a second epics/
    if (!existsSync('forge') && !existsSync(EPICS)) refuse(`this folder has neither forge/ nor ${EPICS}/: run it from the project's root`);
    if (command !== 'hooks' && command !== 'audit' && command !== 'profile' && olderLayout()) refuse(olderLayout());
    return spec.run(process.cwd(), options, positional);
  } catch (error) {
    if (error instanceof Refusal) { console.error(`backlog: ${error.message}. Nothing was changed.`.replace(/\.\. Nothing/, '. Nothing')); return 2; }
    console.error(`backlog: ${error.message}`);
    return 1;
  }
}

const runAsScript = process.argv[1] && (() => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (runAsScript) process.exitCode = main(process.argv.slice(2)); // not process.exit: output going to a pipe must be written in full first
