# Review: nutrition/T01

## End review — 2026-12-03 (HEAD 2e0ba46; reviewers: request, real life, seams, architecture, security, flow test, UI review)

### Findings addressed to T01
- **R1 High (real life #1)** — liquids written by volume matched to the dried food: `bouillon`, `bouillon de volaille|boeuf|légumes` → déshydraté (1 l of stock = 564 g salt), `café` → moulu, `thé` → feuille. `FoodMatcher.java:57`. Fix: default rows to « reconstitué » / « prêt à boire » codes; `cube` unit stays for a cube.
- **R2 Medium (real life #2)** — plain words matched to a prepared dish or wrong product: lasagnes, nouilles, confiture (→ confiture de lait), vin (→ vin doux), sirop (agave, energy `-`). Fix: default rows (dry pasta, fruit jam, vin rouge/blanc, sirop de sucre/de fruits…) + a test walking the common names that fails on « préemballé » / « faite maison ».
- **R3 Medium (real life #3)** — `pâté` and `pâte` fold to `pate` → dry pasta. Fix: default row for pâté (pâté de campagne); `pâte` alone → `none` unless a better default.
- **R4 Medium (seams #2, request #1, real life #4, UI #6, flow #3)** — `/foods` uses a different word rule from the matcher: « oeufs » never lists « Oeuf cru », « crème fraîche », « sucre semoule », « farine (T45) » give 0. Decided (see Mend): `/foods` compares through `NameWords` (articles and brackets dropped, plural s/x tolerated on every word of `q` and of the names); contract amended by main. Test: « œufs » → 22000 on page 1, « crème fraîche » finds a crème fraîche.
- **R5 Medium (security #1)** — PUT `/choices` → 500 for a valid 120-char name whose fold expands > 2× (Hangul under NFD: 360 > VARCHAR(240)). Fix: validate the key length → 400 `too_long` (field `ingredient`), test with such a name.
- **R6 Medium (security #2, #3)** — `/foods?q=` of only combining marks → 500 (`words.getFirst()`); a choice name of only marks stores key `""`. Fix: empty folded key / empty words → 400 `required`.
- **R7 Medium (architecture #1)** — `TextFold` in `common.business` forced a carve-out in `LayerBordersTest`. Decided: move to `app.maevidoo.common.data.TextFold`, revert `LayerBordersTest` to BASE; add `TextFoldTest` (architecture #6).
- **R8 Low (architecture #2)** — `NutritionValidator` copies the recipe ingredient limits with no guard. Fix: a shared test under `backend/src/test/java/app/maevidoo/` asserting the constants are equal; `KEY_LENGTH` derived/commented.
- **R9 Low (real life #5)** — units not recognised: cuillerée(s) à soupe/café, cuil. à soupe/café, boîte/boite, morceau(x), filet, cuillère à dessert, cuillère alone. Fix: rows in `units.csv`.
- **R10 Low (real life #6)** — PUT read-then-save races on a new key → PK violation → error shown though kept. Fix: catch the duplicate and update (or upsert).
- **R11 Low (security #4)** — NUL and lone surrogates accepted in names. Fix: reject control characters and unpaired surrogates as `format` in the nutrition validator (do not change recipes behaviour in this task).
- **R12 Low (seams #4)** — `FoodSearch` repeats the inner-spaces regex: use `InputText`/`NameWords` (covered by R4).
- Not mended here: architecture #3 (UiButton, T02), #4 / seams #5 (`docs/api-recipes.md` § Java packages → follow-up idea), #5 InputText (accepted).

### Decisions that are not defects (real life D1–D5), main's ruling
- D1 → **decided**: a choice is keyed by the matcher's key (`NameWords`: articles, brackets, plural dropped), so « oeufs », « oeuf », « d'oeufs » share it. Contract amended. (undo: key back to `TextFold(clean(name))`).
- D2 → **decided**: brackets — try the full name first (default list then prefix), then the name without brackets.
- D3 → **decided**: a chosen food with no piece weight falls back to the piece weight of the automatic match for that name.
- D4 → no change. D5 → idea « Écran mes correspondances ».
