# Export sketch (optional)

After a task is closed, if `memory-bridge` is enabled and an external store is configured by the human:

```text
Title: forge/<task-id> <YYYY-MM-DD>
Body (≤80 lines):
- Goal (1 line)
- Status: done | blocked
- What shipped, and the decisions (`backlog.mjs show <feature>/<task-id>`)
- Next: what `node forge/packs/core/tools/backlog.mjs next` lists
```

Do not export full diffs, secrets, or entire pack prose.
