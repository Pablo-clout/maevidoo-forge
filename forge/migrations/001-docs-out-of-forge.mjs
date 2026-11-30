/*
 * Migration 001 — see 001-docs-out-of-forge.md for what it changes and why.
 * The contract of a migration script: forge/migrations/README.md.
 */
export const summary = 'The feature map, the UI canon and the sweep ledger leave forge/ for docs/';

// [key under `docs:` in forge/project.md, where an older Forge kept it, where it lives now]
const DOCUMENTS = [
  ['features', 'forge/features.md', 'docs/features.md'],
  ['ui_canon', 'forge/ui-canon.md', 'docs/ui-canon.md'],
  ['sweep_ledger', 'forge/sweep-ledger.md', 'docs/sweep-ledger.md'],
];

/** The path the project chose for a document (`docs:` block of forge/project.md), or the default. */
function chosen(project, key, fallback) {
  if (!project.exists('forge/project.md')) return fallback;
  const block = /^docs:[^\n]*\n((?:[ \t]+[^\n]*\n?|[ \t]*\r?\n)*)/m.exec(project.read('forge/project.md'));
  const line = block && new RegExp(`^[ \\t]+${key}:[ \\t]*([^#\\r\\n]+)`, 'm').exec(block[1]);
  return line ? line[1].trim().replace(/^["']|["']$/g, '') : fallback;
}

/** The documents still in their old place: [{ from, to }]. One the project says it keeps there is not a leftover. */
function leftovers(project) {
  return DOCUMENTS
    .map(([key, from, fallback]) => ({ from, to: chosen(project, key, fallback) }))
    .filter(({ from, to }) => from !== to && project.exists(from));
}

export function detect(project) {
  return leftovers(project).length > 0;
}

export function run(project) {
  const moves = leftovers(project);
  // checked for all of them before the first move: a project with two maps is merged by a human, never by this script
  const twice = moves.filter(({ to }) => project.exists(to));
  if (twice.length) {
    throw new Error(`${twice.map(({ from, to }) => `${from} and ${to}`).join('; ')} both exist — merge the old one into the new one by hand, remove the old one, commit, then run again`);
  }
  for (const { from, to } of moves) project.move(from, to);
  // the paths written inside the moved documents: each old place, wherever it is named, becomes the new one
  for (const { to } of moves) {
    let text = project.read(to);
    for (const { from, to: now } of moves) text = text.split(from).join(now);
    project.write(to, text, 'the old paths written inside it');
  }
  return project.actions;
}
