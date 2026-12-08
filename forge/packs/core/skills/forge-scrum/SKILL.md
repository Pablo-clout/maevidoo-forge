# Skill: /forge-scrum

**Ceremony:** lite (runs on **main** — no subagents, low tokens, fast)

## Goal

Bring a chaotic or drifted project cleanly back to the Forge layout (`forge/packs/core/rules/artefacts.md`), propose a safe refactoring plan before moving or deleting anything, and arm the permanent 0-token safeguards (`backlog.mjs check`, `backlog.mjs close` stray guard, and optional git hooks). Never edit product code here.

## Procedure

### 1. 0-token audit first — never roam the whole repo

Run from the project root:

```bash
node forge/packs/core/tools/backlog.mjs audit --json
```

- **`clean: true` and `hooks_installed: true`** → print a 3-line summary (layout level, hooks armed, open packages from `backlog.mjs status`) and **stop**. Do not read other files.
- **`layout.needs_migration: true`** → also run `node forge/packs/core/tools/migrate.mjs plan` (never `apply` yet).

### 2. Targeted reads only

Read **only** the stray or ambiguous files listed in `audit.strays` (first ~40 lines each — never dump full files into chat) so you know what actually lives inside each one:
- active tasks/notes that belong in `epics/planned/` (or `epics/ideas/`),
- user briefs/specs that belong outside `epics/` (e.g. under *docs/briefs/*),
- session handoff lines that belong in `epics/_next-task-prompt.md`,
- durable product/architecture knowledge that belongs in `docs/vision.md` or `docs/features.md` (proposed, never silently edited),
- obsolete manual lists/indexes (e.g. *ce-qui-reste-a-faire.md*) replaced by `backlog.mjs status` and `backlog.mjs next`.

### 3. Propose one refactoring plan and ask once (no changes yet)

Show a compact table grouped by action, covering only what needs work:

| Category | Path | What is inside (1 line) | Proposed action |
|----------|------|-------------------------|-----------------|
| Migration | … | pending Forge layout migration | `migrate.mjs apply` |
| Mechanical | … | archived task folder still on disk | `backlog.mjs check --fix` |
| Stray in `epics/` | … | … | Move to *docs/briefs/* · Convert open items → `epics/ideas/` + `git rm` · Fold into `epics/_next-task-prompt.md` + `git rm` · Move to `epics/planned/` · Delete (git keeps history) · Keep |
| Safeguards | git hooks | `post-merge` + `pre-push` check | `backlog.mjs hooks install` |

If `audit.naming` lists cryptic package/task slugs or packages without an explicit `merge_stop`, list them as **optional** follow-ups (never rename folders referenced by active worktrees or branches without asking).

Ask **once** through the host's question tool (`forge/packs/core/rules/asking.md`): `Apply plan` · `Adjust first` · `Not now`. Never move, delete or rewrite any user document before the human approves.

### 4. Apply approved steps & verify

1. Apply only what the human approved, in safe order: `migrate.mjs apply` (requires clean git tree) → `backlog.mjs check --fix` → `backlog.mjs idea` / `git mv` / `git rm` → `backlog.mjs hooks install`.
2. Update any broken links in `epics/_next-task-prompt.md` or `forge/project.md` that pointed at moved paths.
3. Re-run `node forge/packs/core/tools/backlog.mjs check` and `node forge/packs/core/tools/backlog.mjs status`.
4. Report the before/after counts (`findings: 0`, hooks status, and any files left untouched). Do **not** push and do **not** commit without the human's say-so.

## Non-negotiables

- **0-token script first:** always start with `backlog.mjs audit --json`; never scan the whole codebase.
- **No silent deletion:** every move or removal is shown in the plan and approved by the human first.
- **No product code edits:** this skill only tidies Forge layout, backlog hygiene, and safeguards.
- **Keep it cheap:** stay on main, spawn no subagents, stop immediately when already clean.
