/*
 * Migration 004 — see 004-dropped-files.md for what it changes and why.
 * The contract of a migration script: forge/migrations/README.md.
 */
export const summary = 'The files under forge/ that Forge shipped once and no longer ships are removed';

/*
 * Every path under forge/ that some version of Forge shipped and the version of this migration does not: read from git
 * (each commit's files under forge/, less the ones of the commit that added this migration), never from memory.
 * Exact paths, files only. A file Forge drops later goes in the list of the next migration, not here.
 */
const DROPPED = [
  'forge/packs/core/personas/marketing.md', // now in the pack product-plus
  'forge/packs/core/personas/psycho.md',    // now in the pack product-plus
  'forge/packs/core/rules/ceremony.md',
  'forge/packs/core/rules/epics-layout.md',
  'forge/packs/core/rules/foundation.md',
  'forge/packs/core/rules/handoff-first.md',
  'forge/packs/core/rules/memory.md',
  'forge/packs/core/rules/multi-agent.md',
  'forge/packs/core/rules/pilot-budget.md',
  'forge/packs/core/rules/quality-fanout.md',
  'forge/packs/core/rules/severity.md',
  'forge/packs/core/rules/ui-ledger.md',
  'forge/packs/core/templates/archive-entry.md',
  'forge/packs/core/templates/decisions.md',
  'forge/packs/core/templates/design-sketch.md',
  'forge/packs/core/templates/epic.md',
  'forge/packs/core/templates/foundation.md',
  'forge/packs/core/templates/ground-handoff.md',
  'forge/packs/core/templates/lens-handoff.md',
  'forge/packs/core/templates/memory-feature.md',
  'forge/packs/core/templates/memory-task.md',
  'forge/packs/core/templates/orient-handoff.md',
  'forge/packs/core/templates/review-report.md',
  'forge/packs/core/templates/self-check.md',
  'forge/packs/core/templates/sweep-report.md',
  'forge/packs/core/templates/tasks-two-pass.md',
  'forge/packs/core/templates/to-sweep-entry.md',
  'forge/packs/core/templates/to-sweep.md',
  'forge/packs/core/templates/ui-ledger.md',
  'forge/packs/core/templates/ux-sweep-report.md',
  'forge/packs/core/tools/foundation-proposal.mjs',
];

/** The dropped files this project still holds. A folder at one of these paths is not what Forge shipped: it is left. */
const held = (project) => DROPPED.filter((path) => project.exists(path) && !project.isDir(path));

export function detect(project) {
  return held(project).length > 0;
}

export function run(project) {
  for (const path of held(project)) project.remove(path);
  return project.actions;
}
