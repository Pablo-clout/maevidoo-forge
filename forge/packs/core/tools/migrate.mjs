#!/usr/bin/env node
/*
 * Forge migrations — brings a project to the layout this version of Forge expects, one numbered step at a time,
 * so that moving a project's files never depends on an agent reading prose correctly.
 * No dependency: Node built-ins and git. Run it from the project's root.
 *
 *   node forge/packs/core/tools/migrate.mjs status [--json]   the project's level, the latest level Forge ships, what is pending
 *   node forge/packs/core/tools/migrate.mjs plan [--to <n>]   what each pending migration would do, file by file — changes nothing
 *   node forge/packs/core/tools/migrate.mjs apply [--to <n>]  runs them in order on a clean git tree; commits nothing; prints the undo
 *   node forge/packs/core/tools/migrate.mjs init              a new project: writes the latest level, runs nothing
 *   … --dir <folder>                                          another journal than forge/migrations/ (the tests)
 *
 * Under each migration, `plan` and `apply` also list what the project's own tracked files cite of the paths it moves or
 * deletes, one line per file and path: `cites   <file>:<first line> (+N more lines) — <old path> → <new path>`, 40 lines then a
 * count. Nothing is rewritten: a link, a comment or a test that names an old place is the project's to correct, after `apply`.
 * A link written relative to a moved file is not found this way: the project's own link check finds it.
 *
 * The journal is forge/migrations/: NNN-<name>.md, the notice, and NNN-<name>.mjs, its script — always both
 * (forge/migrations/README.md). The project's level is `layout: <n>` in forge/project.md (absent = 0);
 * this tool is the only thing that writes it.
 *
 * `apply` changes only what git can give back: files git tracks, in a repository with a clean tree. It refuses, naming
 * each file, what git could not undo — a file git ignores or was never given, a symbolic link on a path, a path outside
 * the project. `plan` starts from the same guards and shows the same refusals, and `apply` plays the whole run dry
 * before its first change: a refusal changes nothing. A folder git ignores whole (an `epics/` kept out of git) is the one
 * case `plan` goes through to the end: it prints every change, names the folder once, and the changes are made by hand.
 * So one command undoes a whole run: the `git reset --hard <commit>`
 * it prints. A migration that fails is put back the same way before the tool exits. Empty folders are not git's:
 * one that a run made or removed can stay so after an undo.
 * Exit code: 0 = nothing pending · 3 = something is still pending · 1 = a migration failed · 2 = bad arguments, or refused.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// its options are read only when this file is the command: imported (by backlog.mjs, for the level), the importer's own are not this tool's
const runAsScript = process.argv[1] && (() => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
const [command, ...args] = runAsScript ? process.argv.slice(2) : [];
const fail = (m) => { console.error(`migrate: ${m}`); process.exit(2); };
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return fallback;
  if (args[i + 1] === undefined || args[i + 1].startsWith('--')) fail(`--${name} needs a value`);
  return args[i + 1];
};
const flag = (name) => args.includes(`--${name}`);

const root = process.cwd();
const dir = resolve(opt('dir', join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'migrations')));
const PROJECT = 'forge/project.md';
export const LITTER = ['.DS_Store', 'Thumbs.db', 'desktop.ini']; // what a system leaves in a folder that was opened: never content — not moved here, never a reason for a close to refuse
const SELF = 'node forge/packs/core/tools/migrate.mjs';
const projectFile = join(root, PROJECT);
const pad = (n) => String(n).padStart(3, '0');
const under = (path, folder) => path === folder || path.startsWith(`${folder}/`);
const stat = (abs) => { try { return lstatSync(abs); } catch { return null; } }; // lstat: a link is seen as a link, wherever it leads
const said = (error) => String(error?.stderr || error?.message || error).trim().split('\n')[0]; // git's own sentence, not node's wrapper
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/* ---------- git ---------- */
// every path is given to git as it is written: a file named `:x` or `[a]*` is a name, never a pattern
const gitEnv = { ...process.env, GIT_LITERAL_PATHSPECS: '1' };
const gitRaw = (...a) => execFileSync('git', a, { cwd: root, env: gitEnv, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });
const git = (...a) => gitRaw(...a).trim();
/** What differs between the files and the index, untracked files included: [] when they say the same. */
const adrift = () => git('ls-files', '--modified', '--deleted', '--others', '--exclude-standard').split('\n').filter(Boolean);
const tryGit = (...a) => { try { return git(...a); } catch { return null; } }; // null = git said no (or is not installed)
const inRepo = () => tryGit('rev-parse', '--is-inside-work-tree') === 'true';

/* ---------- paths ---------- */
/** A path given by a migration → relative, with `/` ('' = the project's root, for the helpers that only read). Throws when it is not the project's to change. */
function inside(rel, rootToo = false) {
  if (typeof rel !== 'string' || !rel.trim()) throw new Error('a path is needed');
  const abs = resolve(root, rel);
  if (abs === root && rootToo) return '';
  if (!abs.startsWith(root + sep)) throw new Error(`${rel} is not inside the project — a migration changes nothing there`);
  const parts = abs.slice(root.length + 1).split(sep);
  if (parts[0] === '.git') throw new Error(`${rel}: a migration does not touch .git`);
  return parts.join('/');
}

/* ---------- the journal ---------- */
function journal() {
  if (!existsSync(dir)) fail(`no migrations folder at ${dir}`);
  const byNumber = new Map();
  for (const f of readdirSync(dir).filter((name) => /^\d/.test(name)).sort()) {
    const m = /^(\d{3})-([a-z0-9][a-z0-9-]*)\.(md|mjs)$/.exec(f);
    if (!m) fail(`${f}: a migration file is named NNN-<name>.md or NNN-<name>.mjs`);
    const entry = byNumber.get(m[1]) ?? { n: Number(m[1]), id: m[1], name: m[2] };
    if (entry.name !== m[2]) fail(`two migrations are numbered ${m[1]} (${entry.name}, ${m[2]}) — a number is never reused`);
    entry[m[3]] = join(dir, f);
    byNumber.set(m[1], entry);
  }
  const list = [...byNumber.values()].sort((a, b) => a.n - b.n);
  list.forEach((m, i) => {
    if (m.n !== i + 1) fail(`migrations are numbered from 001 with no gap: found ${m.id} where ${pad(i + 1)} was expected`);
    if (!m.md) fail(`${m.id}-${m.name}.mjs has no ${m.id}-${m.name}.md beside it`);
    if (!m.mjs) fail(`${m.id}-${m.name}.md has no ${m.id}-${m.name}.mjs beside it — a migration is its notice and its script, always both`);
  });
  return list;
}

/** The layout this Forge ships: the last number of forge/migrations/. The one place that says it, for the readers of the backlog too. */
export const latestLayout = () => (existsSync(dir) ? journal().length : null); // null: a kit with no forge/migrations/ — nobody can say

/** Loads what `status`, `plan` and `apply` need of one migration: its script and its summary. */
async function load(m) {
  const script = await import(pathToFileURL(m.mjs).href);
  if (typeof script.summary !== 'string' || !script.summary.trim() || typeof script.detect !== 'function' || typeof script.run !== 'function') {
    fail(`${m.id}-${m.name}.mjs must export summary (a line of text), detect(project) and run(project, { dryRun })`);
  }
  m.script = script;
  m.summary = script.summary.trim();
  return m;
}

/* ---------- the project's level ---------- */
/**
 * What the `layout:` line of a forge/project.md says — the one reading of it, for this runner and for whoever shows the level
 * (the board): `written` is what stands after `layout:` (null = no such line), `level` its number (null = not a whole number).
 */
export function layoutIn(text) {
  const m = /^layout:[ \t]*([^\r\n#]*?)[ \t]*(?:#[^\r\n]*)?$/m.exec(text);
  if (!m) return { written: null, level: null };
  return { written: m[1], level: /^\d+$/.test(m[1]) ? Number(m[1]) : null };
}
function level() {
  if (!existsSync(projectFile)) return { present: false, layout: 0 };
  const { written, level: n } = layoutIn(readFileSync(projectFile, 'utf8'));
  if (written === null) return { present: true, layout: 0 };
  if (n === null) fail(`${PROJECT}: layout must be a whole number, found "${written}"`);
  return { present: true, layout: n };
}

/** The only place `layout:` is written. */
function writeLevel(n) {
  let text = readFileSync(projectFile, 'utf8');
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  if (/^layout:/m.test(text)) text = text.replace(/^layout:[ \t]*\d*/m, `layout: ${n}`);
  else if (/^version:/m.test(text)) text = text.replace(/^version:[^\r\n]*/m, `$&${eol}layout: ${n}`);
  else text = `${text.replace(/(\r?\n)+$/, '')}${eol}layout: ${n}${eol}`; // a new top-level key is always valid at the end
  writeFileSync(projectFile, text);
}

/* ---------- what a migration script is given ---------- */
/*
 * One tree for a whole run.
 * Under `plan` (dryRun) nothing is written: moves, writes and removed folders are kept here and the helpers answer
 * as if they had happened, so a script runs the same code in both modes and migration 2 is planned on the tree
 * migration 1 would leave.
 * Under `apply`, every change goes to git's index as it is made (`git mv`, `git add`): the files and the index always
 * say the same thing, which is what lets one `git reset --hard` undo all of it.
 */
function makeTree(dryRun) {
  const moves = [];          // dry run only, in order: { from, to }
  const written = new Map(); // dry run only: planned path → text
  const removed = new Set(); // dry run only: folders and files removed
  const byHand = new Set();  // dry run only: the folders git ignores whole in which this run would change something
  // the files git gives back after `git reset --hard`, by the path they have now (or would have, under plan)
  let listed = ''; try { listed = gitRaw('ls-files', '-z'); } catch { /* not a repository: `init` only reads */ }
  const tracked = new Set(listed.split('\0').filter(Boolean)); // not trimmed: a name may start with a space

  // Where on disk is what the plan puts at `path`? Walks the planned moves back in time; null = moved away.
  const trace = (path) => {
    for (let i = moves.length - 1; i >= 0; i--) {
      const { from, to } = moves[i];
      if (under(path, to)) path = from + path.slice(to.length);
      else if (under(path, from)) return null;
    }
    return path;
  };
  const onDisk = (path) => { const real = trace(path); return real !== null && stat(join(root, real)) ? join(root, real) : null; };
  const within = (path) => (path ? `${path}/` : ''); // '' is the project's root
  const planned = (path) => [...written.keys(), ...moves.map((m) => m.to)].filter((p) => p.startsWith(within(path))); // dry run: what was put under a folder
  const has = (path) => written.has(path) || planned(path).some(has) || (!removed.has(path) && onDisk(path) !== null);
  const isFolder = (path) => {
    if (written.has(path)) return false;
    if (planned(path).some(has)) return true;
    const real = removed.has(path) ? null : onDisk(path);
    return real !== null && lstatSync(real).isDirectory();
  };
  const bytes = (path) => (written.has(path) ? Buffer.from(written.get(path)) : readFileSync(onDisk(path)));
  const text = (path) => {
    if (!has(path) || isFolder(path)) throw new Error(`${path} is not a file that can be read`);
    const raw = bytes(path);
    // a migration may move an image or an archive; reading it as text and writing it back would damage it
    if (raw.includes(0)) throw new Error(`${path} is not a text file — a migration can move it, not read or rewrite it`);
    return raw.toString('utf8');
  };
  const names = (path) => {
    const found = new Set(); const real = removed.has(path) ? null : onDisk(path);
    if (real) for (const name of readdirSync(real)) if (within(path) + name !== '.git' && has(within(path) + name)) found.add(name);
    for (const p of planned(path)) if (has(p)) found.add(p.slice(within(path).length).split('/')[0]);
    return [...found].sort();
  };
  /** Every file under a path (the path itself when it is a file), as planned paths. */
  const filesUnder = (path) => (isFolder(path) ? names(path).flatMap((name) => filesUnder(`${path}/${name}`)) : [path]);
  /** A path given by a script, checked as the plan has it: git gives a link back, never what it leads to — nothing goes through one. */
  const at = (rel, rootToo) => {
    const path = inside(rel, rootToo);
    const parts = path ? path.split('/') : [];
    for (let i = 1; i <= parts.length; i++) {
      const part = parts.slice(0, i).join('/'); const real = written.has(part) ? null : onDisk(part);
      if (real && lstatSync(real).isSymbolicLink()) throw new Error(`${part} is a symbolic link — a migration reads, moves and writes nothing through a link: move by hand what is behind it, or replace the link, commit, then run again`);
    }
    return path;
  };
  /**
   * The files that are not under a folder git ignores whole (an `epics/` kept out of git). The others are not the runner's
   * to change: under plan each change is planned all the same and its folder kept in `byHand`, so that the plan is the
   * complete list of what to do by hand and the folder is named once, at the end; anywhere else it is a refusal.
   */
  const ignoredWhole = new Map(); // folder → whether git ignores it
  const ignoredFolder = (file) => {
    const parts = file.split('/');
    for (let i = 1; i < parts.length; i++) {
      const d = parts.slice(0, i).join('/');
      if (!ignoredWhole.has(d)) { try { execFileSync('git', ['check-ignore', '-q', '--no-index', '-z', '--stdin'], { cwd: root, input: `${d}/\0`, stdio: 'pipe' }); ignoredWhole.set(d, true); } catch { ignoredWhole.set(d, false); } }
      if (ignoredWhole.get(d)) return d;
    }
    return null;
  };
  const gits = (files) => files.filter((f) => {
    const d = ignoredFolder(f);
    if (d && !dryRun) throw new Error(handOnly([d]));
    if (d) byHand.add(d);
    return !d;
  });
  /** Refuses, by name, the files git would not give back. */
  const mustBeTracked = (files, removal = false) => {
    const beyond = gits(files.filter((f) => !tracked.has(f)));
    if (!beyond.length) return;
    const litter = beyond.filter((f) => LITTER.includes(f.split('/').pop())); const rest = beyond.filter((f) => !litter.includes(f));
    const todo = [litter.length && `delete ${litter.join(', ')} (system litter)`, rest.length && `${removal ? `delete ${rest.join(', ')} yourself` : `move ${rest.join(', ')} out of the folders being moved (back beside what was moved, after apply)`}, or stop ignoring ${rest.length === 1 ? 'it' : 'them'} and commit`].filter(Boolean).join('; ');
    throw new Error(`git does not track ${beyond.join(', ')} (ignored, or never added) — a migration changes only what git can give back: ${todo}, then run again`);
  };
  /** Refuses, by name, the paths git's ignore rules cover — a file added by force included: git would not stage a change there. */
  const mustNotBeIgnored = (files) => {
    let out;
    try { out = execFileSync('git', ['check-ignore', '--no-index', '-z', '--stdin'], { cwd: root, encoding: 'utf8', input: `${files.join('\0')}\0`, stdio: 'pipe' }); } catch (error) { if (error.status === 1) return; throw error; } // 1 = none of them
    const ignored = gits(out.split('\0').filter(Boolean));
    if (ignored.length) throw new Error(`git ignores ${ignored.join(', ')} — a migration writes only where git can give back what was there: stop ignoring that path and commit, then run again`);
  };

  return {
    exists: (rel) => has(at(rel, true)),
    isDir: (rel) => { const path = at(rel, true); return has(path) && isFolder(path); },
    read: (rel) => text(at(rel)),
    /** The names directly inside a folder, sorted: [] for an empty folder, null when there is nothing at that path. */
    list: (rel) => {
      const path = at(rel, true);
      if (!has(path)) return null;
      if (!isFolder(path)) throw new Error(`${path} is a file, not a folder`);
      return names(path);
    },
    /** Moves a file or a folder, with all it holds. Never overwrites: a destination that exists is an error. */
    move: (relFrom, relTo, note) => {
      const from = at(relFrom); const to = at(relTo);
      if (!has(from)) throw new Error(`${from} does not exist`);
      if (has(to)) throw new Error(`${to} already exists — a migration overwrites nothing`);
      if (under(to, from)) throw new Error(`${from} cannot be moved into itself`);
      const folder = isFolder(from);
      const files = filesUnder(from);
      if (!files.length) throw new Error(`${from} holds no file — there is nothing git could move, or bring back`);
      mustBeTracked(files);
      mustNotBeIgnored(files.map((f) => to + f.slice(from.length)));
      if (dryRun) {
        moves.push({ from, to });
        for (const [k, v] of [...written]) if (under(k, from)) { written.delete(k); written.set(to + k.slice(from.length), v); }
        for (const r of [...removed]) if (under(to, r) || under(r, from)) removed.delete(r);
      } else {
        mkdirSync(dirname(join(root, to)), { recursive: true });
        git('mv', '--', from, to);
      }
      for (const f of files) { tracked.delete(f); tracked.add(to + f.slice(from.length)); }
      return { type: 'move', from, to, ...(folder && { folder }), ...(note && { note }) };
    },
    /** Creates or rewrites a text file. Returns null when the file already says exactly that. */
    write: (rel, content, note) => {
      const path = at(rel);
      if (typeof content !== 'string') throw new Error(`${path}: the text to write is needed`);
      const had = has(path);
      if (had && isFolder(path)) throw new Error(`${path} is a folder`);
      if (had && text(path) === content) return null;
      if (had) mustBeTracked([path]);
      mustNotBeIgnored([path]);
      if (dryRun) {
        written.set(path, content);
        for (const r of [...removed]) if (under(path, r)) removed.delete(r);
      } else {
        mkdirSync(dirname(join(root, path)), { recursive: true });
        writeFileSync(join(root, path), content);
        // staged: `git reset --hard` then brings back the old text, and removes a file that was created
        try { git('add', '--', path); } catch (error) { if (!had) unlinkSync(join(root, path)); throw error; } // never leave a file git does not know
      }
      tracked.add(path);
      return { type: had ? 'rewrite' : 'create', path, ...(note && { note }) };
    },
    /** Removes a folder that holds nothing. A folder with anything in it is an error: a migration deletes no file. */
    removeEmptyDir: (rel, note) => {
      const path = at(rel);
      if (!has(path) || !isFolder(path)) throw new Error(`${path} is not a folder`);
      if (names(path).length) throw new Error(`${path} is not empty — a migration removes no file: move what it holds first`);
      if (dryRun) removed.add(path); else rmdirSync(join(root, path));
      return { type: 'rmdir', path, ...(note && { note }) };
    },
    /**
     * Removes one file that Forge itself shipped and no longer does. The guard holds this much and no more: a file, under
     * forge/, never forge/project.md. Which file of forge/ goes is the script's exact list to get right — a pack the project
     * added there is within reach. Staged like every change: the same reset gives the file back.
     */
    remove: (rel, note) => {
      const path = at(rel);
      if (!under(path, 'forge') || path === 'forge' || path === PROJECT) throw new Error(`${path} is the project's — a migration removes only a file under forge/ that Forge shipped, and never ${PROJECT}`);
      if (!has(path) || isFolder(path)) throw new Error(`${path} is not a file`);
      mustBeTracked([path], true);
      if (dryRun) removed.add(path); else git('rm', '-q', '-f', '--', path);
      tracked.delete(path);
      return { type: 'delete', path, ...(note && { note }) };
    },
    /** For the runner: `forge/project.md` gets the level, so git must be able to give it back too — a level is never written by hand. */
    mustBeGits: (rel) => {
      const path = at(rel); mustBeTracked([path]); mustNotBeIgnored([path]);
      if (byHand.size) throw new Error(`git ignores the whole folder ${[...byHand][0]}/ — ${path} gets the level, and a migration writes only where git can give back what was there: stop ignoring that folder and commit, then run again`);
    },
    /** For the runner, after a plan: the folders git ignores whole in which the run would change something. */
    byHand: () => [...byHand].sort(),
  };
}

/** The `project` a script receives: the tree's helpers, each change recorded in `actions`. */
function projectFor(tree, layout) {
  const actions = [];
  const record = (action) => { if (action) actions.push(action); return action; };
  return Object.freeze({
    root, layout, actions,
    exists: tree.exists, isDir: tree.isDir, read: tree.read, list: tree.list,
    move: (from, to, note) => record(tree.move(from, to, note)),
    write: (path, content, note) => record(tree.write(path, content, note)),
    removeEmptyDir: (path, note) => record(tree.removeEmptyDir(path, note)),
    remove: (path, note) => record(tree.remove(path, note)),
    // changes nothing: a line of the plan for what the migration saw and did not take
    leave: (path, note) => record({ type: 'left', path: inside(path), ...(tree.isDir(path) && { folder: true }), ...(note && { note }) }),
  });
}

const describe = (a) => {
  const slash = a.folder ? '/' : '';
  const what = a.type === 'move' ? `move    ${a.from}${slash} → ${a.to}${slash}` : a.type === 'rmdir' ? `remove  ${a.path}/ (an empty folder)` : a.type === 'left' ? `left    ${a.path}${slash} (left where it is)` : a.type === 'delete' ? `delete  ${a.path}` : `${a.type.padEnd(7)} ${a.path}`;
  return `    ${what}${a.note ? ` — ${a.note}` : ''}`;
};

/**
 * Runs one scripted migration. → { needed, actions } or { error, actions }.
 * `actions` is the runner's own record of what the helpers did — never the list the script returns.
 */
async function runOne(m, tree, dryRun) {
  const project = projectFor(tree, m.n - 1);
  try {
    if (!(await m.script.detect(project))) return { needed: false, actions: project.actions };
    if (!Array.isArray(await m.script.run(project, { dryRun }))) throw new Error('run() must return the list of its actions');
    return { needed: true, actions: project.actions };
  } catch (error) {
    return { error: said(error), actions: project.actions };
  }
}

/**
 * Where a text names one of these paths: the path as it is written from the project's root (`../` and one `/` before it are
 * a way to write that), never the end of a longer one (`xepics/…`, `apps/web/epics/…`, a URL) nor the start of one
 * (`T1` in `T10`, `notes.md.bak`). The one reading of a citation, for this tool and for `backlog.mjs close`.
 */
export const citation = (paths) => new RegExp(`(?<![A-Za-z0-9_./-])/?(?:\\.{1,2}/)*(${[...paths].sort((x, y) => y.length - x.length).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![A-Za-z0-9_-]|\\.[A-Za-z0-9])`, 'g');
/** `git grep -n -z` of fixed strings over the tracked files → [{ file, line, text }]; throws git's own sentence when git fails. */
export function grepTracked(cwd, patterns) {
  let out;
  try { out = execFileSync('git', ['grep', '-n', '-z', '-I', '-F', '-f', '-'], { cwd, env: gitEnv, encoding: 'utf8', input: `${patterns.join('\n')}\n`, stdio: 'pipe', maxBuffer: 1 << 28 }); } catch (error) { if (error.status === 1) return []; throw new Error(said(error)); } // 1 = no line holds any of them
  // read line by line: one expression over the whole output takes seconds on a file with thousands of matches
  return out.split('\n').map((record) => record.split('\0')).filter((r) => r.length >= 3).map(([file, line, ...text]) => ({ file, line, text: text.join('\0') }));
}

/**
 * What the project's own files cite of the paths a migration moves or deletes: the lines `plan` and `apply` print under it,
 * one per file and path. One `git grep` for all its paths (fixed strings, the tracked files); the kit's files under forge/ and
 * the files the migration rewrites itself are left out. A file the run moved (`moved`: every move so far, this migration's
 * included) is named where it then is. Nothing is rewritten.
 */
const CITES_MAX = 40;
function citesOf(m, actions, moved) {
  const gone = new Map(actions.filter((a) => (a.type === 'move' || a.type === 'delete') && !/[\n\r]/.test(a.from ?? a.path)).map((a) => [a.from ?? a.path, a.to ?? '(deleted)']));
  if (!gone.size) return [];
  let found;
  try { found = grepTracked(root, [...gone.keys()]); } catch (error) { return [`    could not list what cites the paths ${m.id} moves or deletes (${said(error)})`]; } // a help, not a guard: the plan stands
  const written = new Set(actions.filter((a) => a.type === 'rewrite').map((a) => a.path));
  const names = citation(gone.keys()); const seen = new Map(); // "file — old" → { line, more }
  for (const { file, line, text } of found) {
    const at = moved.reduce((f, { from, to }) => (under(f, from) ? to + f.slice(from.length) : f), file);
    if ((under(at, 'forge') && at !== PROJECT) || written.has(at)) continue;
    for (const old of new Set([...text.matchAll(names)].map((x) => x[1]))) {
      const key = `${at}\0${old}`;
      if (seen.has(key)) seen.get(key).more++; else seen.set(key, { at, old, line, more: 0 });
    }
  }
  const lines = [...seen.values()].map((c) => `    cites   ${c.at}:${c.line}${c.more ? ` (+${count(c.more, 'more line')})` : ''} — ${c.old} → ${gone.get(c.old)}`);
  return lines.length > CITES_MAX ? [...lines.slice(0, CITES_MAX), `    … and ${lines.length - CITES_MAX} more: files that cite a path ${m.id} moves or deletes`] : lines;
}
const RELATIVE = 'links written relative to a moved file, or relative to the folder of a moved path, are not listed: run your project\'s own link check';

/**
 * Plays the pending migrations on a planned tree, changing nothing, and says each line of the plan.
 * → the sentence of the first thing that cannot be applied, or null.
 */
async function rehearse(pending, say) {
  const tree = makeTree(true); const moved = [];
  // forge/project.md gets the level: the same rule as for any file a migration rewrites
  try { tree.mustBeGits(PROJECT); } catch (error) { say(`  cannot be applied as it is: ${said(error)}`); return said(error); }
  for (const m of pending) {
    const result = await runOne(m, tree, true);
    say(`  ${m.id} — ${m.summary}`);
    for (const a of result.actions) say(describe(a));
    if (result.error) { say(`    cannot be applied as it is: ${result.error}`); return `migration ${m.id} cannot be applied as it is: ${result.error}`; }
    if (!result.needed) say('    nothing to change: this project is already in that shape');
    moved.push(...result.actions.filter((a) => a.type === 'move')); m.cites = citesOf(m, result.actions, moved);
    m.cites.forEach((line) => say(line));
    say(`    rewrite ${PROJECT} — layout: ${m.n}`);
  }
  // said once, after the whole list: what is in a folder git ignores whole is done by hand, from that list
  if (pending.some((m) => m.cites.length)) say(`  The \`cites\` lines are what to correct after apply; ${RELATIVE}.`);
  const folders = tree.byHand();
  if (!folders.length) return null;
  say(`  cannot be applied as it is: ${handOnly(folders)}`);
  return `the migrations cannot be applied as they are: ${handOnly(folders)}`;
}

function target(latest) {
  const raw = opt('to');
  if (raw === undefined) return latest;
  if (!/^\d+$/.test(raw) || Number(raw) > latest) fail(`--to must be a migration number, at most ${latest}`);
  return Number(raw);
}

/** The one way on where git ignores a whole folder: the person, or their agent, makes the changes; `apply` then only records the level. */
const handOnly = (folders) => `git ignores the whole folder ${folders.map((d) => `${d}/`).join(', ')} — a migration changes only what git can give back, so what is in ${folders.length === 1 ? 'it' : 'them'} is moved by hand: make every change that \`${SELF} plan\` lists there (move = from → to, never over a file that exists; \`rewrite …/feature.md — epic: X\` = add the line \`- epic: X\` under its \`## Meta\`; \`create …/feature.md\` = that file, three lines: \`# Feature: <name>\`, \`## Meta\`, \`- epic: X\`), then run apply — it finds nothing left to move and records the layout. A \`create epics/to-sweep/…\` line is made after apply: one \`node forge/packs/core/tools/sweep-queue.mjs add --task … --what … --mode … --judged … --check … --date …\` per row of the old table that names a task (after the moves it is \`epics/archive/to-sweep-before-layout-3.md\`); a row that names only a commit takes \`--task <date>/<commit>\``;

/* ---------- commands ---------- */
async function main() {
  if (!['status', 'plan', 'apply', 'init'].includes(command)) fail('usage: migrate.mjs status [--json] | plan [--to <n>] | apply [--to <n>] | init   [--dir <folder>]');
  const all = journal();
  const latest = all.length;
  const { present: hasProject, layout } = level();
  const upTo = command === 'plan' || command === 'apply' ? target(latest) : latest;
  const pending = [];
  for (const m of all.filter((x) => x.n > layout && x.n <= upTo)) pending.push(await load(m));
  const ahead = layout > latest ? `migrate: this project is at layout ${layout} and the Forge installed here ships ${latest} — Forge is older than the project: update Forge` : null;

  if (command === 'status') {
    if (flag('json')) {
      console.log(JSON.stringify({ layout, latest, project_file: hasProject, pending: pending.map((m) => ({ n: m.n, name: m.name, summary: m.summary, file: m.md })) }, null, 2));
    } else {
      console.log(`migrate: project at layout ${layout}${hasProject ? '' : ` (no ${PROJECT} yet)`} · Forge ships ${latest} · ${pending.length} pending`);
      for (const m of pending) console.log(`  ${m.id} — ${m.summary}`);
      if (ahead) console.log(ahead);
    }
    return pending.length ? 3 : 0;
  }

  if (command === 'init') {
    if (!hasProject) fail(`no ${PROJECT} yet — /forge-init writes it first`);
    if (!pending.length) { console.log(`migrate: nothing to do — the project is at layout ${layout}`); return 0; }
    // only a project with nothing of an older layout gets the level for free
    const tree = makeTree(true);
    for (const m of pending) {
      if (await m.script.detect(projectFor(tree, m.n - 1))) {
        console.log(`migrate: the level was not written — migration ${m.id} (${m.summary}) finds in this project what it changes. Run: ${SELF} plan`);
        return 3;
      }
    }
    writeLevel(latest);
    console.log(`migrate: new project — layout: ${latest} written in ${PROJECT}, nothing to migrate`);
    return 0;
  }

  if (!pending.length) { console.log(ahead ?? `migrate: nothing to do — the project is at layout ${layout}${layout < latest ? ` (Forge ships ${latest})` : ''}`); return 0; }

  // plan and apply start from the same place and refuse the same things: what plan shows is what apply does
  if (!inRepo()) fail('this folder is not a git repository — a migration changes only what git can give back. Nothing was changed.');
  if (!hasProject) fail(`no ${PROJECT} — run /forge-init, it writes it. Nothing was changed.`);
  // the whole repository, not only this folder: the undo is a reset of the whole repository
  if (git('status', '--porcelain')) fail('the git tree is not clean — commit or stash first, so that what the migrations change can be read and undone on its own. Nothing was changed.');
  const start = tryGit('rev-parse', 'HEAD');
  if (!start) fail('this repository has no commit yet — commit first, so that there is something to go back to. Nothing was changed.');
  const unseen = git('ls-files', '-v').split('\n').filter((line) => /^[a-zS] /.test(line)).map((line) => line.slice(2));
  if (unseen.length) fail(`git was told not to look at ${unseen.join(', ')} (assume-unchanged or skip-worktree) — an edit made there is not seen, and would not be given back. Undo that (git update-index --no-assume-unchanged / --no-skip-worktree), commit what shows up, then run again. Nothing was changed.`);

  if (command === 'plan') {
    console.log(`migrate: plan — layout ${layout} → ${pending.at(-1).n}, ${count(pending.length, 'migration')}. Nothing is changed by this command.`);
    return (await rehearse(pending, console.log)) ? 1 : 0;
  }

  // apply — the whole run is played dry first: a refusal comes before anything is changed, not half way
  const refused = await rehearse(pending, () => {});
  if (refused) fail(`${refused}. Nothing was changed.`);
  const tree = makeTree(false);
  console.log(`migrate: applying ${count(pending.length, 'migration')} from layout ${layout}, starting from commit ${start}`);
  let now = layout; let code = 0; let broken = false;
  let checkpoint = `${start}^{tree}`; // what the last migration that succeeded left: files and index say the same
  for (const m of pending) {
    console.log(`  ${m.id} — ${m.summary}`);
    const result = await runOne(m, tree, false);
    for (const a of result.actions) console.log(describe(a));
    let { error } = result;
    if (!error) {
      if (!result.needed) console.log('    nothing to change: this project is already in that shape');
      try {
        const behind = adrift();
        if (behind.length) throw new Error(`its script changed ${behind.join(', ')} behind the runner — only what goes through project.move, write, remove and removeEmptyDir is planned and undone`);
        writeLevel(m.n); git('add', '--', PROJECT); checkpoint = git('write-tree');
      } catch (e) { error = said(e); }
    }
    if (error) {
      // whatever failed — the script, git, the level — the run still ends with its last lines, never a stack trace
      console.log(`    FAILED: ${error}`);
      code = 1;
      try {
        git('read-tree', '--reset', '-u', checkpoint); // what `git reset --hard` does, to the tree before this migration
        const still = adrift();
        if (still.length) throw new Error(`still there: ${still.join(', ')}`);
        console.log(`    undone: nothing of ${m.id} is left — the project is as it was before it`);
      } catch (e) {
        broken = true;
        console.log(`    !!! ${m.id} COULD NOT BE UNDONE (${said(e)}). The project holds part of it: undo the whole run with the command below.`);
      }
      console.log(`migrate: stopped at ${m.id} — the migrations after it were not run`);
      break;
    }
    now = m.n;
    for (const line of m.cites) console.log(line); // found by the rehearsal, on the tree as it was
    console.log(`    layout: ${now}`);
  }
  const reached = `the project is at layout ${now}${code === 0 ? '' : ` (it was to reach ${pending.at(-1).n})`}`;
  const state = broken ? 'the project is between two layouts' : now === layout ? `${reached}. Nothing was changed` : `${reached}. Nothing is committed: read \`git status\` and \`git diff --cached\`, then commit`;
  console.log(`migrate: ${state}.`);
  if (pending.some((m) => m.n <= now && m.cites.length)) console.log(`  Before you commit: correct what the \`cites\` lines name — they still point at the old paths — and run the project's own tests; ${RELATIVE}.`);
  if (now !== layout || code === 1) console.log(`  To go back to where this run started: git reset --hard ${start}`);
  if (broken) console.log('  If git refuses it (another git is running, or a .git/index.lock was left behind), settle that first. A reset removes no file git never knew: delete yourself the ones named above.');
  return code;
}

// imported (for layoutIn), this file runs nothing
if (runAsScript) process.exitCode = await main(); // not process.exit: output going to a pipe must be written in full first
