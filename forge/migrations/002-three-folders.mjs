/*
 * Migration 002 — see 002-three-folders.md for what it changes and why.
 * The contract of a migration script: forge/migrations/README.md.
 */
export const summary = 'The work files move to three folders: epics/planned/<feature>/<task-id>/, epics/archive/, epics/ideas/';

const EPICS = 'epics';
const PLANNED = `${EPICS}/planned`;
const JOURNAL = [`${EPICS}/decisions.md`, `${EPICS}/archive/journal-before-layout-2.md`];
const EPIC_FILES = `${EPICS}/archive/epics-before-layout-2`;
// what epics/ holds in both layouts, and the three folders: never touched, never listed
const KEPT = new Set(['planned', 'ideas', 'archive', 'sweeps', 'explore', 'memory.md', '_next-task-prompt.md', 'to-sweep.md', 'lessons-inbox.md', 'decisions.md']);

const FEATURE_FILES = ['feature.md', 'HOW_AGENTS_USE_THIS.md']; // what Forge itself wrote in a feature folder, beside tasks/
/*
 * Frozen here on purpose: a migration that shipped never changes, so it imports nothing from the tools, which do.
 * These are the rules of forge/packs/core/tools/backlog.mjs as they were when this migration was written.
 */
/** A feature.md with `- epic: <name>` in it; `text` null = the smallest file that says it. An epic already written is kept. */
function withEpic(text, feature, epic) {
  if (text === null) return `# Feature: ${feature}\n\n## Meta\n- epic: ${epic}\n`;
  if (/^-[ \t]*epic[ \t]*:[ \t]*(?!<!--)\S/mi.test(text)) return text;
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const line = `- epic: ${epic}`;
  const blank = /^-[ \t]*epic[ \t]*:[ \t]*(?:<!--.*?-->)?[ \t]*$/mi.exec(text); // the template's own line, still empty
  if (blank) return `${text.slice(0, blank.index)}${line}${text.slice(blank.index + blank[0].length)}`;
  const meta = /^##[ \t]+Meta[^\r\n]*(\r?\n|$)/m.exec(text);
  if (meta) { const at = meta.index + meta[0].length; return `${text.slice(0, at)}${meta[1] ? '' : eol}${line}${eol}${text.slice(at)}`; }
  const head = /^#[ \t][^\r\n]*(\r?\n|$)/.exec(text);
  if (head) return `${head[0]}${head[1] ? '' : eol}${eol}${line}${eol}${text.slice(head[0].length)}`;
  return `${line}${eol}${eol}${text}`;
}
/** The names `backlog.mjs close` takes: letters, digits, . _ -, no "--"; and the name to give a folder that has another. */
const closable = (name) => /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name) && !name.includes('--');
const closableName = (name) => name.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/-{2,}/g, '-').replace(/^[^A-Za-z0-9]+/, '').replace(/-+$/, '') || 'x';
/** Said on the line of the plan: the folder is moved as it is named, and the human is told what to rename it to. */
const renameNote = (dir, name) => (closable(name) ? undefined : `this name cannot be closed by backlog.mjs: afterwards, git mv "${dir}/${name}" "${dir}/${closableName(name)}"`);

const visible = (project, dir) => (project.list(dir) ?? []).filter((name) => !name.startsWith('.'));
const folders = (project, dir) => visible(project, dir).filter((name) => project.isDir(`${dir}/${name}`));

/** The epics of the old layout: [{ dir: 'epics/E-app', name: 'app', file: 'epics/E-app/epic.md' | null }]. */
function oldEpics(project) {
  return folders(project, EPICS).filter((name) => /^E-./.test(name)).map((name) => {
    const dir = `${EPICS}/${name}`;
    return { dir, name: name.slice(2), file: project.exists(`${dir}/epic.md`) && !project.isDir(`${dir}/epic.md`) ? `${dir}/epic.md` : null };
  });
}

/**
 * The feature folders of the old layout, in its three styles: epics/E-<epic>/features/<feature>/, epics/features/<feature>/
 * and the flat epics/feature-<name>/. A folder with neither a feature.md nor a task is not one.
 */
function oldFeatures(project) {
  const found = [];
  const add = (dir, name, epic) => {
    const file = project.exists(`${dir}/feature.md`) && !project.isDir(`${dir}/feature.md`) ? `${dir}/feature.md` : null;
    const others = FEATURE_FILES.slice(1).filter((name) => project.exists(`${dir}/${name}`) && !project.isDir(`${dir}/${name}`));
    const tasks = folders(project, `${dir}/tasks`).filter((id) => project.exists(`${dir}/tasks/${id}/task.md`)).map((id) => ({ id, dir: `${dir}/tasks/${id}` }));
    if (file || tasks.length) found.push({ dir, name, epic, file, others, tasks });
  };
  for (const epic of oldEpics(project)) for (const name of folders(project, `${epic.dir}/features`)) add(`${epic.dir}/features/${name}`, name, epic.name);
  for (const name of folders(project, `${EPICS}/features`)) add(`${EPICS}/features/${name}`, name, null);
  for (const name of folders(project, EPICS).filter((n) => /^feature-./.test(n))) add(`${EPICS}/${name}`, name, null);
  return found;
}

export function detect(project) {
  if (!project.isDir(EPICS)) return false;
  return project.exists(JOURNAL[0]) || oldFeatures(project).length > 0 || oldEpics(project).some((e) => e.file);
}

export function run(project) {
  const features = oldFeatures(project);
  const epics = oldEpics(project).filter((e) => e.file);
  const journal = project.exists(JOURNAL[0]);

  // refused before the first move, every path named: nothing is merged and nothing is overwritten by a script
  const twice = features.filter((f) => features.some((g) => g !== f && g.name === f.name));
  if (twice.length) throw new Error(`features have the same name in two places: ${twice.map((f) => f.dir).join(', ')} — in the new layout a feature is one folder, epics/planned/<feature>/: rename one of each pair (git mv), commit, then run again`);
  const taken = [
    ...features.flatMap((f) => [...(f.file ? [`${PLANNED}/${f.name}/feature.md`] : []), ...f.others.map((name) => `${PLANNED}/${f.name}/${name}`), ...f.tasks.map((t) => `${PLANNED}/${f.name}/${t.id}`)]),
    ...(journal ? [JOURNAL[1]] : []),
    ...epics.map((e) => `${EPIC_FILES}/${e.name}.md`),
  ].filter((to) => project.exists(to));
  if (taken.length) throw new Error(`already there: ${taken.join(', ')} — the old place and the new place both exist: keep one of each by hand (move or remove the other), commit, then run again`);

  const touched = new Set(); // the old folders something was taken from: emptied ones are removed, what stays in them is listed
  const from = (path) => { const parts = path.split('/'); for (let i = 2; i < parts.length; i++) touched.add(parts.slice(0, i).join('/')); return path; };

  for (const f of features) {
    const to = `${PLANNED}/${f.name}`;
    let said = renameNote(PLANNED, f.name); // once per feature, on its first line
    const once = () => { const note = said; said = undefined; return note; };
    if (f.file) project.move(from(f.file), `${to}/feature.md`, once());
    for (const name of f.others) project.move(from(`${f.dir}/${name}`), `${to}/${name}`);
    for (const t of f.tasks) project.move(from(t.dir), `${to}/${t.id}`, [once(), renameNote(to, t.id)].filter(Boolean).join(' · ') || undefined);
    // the epic was a folder; it is now one line of the feature's file — the only line this migration adds anywhere
    if (f.epic && f.file) project.write(`${to}/feature.md`, withEpic(project.read(`${to}/feature.md`), f.name, f.epic), `epic: ${f.epic}`);
    else if (f.epic) project.write(`${to}/feature.md`, withEpic(null, f.name, f.epic), `this feature had no feature.md: only its epic, ${f.epic}, is written`);
  }
  if (journal) project.move(JOURNAL[0], JOURNAL[1], 'intact; /forge-init then asks whether to remove it (git keeps it)');
  for (const e of epics) project.move(from(e.file), `${EPIC_FILES}/${e.name}.md`, 'intact');

  // what the moves emptied goes; what they did not take stays, and is said
  const settle = (dir) => {
    for (const name of project.list(dir) ?? []) {
      const path = `${dir}/${name}`;
      if (project.isDir(path) && touched.has(path)) settle(path);
      else project.leave(path);
    }
    if ((project.list(dir) ?? []).length === 0) project.removeEmptyDir(dir);
  };
  for (const name of visible(project, EPICS)) {
    const path = `${EPICS}/${name}`;
    if (touched.has(path)) settle(path);
    else if (!KEPT.has(name)) project.leave(path);
  }
  return project.actions;
}
