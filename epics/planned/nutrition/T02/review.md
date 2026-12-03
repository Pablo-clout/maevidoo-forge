# Review: nutrition/T02

## End review — 2026-12-03 (HEAD 2e0ba46; reviewers: request, real life, seams, architecture, security, flow test, UI review)

### Findings addressed to T02
- **S1 Critical (seams #1, UI #1, flow #1)** — the food search reads `page.content`; the contract's `Page` is `{ items, page, size, totalItems, totalPages }` (real API returns `items`). Every search ends in « La recherche a échoué ». Spec and e2e simulation encode the same wrong shape. Fix: `FoodPageDto.items`, mapper, spec flush and simulation answer per contract.
- **S2 Medium (seams #3)** — the e2e simulation drifts from the backend: wrong codes/names (real T55 is 9436, egg is « Oeuf cru » 22000, defaults 19033/11017…), a line with no food keeps its unit weight (`exact`, `grams: null`), units only g/kg/…; `ChoiceResult.ingredient` is cleaned not folded. Fix: align with `backend/src/main/resources/nutrition/*.csv` and the contract (as amended in this mend).
- **S3 Medium (request #2)** — stale foods of the previous ingredient stay pressable while the new search loads → wrong food saved globally. Fix: clear foods on open/close, list busy while loading.
- **S4 Medium (request #1, UI #6, flow #3)** — the picker opens on the raw name and does not show the current food. Fix: pin the current food (when there is one) at the top of the list, pressed; the backend search becomes plural/article/bracket tolerant (T01 R4).
- **S5 Low (UI #2)** — the pressed toggle uses the filled main style like « Cuisiner »; at 320 the two halves stack. Fix: selection by tint + border (as the pressed food card), not the main fill; keep both halves on one row at 320.
- **S6 Low (UI #3)** — saving has no wording. Fix: mark the tapped food busy and announce « Enregistrement… ».
- **S7 Low (UI #4)** — « Revenir au choix automatique » misaligned (x=34 vs 16). Fix: align to the content edge.
- **S8 Low (UI #5)** — card outlines ~1.2:1. Fix: a border ≥ 3:1 for the nutrition cards (the `card` button variant), without changing other screens' tokens.
- **S9 Low (UI #7)** — the picker title repeats a long name in full. Fix: clamp to 2 lines.
- **S10 Low (UI #8)** — the exact weight is printed twice. Fix: show the counted weight only when estimated or different from the line.
- **S11 Low (UI #9)** — grams lose their decimal (« Sel 1 g » next to « 1,4 g »); « dont acides gras saturés » wraps at 320; `hyphens: auto` splits short words. Fix: always one decimal for grams, label « dont saturés » or accept wrap, no hyphenation on these blocks.
- **S12 Low (flow #2)** — focus lost to BODY after « Réessayer » on a failed computation. Fix: focus the values (or h1).
- **S13 Low (architecture #3)** — `button--card` padding differs from `link--card`; `[aria-pressed=true]` restyles every variant. Fix: align padding; limit the pressed style to `secondary`/`card`.

### For the owner (not mended)
- flow #4: a nutrient with `complete: false` and no data at all shows « 0 g * ». Recommended: keep (the asterisk and the note explain it).
- flow #5: choosing a food for a line with no quantity changes nothing but « · votre choix ». Recommended: the « non compté » line says why (« quantité manquante ») — done in the mend only if trivial, else idea.
