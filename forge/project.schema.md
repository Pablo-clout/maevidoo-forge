# project.md schema

Canonical project routing file written by `/forge-init`.

```yaml
# forge/project.md
version: 1
name: string                 # project display name
layout: number               # the last migration applied to this project (forge/migrations/); absent = 0. Written by forge/packs/core/tools/migrate.mjs — never by hand, never by an agent
profiles:
  ceremony_default: auto | lite | standard | governed   # auto (default): the orchestrator picks per task
  worker_tier: strong | fast   # who writes the code. fast (default when unset) = cheaper/faster model ⇒ never below standard for a behaviour change
  team: wide                   # optional — every ready task of a plan starts at once, on the same files too (rules/depends-on.md rule 2b); absent: only tasks whose areas do not overlap
  agents_at_once: number       # optional — how many workers or reviewers start in one wave; absent: all at once (up to 8 authors). For a host whose quota cuts agents started together; may be a map per harness, as the model keys
  gate: auto | always          # auto (default): /forge goes on by itself after planning unless the task is risky; always: it asks Go every time
  # Optional — default when absent is inherit (omit Task model → same as parent chat).
  # Set only to force a host-specific slug on every Forge spawn; never invent ids.
  # subagent_model: inherit | <host-slug>
  # coder_model: <host-slug>       # the authors only (Code agents, mend included); absent = inherit
  # reviewer_model: <host-slug>    # every reviewer: the reader of the plan, the end review and its lenses, the read of a large mend, the re-check; absent = inherit. A reviewer on a real database always inherits
  # every model key (these three, and chaos.testers_model) may also be written per harness, when the project is opened in more than one:
  # coder_model:
  #   claude: haiku
  #   antigravity: flash
  #   cursor: inherit
  # Optional named quota/model presets — switch in one line (`backlog.mjs profile <name>`) or in chat (`profile: <name>`).
  # Active preset overrides matching keys below for the current harness; omitted keys fall back to top-level profiles.*.
  # model_profile: gemini
  # model_profiles:
  #   gemini:     { coder_model: { claude: sonnet, antigravity: flash }, reviewer_model: { claude: haiku, antigravity: flash }, agents_at_once: { antigravity: 3 } }
  #   claude_gpt: { coder_model: { antigravity: inherit }, reviewer_model: { antigravity: inherit }, agents_at_once: { antigravity: 3 } }
packs:
  enabled:                   # list of pack ids under forge/packs/
    - core                   # always implied; may still be listed
    # - angular
    # - java
    # - visual-qa
    # - safety              # short agent policy + optional Claude deny hooks
    # - hooks               # opt-in Cursor hooks.json (mechanical judge; prose remains law)
    # - product-plus        # extra product lenses: marketing, psycho (consumer-facing products)
    # - memory-bridge       # yellow: optional claude-mem/mem0 bridge (MD remains SSOT)
visual_qa: off | optional | required
commands:                    # optional — how agents run this project (detected by /forge-init; edit freely)
  dev: string                # start the app locally, e.g. npm start
  url: string                # where it answers, e.g. http://localhost:4200
  test: string               # unit tests
  lint: string               # linter / type-check, if any
  build: string              # production build, if any
  e2e: string                # end-to-end / visual tests, if any
  reset: string              # put the data back to a known state (used by /forge-sweep before it starts)
  main_branch: string        # the branch closed work is merged into, when it is neither the remote's default nor main / master (read by backlog.mjs archive / show)
knowledge:                   # optional — the project's own documents, and when an author must read them (detected by /forge-init; edit freely)
  - path: string             # e.g. DESIGN.md, docs/conventions.md, docs/api-contract.md, src/styles/tokens.css
    when: ui | data | api | always | <path glob>   # ui = anything visible · data = storage / state · api = endpoints, contracts · a glob such as src/billing/**
    about: string            # one line: what it settles
docs:                        # optional — where this project keeps the documents that describe it (forge/packs/core/rules/product-docs.md). Set a key only when the project keeps that document somewhere else
  language: string           # e.g. fr, en — the language these documents are written in; agents write in it whatever the chat's language
  vision: string             # default docs/vision.md — what the product is; the human's document
  features: string           # default docs/features.md — the map of features and workflows
  ui_canon: string           # default docs/ui-canon.md — scales, patterns, words, screens
  sweep_ledger: string       # default docs/sweep-ledger.md — what the sweeps fixed and guard, and what was decided
areas:                       # optional — the project is cut into areas (forge/packs/core/rules/areas.md). The map itself stays in the project; these are the commands that read it
  decision: mapped | later | declined <date>   # what the human answered when Forge asked; `declined` and `later` keep reviewers quiet
  map: string                # the one file that lists the areas and their folders, e.g. scripts/areas.mjs
  check: string              # every file has an area
  boundary: string           # the import rule and its counted exceptions, e.g. npm run lint
  changed: string            # which areas a change reaches
  test: string               # the FAST tests of one area, with {area}, e.g. npm run test:area -- {area} — under 30 seconds an area (rules/areas.md § 2)
  e2e: string                # browser or end-to-end tests of one area, with {area}
  enter: string              # how a test enters an area by state: the shared helper, e.g. app.phone(role, url)
  shared: [string]           # the shared code every area may import
sweep_data: disposable       # optional — set only when commands.url is a remote test instance whose data may be created and deleted by /forge-sweep
chaos:                       # optional — written by /forge-chaos-sweep after the human answered once, so later runs do not ask again
  testers_model: string      # the model the human chose for the testers, as the host names it — or a map per harness, as the profiles keys (claude: haiku · antigravity: flash_lite). Forge never fills it in by itself
  testers: number            # how many testers per workflow (default 2)
  at_once: number            # how many testers run at the same time (default 5)
  accounts: string           # how each tester gets its own test account, e.g. "chaos01@test.local … chaos15@test.local, password in .env.test"
board:                       # optional — the Forge board as one private link (forge/packs/core/rules/board.md); absent = never published
  artifact: string           # the link of the published board, written by Forge the first time the human asks for it
product_lenses: auto | off   # optional; default auto. Kill-switch only — panel is auto-detected, never asked
notes: string                # freeform (e.g. allowlisted internal APIs)
```

### Allowed top-level keys

`version`, `name`, `layout`, `profiles`, `packs`, `visual_qa`, `commands`, `knowledge`, `docs`, `areas`, `sweep_data`, `chaos`, `board`, `product_lenses`, `notes`.  
Harness: `tests/harness/validate-project-md.py` — missing `version`, invalid `ceremony_default` or a `layout` that is not a whole number → **error** (exit 1); unknown top-level keys → **warning** on stderr (exit 0 if no errors).

### Layout (`layout`)

`version` is the version of this file's own schema. `layout` is something else: how far the project's files have followed Forge's structural changes. Each change that moves or renames something an existing project already has ships as a numbered migration in `forge/migrations/`; `layout: 4` means migrations 001 to 004 are applied here. `/forge-init` reads it after every update and applies what is missing (`node forge/packs/core/tools/migrate.mjs status`). The tool is the only thing that writes the key; the installer never touches this file.

### Ceremony override (per invocation — not in project.md)

Humans may pass **`min` | `normal` | `strict`** on `/forge`, `/forge-plan` or `/forge-pilot`. Mapped to `lite | standard | governed` via `forge/packs/core/rules/execution-contract.md`.  
One-shot overrides are stored on the task (`ceremony` + `ceremony_override`), not as a project default.

### Ceremony and worker tier

`ceremony_default: auto` (or the key absent) lets the orchestrator choose the level per task from its risk and from `worker_tier`, and raise it when a run shows a problem (`forge/packs/core/rules/execution-contract.md` § Ceremony). Naming a level here forces that level as the default for every task.

`worker_tier` describes the model that writes the code in this project, not the one that plans. Set `strong` only for a top-tier model; leave `fast` (or unset) for cheaper and faster ones — measured, a cheap coder under a precise plan scores like a strong one, so what the tier changes is only the lowest level a behaviour change may start at. Change it when you change model.

### Subagent model (`profiles.subagent_model`)

Default when absent: **`inherit`** — spawn Tasks without a `model` parameter so workers use the parent chat model (`execution-contract.md` § Model inheritance).  
Set a host-specific slug only when you intentionally want every Forge worker on a different model than the chat picker. Token-economy plans (e.g. Cursor Grok / Composer pools) usually want inherit.

### Coder and reviewer models (`profiles.coder_model`, `profiles.reviewer_model`)

Optional host slugs, each for one role: the authors (Code agents, mend included) and the end-review reviewers. Absent = inherit; `subagent_model` stays the default for every other worker. **Forge never picks a model by itself** — these keys are the human's choice. What was measured (30 Nov 2026): a cheap coder under a precise plan scores like a strong one; the planner's model is what counts, and the planner runs on the session's model.

**One project, several harnesses.** A slug belongs to one host: a Claude slug means nothing to Antigravity or Cursor, and the reverse. When the project is opened in more than one, write the key as a small map, one line per harness (`claude`, `cursor`, `antigravity`, `copilot`, or the name the host gives itself) instead of one slug. An agent takes the line of the harness it runs in; no line for it means inherit; it never passes a slug written for another harness. One slug written plain still applies everywhere, as before — keep it only when a single harness opens the project.

**Starting values** — what `/forge-init` writes for the harness it runs in when the keys are absent, and says so; the human changes them freely, and a line already there is never replaced:

| Harness | Session (chosen when the session opens, not here) | `coder_model` | `reviewer_model` | `agents_at_once` |
|---|---|---|---|---|
| `claude` | the strongest the plan allows | `sonnet` | `haiku` | — |
| `antigravity` | the model chosen in its picker (not `Orchestrator` mode) | `flash` | `flash` | `3` |
| any other | — | no line: inherit | no line: inherit | — |

Why these: measured on Claude models (30 Nov – 1 Dec 2026), a precise plan makes a cheaper author score like a strong one, and cheap reviewers that read find what a strong one finds; a reviewer working on a real database is worth the session's model. Antigravity takes four words and no model name (`inherit`, `pro`, `flash`, `flash_lite`): on current builds (`agy v1.5.11+`), `flash` and `pro` route to Gemini 4 Hydrogen (High / Extra High) while `flash_lite` routes to Gemini 3.5 Flash-Lite. Measured on a 12 h continuous run of a real project (2–3 Dec 2026): capping Antigravity at 2–3 parallel `flash` agents ran >38 `flash` and 8 `inherit` agents with 0 `resource_exhausted` cuts (whereas 6 started together cut 4 in 3 minutes). On any harness, a reviewer working on a real database, a concurrency/sync core, or a critical mend read keeps the session's model (`inherit`), its re-check too.

**Named model / quota profiles (`profiles.model_profile`, `profiles.model_profiles`).** When a host gives you separate quotas (for example Antigravity's Gemini quota via `flash`/`pro`/`flash_lite` vs its separate Claude/GPT quota via `inherit` + the host model picker), define named presets under `profiles.model_profiles` and pick the active one with `profiles.model_profile`. Keys inside the active preset (`coder_model`, `reviewer_model`, `subagent_model`, `agents_at_once`, `testers_model`) override the top-level `profiles.*` keys for the current harness; any key omitted falls back to top-level `profiles.*` (or `inherit`). Switch in two ways:
- **In chat (zero file edit, works mid-session):** select the desired model in the host picker if using `inherit`, then write `profile: <name>` — applies for the rest of the session/run without touching `forge/project.md`.
- **In the repo (0-token CLI):** `node forge/packs/core/tools/backlog.mjs profile` lists presets; `node forge/packs/core/tools/backlog.mjs profile <name>` updates `model_profile:` in `forge/project.md`.

### Commands

`commands` tells workers how to run the project instead of guessing: Code and Review both run `test` / `lint` / `e2e` (Review re-runs them — it does not trust the author's claim); the **qa-ux** tester uses `dev` + `url` to run the app and capture its own screenshots. Missing keys are allowed — the tester then looks for a start script and, failing that, reports `evidence: author-only`.

### Safety pack

When `safety` is enabled: agents load only `forge/packs/safety/rules/agent-safety.md` (short).  
Hard deny = optional Claude adapters (`forge/packs/safety/install.md`). Default-branch push = org rulesets.

### Hooks pack

When `hooks` is enabled: install Cursor fragment per `forge/packs/hooks/install.md`.  
Claude stays on the safety PreToolUse path — see `forge/packs/hooks/adapters/COMPATIBILITY.md`.

### Memory-bridge pack

When `memory-bridge` is enabled: follow `forge/packs/memory-bridge/rules/memory-bridge.md`.  
No runtime is shipped — yellow enterprise adapter only. Markdown continuity stays mandatory.

Do **not** add `product_panel:` — panel mode is inferred per task by `forge/packs/core/rules/product-lenses.md`.
