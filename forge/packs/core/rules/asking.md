# Rule: asking the human

Two rules, in this order.

**1. Look it up before asking.** Most questions already have their answer, and a developer should not be asked what the project already says. Check, in this order:
- `forge/project.md` (packs, `knowledge`, `commands`, `notes`);
- the repository (code, its documents, its tests);
- the request and its briefs;
- what was decided before, and why: the feature's `feature.md` while it is open, then the closed tasks — `node forge/packs/core/tools/backlog.mjs archive --feature <feature>`, and `backlog.mjs show <feature>/<task-id>` for one.

Ask only what none of them settles **and** that changes the result: an acceptance criterion, the scope, a visible behaviour, something costly to undo. Everything else is decided, and written down as an `assumption:`.

**2. A question that remains goes through the host's question tool — or the decision page (below) when the round is longer than one call takes. Never as text in a reply.** That covers `/forge-init` setup, Align, the **Go** gate, a blocked Code agent and a sizing doubt.

**Why:** nothing guarantees the developer reads a paragraph of chat. A question buried in a reply gets missed or half-answered, and the run goes on with a guess. A question dialog stops the run at the decision, shows the options side by side, and returns an unambiguous answer the agent can record.

## Which tool

| Host | Tool |
|------|------|
| Claude Code | `AskUserQuestion` |
| Antigravity | `ask_question` |
| Cursor / GitHub Copilot | the ask-question tool the session exposes, if any |
| None available (text is allowed) | the questions **alone, as the last lines of the message**, numbered, with A/B/C + **Other**. Then stop and wait: no work continues past an unanswered question |
| The decision page's cases (below: a round longer than one call, the human said they answer from a phone, or asked for the page) with nothing to publish it with — the second case where text is allowed | the page's path plus the same numbered questions in chat |

Use what the session actually lists — never invent a tool name. State the fallback once (`No question tool in this host — asking in chat`).

## How to ask

- **One decision per question**, 2–4 concrete options. The tool adds "Other" itself — do not add one.
- **Put your recommendation first** and mark it `(Recommended)`; give each option a one-line consequence, not a restatement of its label.
- **Batch**: all questions of one round in a single call. A call takes about 4: a longer round is a decision page (below).
- **Ask only what the human must decide** (rule 1). Say in the question what was already looked up, so the human does not answer what the project knows (`project.md and DESIGN.md do not say whether…`).
- **Never a question inside a report or a summary.** A question written in the middle of a reply is not asked. If a host tool exists and a question matters, call the tool.
- The question must stand alone: name the feature/task and the thing being decided — the human may see only the dialog.
- **Go gate** = a question too: `Go` (recommended when the plan passed its checks) / `Revise` — with the task count and ceremony in the question text. The Go of a risky task is its own question, never on a page with other questions.

## A round longer than one call, or a human on a phone — the decision page

- **When**: a round longer than one call, the human said they answer from a phone, or asked for the page. Everything else stays in the question tool, as above: **One question**, a round that fits one call, the setup lists of `/forge-init`.
- **How**: No tool writes this page — you do: copy `forge/packs/core/templates/decision-page.html` and change its `<title>` and its JSON block, nothing else (the file says how; in the block write `<` as `\u003c`, also in a text copied from elsewhere — the page cannot protect itself from its own author; open it once: a first line saying it could not be read means the block is broken). Put it in the harness's scratch folder, else in `epics/.board/` (if you make that folder yourself, write a `.gitignore` holding `*` in it) — **never committed**. Where the harness publishes (an Artifact in Claude): publish it and give the link. Elsewhere (Cursor, Copilot, Gemini): give its path **and** the same questions in chat, numbered, with the same choices — a human away from the machine can still answer. Change a page already given only when its questions changed: publishing it again changed drops the answers already given there. Then stop and wait; the text of **Copy my answers**, or the reply, is recorded like any answer. In it, `Other, or not sure: …` is the human's answer in their own words — act on it or ask about it; `no answer yet` decides nothing.
- **A good page**: every choice says **what it implies** — what the human will see, what it costs, what cannot be undone — in plain words and short sentences: a human who does not see what a choice brings refuses it. **Other, or not sure** is never removed (the page adds it to every question, with a text field). **Nothing is decided by the absence of an answer**: a question left empty is asked again, never taken as the recommended choice.

## Who asks

Only **main** talks to the human. A worker (Orient, Code, a reviewer, a lens) that needs an answer writes the question in `notes.md` (Code handoff → blocking questions), returns; main answers what the plan or the code already settles, asks the human the rest — then resumes the same worker with the answer (a fresh one only when the host cannot resume).

**Asking the one who made the plan — as a person would.** The one who made the plan knows more than the task says. A coder that has read the task and looked at the code, and is left with a doubt whose wrong reading would cost, asks before its first edit: 2 or 3 questions in one go, each with how it reads the point today. A reviewer does the same on a change of some size, before judging — and stays the same fresh reviewer when it is resumed with the answer: it never takes the author's context. A clear, small task: no question. Measured: such a round costs under a minute and a few thousand tokens when it comes first, several times more in the middle of the work.

**Who lives how long.** The one who made the plan lives for the whole workflow: questions come back to it. Main is that one in `/forge`; a plan made by a sub-agent → keep that agent and resume it, never plan again from nothing. The author lives until the task closes (the mend resumes it). A reviewer is always fresh.

**What the planner cannot settle goes to the human, at once.** A question the plan, the task and the code do not answer, and that changes the result, is asked as soon as it is seen — while planning if possible, never left for the coder to find after half an hour of work. The planner asks its own questions the same way: if it does not understand, it asks, early.

## When an earlier decision of the human is the problem

A human often decides from one short sentence, without the code, sometimes without seeing what follows from it. When a decision already taken turns out to stand in the way — the way it names cannot reach the result it asks, or it contradicts another decision — say so, once, and well:

- **Say that it is one of their own earlier decisions**, which one, and when it was taken. Never work around it in silence, never override it.
- **Say what was found**: the measurement or the case, in plain words (`in 6 against 6 with 10 children, this rule leaves two children 4 minutes behind`), not the mechanism.
- **Say that this one deserves a closer look**: it is the moment to take time on it, not to tap the first choice.
- **Each choice with what it implies** — what they will see, what it costs, what cannot be undone — and **your recommendation first**. On a phone it must still be clear: the decision page.
- **It does not block the coding.** Go on with everything that does not depend on the answer. The human keeps the decision after reading this → it is obeyed, recorded with its date, and not raised again; its known cost goes in the closing report, one line.

## After the answer

Record it where the next agent will read it: decisions in `task.md` Notes or `notes.md` § Decisions, with the date. An answer that only lives in chat is lost at the next session.
