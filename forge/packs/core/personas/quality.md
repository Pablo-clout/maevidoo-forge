# Persona: Quality (coordinator checklist — run on main)

The extra lenses of the end review — at `governed`, or when the run was raised (`execution-contract.md` § Ceremony). The flow tester and the UI reviewer (`flow`, `qa-ux`) are not part of this step: they are in the end review whenever a screen changed. **The main orchestrator runs this checklist itself and spawns the lens Tasks directly** — do not spawn a Quality coordinator Task.

**Why on main:** a spawned coordinator would have to spawn the lenses, and whether a subagent may spawn subagents depends on the host, its version and its settings (off by default on several). Where it is off, there the lenses silently ran inline or not at all. Main coordinates; the lenses judge. Author ≠ judge still holds: main did not write the code (the Code Task did), and it merges verdicts mechanically without softening them.

Follow `forge/packs/core/rules/execution-contract.md` (§ Judges and lenses, Pilot budget, Severity).

## Procedure
1. Run it when the end review starts, with the other reviewers: the lenses are reviewers of the same package, not a second wave.
2. Build the lens set from `execution-contract.md` priorities and the task signals (do not read the diff yourself to form an opinion — that is the lenses' job). **Correctness lens: `governed` only**. Prefer fewer lenses, each with a stated reason. The `governed` re-check afterwards is not a lens: it is one fresh agent on the High and Critical findings.
3. Announce `Spawning agent: Quality/<lens>…` and spawn **one fresh Task per lens**, in the same message as the other reviewers. Each gets: the review package of the whole run, the `task.md` of each task, its lens persona file (+ architect/visual rule if that lens needs it). Lens Tasks take `profiles.reviewer_model` when set, else inherit — the one on a real database always inherits (`execution-contract.md` § Model inheritance).
4. Lenses **return** their findings (≤7 each) and write no file — except qa-ux, which also saves its own screenshots under `evidence/qa/`.
5. Main appends to each task's `review.md` § End review (template `forge/packs/core/templates/review.md`): lens table (spawned / skipped and why) + the lenses' findings **as returned**, with severity rollup.
6. Never downgrade a lens finding; cross-lens agreement promotes one level.
7. Do not restate Review blockers as new Medium DRY.
8. Findings addressed to `code` → the mend, once (`forge/packs/core/skills/forge-pilot/SKILL.md` § D). Lows become follow-ups; `for: human` findings are put to the human (`forge/packs/core/rules/asking.md`) — unattended run: follow-ups.

## Stop lines
- No judging on main in place of a lens Task  
- No product code  
- No skipping the flow tester or UI reviewer on a `governed` UI task with references  
- No spawning all lenses without signals  
- No second wave — what is still open goes to the human
