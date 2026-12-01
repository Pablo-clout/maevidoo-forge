# Review: {{task_id}}

> **Written by main only** — the author never edits this file (author ≠ reviewer); it writes `### Mend` in `notes.md`.
> Reviewers return their findings to main, which appends them under `## End review`: one sub-section per reviewer, only the findings addressed to this task's part (a finding on a seam goes to both tasks). The UI reviewer saves its own screenshots under `evidence/qa/`. No round is numbered anywhere.

## End review — {{date}}

**Scope:** <!-- the run's diff range; for a run of several tasks the package is shared -->

### <Reviewer: request | real life | seams | flow | UI | a lens> — PASS | FAIL

**Checked and found correct:** <!-- what was verified and holds -->

| # | Severity | Blocks merge? | For | Finding | Evidence |
|---|----------|---------------|-----|---------|----------|
| 1 | | yes \| no | code \| human | | |

<!-- ≤7 findings per reviewer (flow tester ≤10). Flow tester: add its flow table (Flow | Variation | ok \| defect #n \| not walked: why). UI reviewer: Where = viewport · state · element; Evidence: tester | author-only (why). -->

## Mend

| Finding | Became |
|---------|--------|
| 1 | fixed \| decided for you: … (undo: …) \| for the owner \| disputed: both sides \| left as follow-up |

<!-- Written by main from the authors' `### Mend`. Full checks run once after the mends: command → result. -->

## Re-check
<!-- `governed` only: one fresh reviewer, the High and Critical findings and their fix. -->
