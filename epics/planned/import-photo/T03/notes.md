# Task notes: import-photo/T03

> **Agent working file.** Orient, Code and Debug append their section here — one writer at a time; each author of a team writes only the `notes.md` of its own task.
> Humans read `task.md`. This file is disposable: the close keeps one sentence and at most three decisions of it (`backlog.mjs close`), and deletes it.
> Leave a section empty when the task does not use it.

## Orient
<!-- Written by main, or by the Orient agent on a large area (forge/packs/core/personas/orient.md). One fact per line; sub-bullets under a field are fine. -->
- Request (one line):
- code_root:
- Briefs / visual refs read:
- Locations: <!-- path — why relevant -->
- Already exists? / reuse candidates:
- Existing flows on the screen or module touched: <!-- what a user can already do there — author and testers check they still work -->
- Recommended location for new work:
- Closed work checked: <!-- only when the request builds on earlier work: `backlog.mjs show <feature>/<task-id>` — still true in the code? (path:line) -->
- Navigation gaps: <!-- what could not be found in the repo -->
- Questions for Align: <!-- product decisions left open — main asks the human -->

## Ground
<!-- Optional. Facts checked in the repo: types, APIs, tests that lock behaviour (path:line). -->
-

## Product lenses
<!-- Filled by /forge (main) at planning — workers leave it alone. Load-trace (product-lenses.md) and any `omitted: <brief section> — <reason>` lines (brief-fidelity.md). -->
- class: micro | standard | complex
- loaded:

## Plan
<!-- Code writes this BEFORE the first product-code edit. A few lines; one line for a one-line fix. The mend appends `### Mend`. -->
- Approach (back first, then front, then docs/e2e/captures):
  1. api: enum `ReaderChoice` (`ollama`, `claude`; `PARAMETER = "reader"`, `DEFAULT = OLLAMA`, `fromCode`), like `PhotoSize`.
  2. service: `RecipeReadingPrompt` (one source, AC-4): `INSTRUCTIONS`, `REQUEST`, `schema()` (Map, built from `RecipeCategory`), `parse(json)` → `RawRecipeReading` or `reading_failed`. `ClaudeRecipeReader` uses it (its schema/parse/records move there; its own Jackson 2 parse replaced by the shared one).
  3. service: `OllamaRecipeReader` (`java.net.http.HttpClient`, JDK, no dependency): `POST {url}/api/chat`, body `{model, messages:[system=INSTRUCTIONS, user=REQUEST+images[base64]], stream:false, format:schema, options:{temperature:0}}`; whole exchange bounded by `timeout` (`sendAsync(...).get(timeout)`, cancelled past it); blank url → `reading_unavailable`; refused/unreachable/timeout/≠2xx/unreadable JSON → `reading_failed`; logs only status or exception class. `OllamaProperties` (`maevidoo.reading.ollama.{url,model,timeout}`; defaults in application.properties: `http://localhost:11434`, `qwen3-vl:32b`, `120s`); test profile empties the url.
  4. business: record `RecipeReaders(ollama, claude)` with `of(ReaderChoice)` (exhaustive switch); `RecipeReadingService.read(file, choice)`; `ReadingConfiguration` wires both readers + `RecipeReaders`. `RecipeReader` unchanged.
  5. controller: `?reader=` parsed like `?size=` (unknown → 400 `invalid_input` `format` on `reader`, key `error.recipe.reading.reader.format`), checked before the file.
  6. front model: `ReadingReader` const/type (`ollama`|`claude`), `READING_TIMEOUT_MS` per reader (150 000 / 90 000), `claudeOffered(failure)` rule (noRecipe, unavailable, failed).
  7. front data: `readPhoto(photo, signal, reader)` → `?reader=`, timeout of that reader.
  8. front store: `reading: Resource<ReadingReader | null>` (value = reader of the last reading, kept on failure); `forgetReader()` (« Non »).
  9. facade: `readPhoto(file)` always Ollama, keeps the reduced picture; `offerClaude` signal; `readWithClaude()` (same picture, `reader=claude`, same outcome as `readPhoto`); `declineClaude()`; cancel/reset/success forget the picture. Mock follows.
  10. screen: `ImportPhotoView` shows, inside the failure alert, « Lire avec Claude à la place ? » + the Anthropic notice + « Lire avec Claude » / « Non »; NewContainer wires them (focus back on the action after either). fr.json `form.import.claude.*`.
  11. docs/api-recipes.md (route param, Ollama configuration, front end paragraph), README section in French; e2e Ollama 502 → proposal → Claude 200 → form filled; captures 390/320.
- What is concerned:
  - `RecipeReadingService(RecipeReader)` constructor — change (→ `RecipeReaders`); `RecipeReadingServiceTest` — change.
  - `RecipeReadingApiTest` `@MockitoBean RecipeReader` — change (two readers now: mocks of `OllamaRecipeReader`/`ClaudeRecipeReader`).
  - `RecipeReadingConfigurationTest` — change (Ollama defaults, both readers 503 without settings).
  - `ClaudeRecipeReaderTest` (`draft`, `schema`) — change only where names moved.
  - `RecipesRepository.readPhoto` — callers: facade impl (change), repository spec (change).
  - `RecipesFacade` abstract members added → impl, mock (compiler finds them); facade spec repository mock — change.
  - `READING_TIMEOUT_MS` — repository only (change); docs mention 90 s — change.
  - `ImportPhotoView` / `NewContainer` — change; list screen — no change (it only holds the picture).
- Files to touch: backend recipes/{api/ReaderChoice, business/{RecipeReaders, RecipeReadingService}, service/{RecipeReadingPrompt, OllamaRecipeReader, OllamaProperties, ClaudeRecipeReader, ReadingConfiguration, RecipeReadingController}}, resources/{application.properties, messages.properties}, test resources + tests; frontend state/recipes/{model, data/repository, store, facade/*, testing/mock} + specs, new/{import-photo-view, new-container} + spec, public/i18n/fr.json, e2e/recipes/{api-simulated, import-photo.spec}; docs/api-recipes.md; README.md.
- Reuse: `PhotoSize` parse pattern + `FieldError`/`InvalidInputException`; `ClaudeRecipeReader` instructions/schema/records (moved, not copied); `RecipeReadingCleaner` unchanged; front `LastWins`, `readingFailureOf`, `RecipeImages.prepare`, `UiButton`/`UiMessage`; e2e `simulateApi().reading` (gains the reader of each request). Ollama: JDK `HttpClient` + Jackson 3 (`tools.jackson`, already on the classpath) — no SDK (library-first).

### Mend
- Findings A1–A6, F3, F4, F6 (backend, properties, docs, README); front findings are another author's. Steps: A1/A2 in `OllamaRecipeReader` + `OllamaProperties` (+ application.properties); A4 `RecipeReadingPrompt.schema()` in LinkedHashMaps; A5 `ClaudeRecipeReader.EFFORT` LOW + `maevidoo.reading.timeout=90s`; F3 import; F6 checks in the records' compact constructors; A3 new `ReadingRunner` (DeferredResult, reading on a virtual thread, connection probe, interrupt on close) used by `RecipeReadingController`; tests per finding; docs + README.

## Decisions
<!-- Only real ones — a choice a future reader could not guess from the code. The close keeps three at most. -->
- [date] decision — why

## Failed approaches
<!-- Only when something was tried and dropped. -->
- [date] tried — failed because

## Code handoff
<!-- Leave out the lines that do not apply. The mend appends a `### Mend` block: what each finding became (fixed · decided for you: … (undo: …) · for the owner · disputed: both sides · left as follow-up). -->
### Build — 2026-12-06
- read: ClaudeRecipeReader, ReadingConfiguration, ReadingProperties, RecipeReadingController · business RecipeReader, RawRecipeReading, RecipeReadingException, RecipeReadingCleaner (+ RecipeReadingService) · T01/notes.md, T02/notes.md · docs/api-recipes.md § Reading a recipe from a photo · new-container.ts, import-photo-view.ts, facade/store/repository/model of the reading, e2e/recipes/import-photo.spec.ts + api-simulated.ts · forge/packs/java/rules/{architecture, coding-standard, library-first}.md · forge/packs/angular/rules/{architecture, coding-standard}.md · not read: https://docs.ollama.com/api/chat and /capabilities/structured-outputs — the egress proxy refuses docs.ollama.com (403); built on the request shape the orchestrator quoted from those pages (POST /api/chat, images base64 without prefix, stream false, format = JSON schema, options.temperature, message.content, 404 for a missing model).
- loaded during the work: LayerBordersTest (where `RecipeReaders` may live), JsonConfiguration (Jackson 3 defaults), MessagesTest (keys written whole), libs/ui-wrapper button/message (compact size, full-row stretch), docs/code-ledger/recipes.md (backlog).
- exposes: `POST /api/recipes/readings?reader=ollama|claude` (default `ollama`; unknown → 400 `invalid_input` `format` on `reader`) · Java `recipes.api.ReaderChoice`, `recipes.business.RecipeReaders`, `RecipeReadingService.read(byte[], ReaderChoice)`, `service.OllamaRecipeReader`, `service.OllamaProperties` (`maevidoo.reading.ollama.{url,model,timeout}`), `service.RecipeReadingPrompt` (INSTRUCTIONS, REQUEST, `schema()`, `parse(json)`) · front `RecipesRepository.readPhoto(photo, signal, reader)`, model `ReadingReader`, `READING_TIMEOUT_MS[reader]`, `claudeMayRead(failure)`, facade `offerClaude`, `readWithClaude()`, `declineClaude()`, view inputs/outputs `offerClaude` / `readWithClaude` / `declineClaude`, e2e `simulateApi().reading.answer(reader)`, `.reading.readers`, `.readingBodies`.
- Summary: back — `RecipeReadingPrompt` is the one source of instructions, JSON schema and answer parsing (moved out of `ClaudeRecipeReader`, which now uses it; its parse moved from the SDK's Jackson 2 to Jackson 3, same records). `OllamaRecipeReader` (JDK `HttpClient`, no dependency): system = instructions, user = request + `images`, `stream:false`, `format` = schema, `options.temperature:0`; the whole exchange bounded by the timeout (`sendAsync().get(timeout)`, cancelled past it); blank/invalid url → 503 `reading_unavailable`; refused, unreachable, timeout, status ≠ 2xx, unreadable JSON → 502 `reading_failed`; logs only the status / exception class. `RecipeReaders(ollama, claude)` picked by `ReaderChoice` in the service; controller parses `?reader=` like `?size=`. Front — the first reading is always `reader=ollama` (150 s), the facade keeps the redrawn picture; on 422/502/503/network/timeout/other (not a refusal of the picture) `offerClaude` is true and the failure alert adds « Lire avec Claude à la place ? », « La photo sera envoyée à Anthropic pour être lue par Claude. », « Lire avec Claude » / « Non » (accessible name « Non, ne pas lire avec Claude »). Yes → same bytes with `reader=claude` (90 s), same wait/Annuler/fill/focus; a Claude failure shows the usual text, no new question. No → the question goes, the failure text stays, form intact. Focus on the import action after either. Docs: api-recipes.md (param, failures per reader, Ollama settings, request shape, front-end paragraph), README « Lecture des photos avec Ollama » in French.
- assumption: system + user messages for Ollama (instructions as `system`, as for Claude) rather than one user message — same split for both readers; `images` on the user message as the API asks.
- assumption: an invalid url (not http(s), no host) turns Ollama off (503, warning at start) instead of stopping the application — the rest of the app keeps working, as without a Claude key.
- assumption: `?reader=` is case-sensitive and an empty value is refused (400), as `?size=`.
- assumption: after « Non » the failure text stays shown (only the question goes) — the cook still knows why nothing was read.
- assumption: the focus stays on « Importer depuis une photo » when the question appears (not on « Lire avec Claude »): an Enter pressed by habit never sends the photo to Anthropic; the alert announces the question.
- assumption: at 320 px the two answers stack, each on a full row (they cannot fit side by side beside the alert icon); side by side from 390 px.
- assumption: Claude's answer is now parsed by Jackson 3 (shared parse) — same behaviour on the existing Claude tests (9/9).
- Left as follow-up: the schema uses `anyOf [type, null]` for nullable fields (accepted by Claude); Ollama's conversion of a JSON schema to a grammar was not checked against a real Ollama — if `qwen3-vl` ignores or rejects it, `type: ["string","null"]` is the fallback to try (one place, `RecipeReadingPrompt.schema`). Ledger C-16/C-17/C-19 sit in files touched but need decisions beyond S: left.
- Backlog picked up: none.
- Blocking questions: none.

### Mend — 2026-12-06
- A1 fixed: `maevidoo.reading.ollama.connect-timeout` (5 s) is the HTTP client's connect timeout; the reading timeout stays 120 s.
- A2 fixed: the request adds `"think": false`, `"keep_alive"` (`maevidoo.reading.ollama.keep-alive`, `30m`) and `options.num_ctx` (`maevidoo.reading.ollama.context-length`, 8192); temperature 0 kept.
- A3 fixed: the route returns a `DeferredResult` (`ReadingRunner`): the reading runs on a virtual thread; every second, once the request is async, a no-op `ReadListener` makes `ServletInputStream.available()` look at the socket without blocking (> 0 or IOException = the client closed); then, or on the async error/timeout, the thread is interrupted → `OllamaRecipeReader` cancels its `sendAsync` (closes the connection: Ollama stops generating); the Claude path stops the same way (the SDK's OkHttp call on an interrupted virtual thread closes its socket — tested). Backstop 5 min past which the request answers 502 (each reader still bounds itself). Tried first and dropped: probing with `103 Early Hints` — Tomcat buffers them until the final response (nothing reaches a dead socket) and the JDK client refuses more than 8 interim responses.
- A4 fixed: schema fields in order title, servings, category, ingredients, steps, tags (ingredient: quantity, unit, name), `required` in that order; `anyOf` kept, fallback `type: [x, "null"]` written in README § Dépannage.
- A5 fixed: Claude effort LOW, server timeout 90 s; docs say the front waits 120 s for Claude (value set by the front author's mend).
- A6 fixed: README firewall rule limited to the API machine's address (PowerShell `-RemoteAddress`), and `ANTHROPIC_LOG` to keep unset in production.
- F3 fixed: unused `BetaContentBlock` import removed.
- F4 fixed: docs ErrorBody codes list adds `no_recipe_found` (422), `reading_failed` (502), `reading_unavailable` (503); the « 502 du proxy » sentence says how a plain-text proxy 502/504 is read.
- F6 fixed: `OllamaProperties` and `ReadingProperties` check their settings in the compact constructor (model, timeouts, keep-alive, context length; url and key may be blank = reader off), message = the setting's name, never its value. Chosen over `@Validated` + Bean Validation: `spring-boot-starter-validation` is absent and would be a new dependency for two records; the check also holds for a record built in a test.
- exposes (changed): `RecipeReadingController.read` now returns `DeferredResult<RecipeReading>` (same route, same answers); `OllamaProperties(url, model, timeout, connectTimeout, keepAlive, contextLength)`; `ReadingRunner.run(Supplier, ServletRequest)`; test helper `RecipeReadingApiTest.answered(mvc, request)` (MockMvc async dispatch), `SlowOllama`.
- assumption: the probe treats any byte sent after the photo as "client gone" (a browser never pipelines on this route).
- Left as follow-up: none.
- F1w fixed: an Ollama 503 (`unavailable` while Claude is offered, or after « Non ») now says « La lecture sur votre PC n'est pas configurée. » (`form.import.failure.ollamaUnavailable`), then « Lire avec Claude à la place ? »; Claude's 503 keeps « L'import par photo n'est pas configuré… ». Decided in `ImportPhotoView` (`failureText`; a `declined` linkedSignal reset with each reading keeps the Ollama text after « Non », when the facade has forgotten the reader) — no facade or store change.
- Backend mend carried over: Claude's server timeout becomes 90 s → `READING_TIMEOUT_MS.claude` = 120 000 (Ollama stays 150 000); model comment, model spec and repository spec follow.
- F2 (shared with T02): reading text no longer promises 10–30 s (see T02 § Mend).

## Self-check
<!-- PASS = the author's claim that the work is ready for the end review — not a verdict. The mend appends `### Mend` with the tests run and the reviewer's reproduction, now passing. -->
### Build — PASS
- Plan written before the first code edit: yes
- Commands run (final tree):
  - before the first edit: backend reading tests + borders → exit 0; `npm --prefix frontend test -- --include='src/app/recipes/**'` → 13 files, 180 passed
  - `JAVA_HOME=/opt/jdk25 mvn -q -f backend/pom.xml verify` → exit 0, 39 suites, 304 tests, 0 failures, 0 errors (LayerBordersTest, ZoneBordersTest, MessagesTest green)
  - `npm --prefix frontend test` → 33 files, 319 passed, 0 failed
  - `npm --prefix frontend run lint` → All files pass linting
  - `npm --prefix frontend run build` → bundle generation complete, no warning
  - `npm --prefix frontend run e2e -- --trace off` → 30 passed (4 new)
  - mutations: Ollama status check `>= 500` instead of `!= 2xx` → `aMissingModelOrAnyStatusNot2xxIsReadingFailed` red (it first passed for the wrong reason: tightened so the status alone decides); facade offer ignoring the reader → 2 facade specs red. Both restored.
- AC evidence:
  - AC-1: RecipeReadingApiTest `withoutReaderOllamaReads`, `readerOllamaOrClaudeChoosesWhoReads`, `anUnknownReaderIs400FormatOnReader` (gpt, OLLAMA, "", " claude"; no reader called), `aClaudeReadingFailsAsAnOllamaOneDoes`; RecipeReadingServiceTest `theReaderAskedForReads`.
  - AC-2: OllamaRecipeReaderTest (JDK HttpServer on a free loopback port) `sendsTheImageTheModelTheSchemaNoStreamingAndTemperatureZero` (POST /api/chat, JSON, model, stream false, temperature 0, system/user, base64 without prefix, format == shared schema), `readsTheMessageContentAsTheDraft`, `anUrlEndingWithASlashStillReachesApiChat`; RecipeReadingConfigurationTest `ollamaHasItsDefaultsAndTheTestProfileTurnsItOff` (localhost:11434, qwen3-vl:32b, 120 s).
  - AC-3: `aBlankOrInvalidUrlIsUnavailable`, `aMissingModelOrAnyStatusNot2xxIsReadingFailed` (404/500/503/302 + Ollama's real 404 body), `anUnreadableAnswerIsReadingFailed` (9 bodies), `aComputerThatRefusesTheConnectionIsReadingFailed`, `anAnswerLaterThanTheTimeoutIsReadingFailedAtTheTimeout` (300 ms), `neitherTheImageNorTheTextReadIsEverLogged` (captured output); config test `withoutAnOllamaUrlTheDefaultReadingAnswers503ReadingUnavailable`.
  - AC-4: `RecipeReadingPrompt` is the only place holding INSTRUCTIONS/REQUEST/schema/parse; `grep -rn "You read a photo" backend/src/main` → 1 hit; the Ollama test compares `format` to `RecipeReadingPrompt.schema()`, ClaudeRecipeReaderTest still checks the schema in the Claude request.
  - AC-5: model spec « 150 s for Ollama, 90 s for Claude »; repository spec `it.each` ollama 150 000 / claude 90 000 ms (cancelled at the limit, not 1 ms before).
  - AC-8: facade specs « Ollama first… » (always `ollama` first; offer per failure: 422/503/502/0/500 yes, 400 format/too_long/413/refused-before-send no; same redrawn Blob to Claude, prepare once; Claude failure → no new offer; decline; cancel; reset); container specs « Ollama failed: Claude is offered » (alert holds failure + question + Anthropic notice; Lire avec Claude → reading, then filled, focus title, « vérifiez »; Claude failure → usual text only; Non → declineClaude, failure stays, form intact, focus on action); e2e « Ollama fails: Claude is offered, reads the same picture… » (502 → offer → Claude 200 → form filled, readers [ollama, claude], same bytes), « Ollama fails, « Non »… » (422 → Non → nothing sent; then Claude 503 → usual text, no question); texts in fr.json `form.import.claude.*`.
  - AC-6: docs/api-recipes.md (reader param, failures per reader, `maevidoo.reading.ollama.{url,model,timeout}` table, request shape, front end); README « Lecture des photos avec Ollama » (`ollama pull qwen3-vl:32b`, `OLLAMA_HOST=0.0.0.0`, firewall 11434, `MAEVIDOO_READING_OLLAMA_URL=http://<ip-du-pc>:11434`).
  - AC-7: commands above.
- Captures (e2e with EVIDENCE, deviceScaleFactor 1): evidence/390x844-claude-offer.png (answers side by side), evidence/320x568-claude-offer.png (each answer on its full row) — looked at: nothing cut, « Anthropic » not hyphenated, buttons ≥ 48 px (asserted).
- Neighbour flows (e2e, before → after): import from the list → filled → saved; replace confirmation, 422/503/not an image/« Annuler »; create/edit/delete, photos, list, nutrition — 26 → 30 passed, none broken.
- UI probe (dev server :4300, `--mobile`, `--scale "4,8,12,16,24,32,48"`):
  - 390x844 offer (readings blocked → 502, picture set by --before): 0 High, 0 Medium, 1 Low (`cramped-chevron` on the category select — existing wrapper, known since T02), no overflow, 0 page errors
  - 320x568 offer: same, 0 High, 0 Medium, 1 Low
  - 390x844 / 320x568 as loaded: 0 High, 0 Medium, 1 Low (same)

### Mend — PASS
- `JAVA_HOME=/opt/jdk25 mvn -q -f backend/pom.xml verify` → exit 0, 40 suites, 310 tests, 0 failures, 0 errors (LayerBordersTest, ZoneBordersTest, MessagesTest green; was 39/304).
- A1: `OllamaRecipeReaderTest.aComputerThatDoesNotAnswerFailsAtTheConnectTimeout` (full accept queue = no answer to the connection; connect 300 ms, reading 30 s → 502 in < 5 s, `HttpConnectTimeoutException` logged).
- A2: `sendsTheImageTheModelTheSchemaNoStreamingAndTemperatureZero` asserts `think` false, `keep_alive` "30m", `options.num_ctx` 8192; config test asserts the defaults (5 s, 30m, 8192).
- A3 (the reviewer's case, now passing): `RecipeReadingDisconnectTest` (real Tomcat on a free port, simulated Ollama on a raw socket): a client that sends a photo then closes → the simulated Ollama sees its connection closed (≈ 1.3 s); a reading of 3 s (several probes) still answers 200 with the draft. Mutation: probe never reporting "gone" → the first test red. Reader level: `anInterruptedReadingClosesItsConnectionToOllama`, `ClaudeRecipeReaderTest.anInterruptedReadingClosesItsConnectionToTheApi` (SDK on a simulated API) green.
- A4: schema order via LinkedHashMap; the Ollama test still compares `format` to `RecipeReadingPrompt.schema()`, Claude tests green (10/10).
- A5: `ClaudeRecipeReaderTest` checks `EFFORT` in the request (now LOW); config test `modelAndTimeoutHaveTheirDefaults` → 90 s.
- F6: `RecipeReadingConfigurationTest.aMissingOrWrongSettingIsRefusedWithItsName` (7 cases + blank url allowed).
- F3, F4, A6: read in the diff (import gone; docs codes and proxy sentence; README firewall/`ANTHROPIC_LOG`).
- Existing reading tests (`RecipeReadingApiTest`, config test) now go through MockMvc's async dispatch: all green.
- Tests covering the change: new-container.spec « Ollama not configured (503): said as the reading on the PC…; kept after « Non » » (new) and the `it.each` of the offer (unavailable → Ollama text); « a failure of Claude shows the usual text » (Claude 503 → old text) unchanged and green; recipes.reading.spec / recipes.repository.spec timeouts 150 000 / 120 000.
- Mutation: `failureText` without `declined()` → the new spec red; restored.
- Reviewer's reproduction (Ollama 503 → « pas configuré » + « Lire avec Claude ? »): e2e « importing over a typing… » now expects the Ollama text with the question and not the old text → passing; e2e « Ollama fails, « Non »… » still shows the old text for Claude's 503.
- `npm --prefix frontend test` → 33 files, 320 passed · lint, build green · e2e → 32 passed.

## Debug
<!-- Only when /forge-debug ran. -->
- Repro:
- Root cause:
- Verify:
