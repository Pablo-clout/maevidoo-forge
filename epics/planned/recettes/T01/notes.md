# Task notes: recettes/T01

> **Agent working file.** Orient, Code and Debug append their section here — one writer at a time; each author of a team writes only the `notes.md` of its own task.
> Humans read `task.md`. This file is disposable: the close keeps one sentence and at most three decisions of it (`backlog.mjs close`), and deletes it.

## Orient
- Request (one line): Pablo, 2026-12-01 — « Recettes : créer, modifier, supprimer » (squelette Angular + Spring, carte des zones, zone recettes sur mobile).
- code_root: . — `backend/` (Spring) et `frontend/` (Angular) à créer
- Briefs / visual refs read: aucun brief ; `docs/vision.md` lu (statut confirmed 2026-11-27)
- Locations: dépôt sans code — AGENTS.md, README.md, docs/vision.md, epics/, forge/
- Already exists? / reuse candidates: rien ; outils Forge seulement (`forge/packs/visual-qa/tools/run-ui-probe.mjs` pour le probe)
- Existing flows on the screen or module touched: aucun
- Recommended location for new work: voir `task.md` § Shared shapes
- Environnement vérifié (2026-12-01, conteneur cloud) : Java 21, Maven 3.9.11, Node 22, npm 10 ; Maven Central et registry.npmjs.org joignables ; start.spring.io bloqué (403 du proxy) → écrire le `pom.xml` à la main ; pas de PostgreSQL ni Docker → H2. Chromium + Playwright préinstallés (`require('playwright')`, ne pas lancer `playwright install`).
- Navigation gaps: —
- Questions for Align: photos, connexion, saisie des ingrédients — posées à Pablo ; construites sur la recommandation en attendant

## Product lenses
- class: complex (nouvelle fonctionnalité visible + governed)
- loaded: po ← écriture des AC ; ux ← écrans, formulaires, états vide/erreur ; bo ✗ ← ni argent ni opérations
- mode: panel (po, ux) — fusion par main dans task.md

## Plan
Greenfield (no code in repo; `usages.mjs` has nothing to find). Lessons: no `docs/lessons.md` → none.
1. `backend/pom.xml` by hand: Spring Boot parent (latest stable on Central: 4.2.0), starters webmvc, data-jpa, flyway (+ flyway-core), h2 (runtime); test: Boot test starters, archunit 1.5.1. `backend/.gitignore`: `data/`, `target/`.
2. `app.maevidoo.MaevidooApplication`; `application.properties` (H2 file `./data/maevidoo` — spring-boot:run works from `backend/`; `ddl-auto=validate`, open-in-view off, strict Jackson coercion: no string→number, no float→int); test profile `test` = H2 in memory.
3. Migration `V1__recettes_creation.sql`: `recette` (id identity, titre, portions, version, creee_le, modifiee_le), `recette_ingredient` and `recette_etape` (recette_id FK on delete cascade, position) — portable SQL.
4. `app.maevidoo.commun`: `Erreur` record (RFC 9457 + code + erreurs), `ErreurChamp`, `ErreurApiException` (status, code, title/detail keys), `SaisieInvalideException`, `GestionnaireErreurs` (@RestControllerAdvice: our exceptions; Jackson type errors → 400 saisie_invalide champ from JSON path, code `format`; unreadable JSON → requete_illisible; framework 4xx keep status; anything else → 500 erreur_interne, logged, generic text); `ConfigurationHorloge` (Clock UTC).
5. `app.maevidoo.recettes`: records `Recette`, `RecetteResume`, `Ingredient`, `Etape`, `RecetteSaisie`, `RecetteModification`; entity `RecetteEntite` (+ @ElementCollection `IngredientEntite`/`EtapeEntite` with @OrderColumn, @Version); `RecetteRepository` (summary projection, no collections); `ValidateurRecette` (pure Java: trims like JS `.trim()`, limits, codes, index of sent array) → `ErreurChampRecette` enum (champ, code, message key); `RecetteService` (@Transactional, version check + Hibernate @Version for the race → 409; sort by Collator FRENCH PRIMARY); `RecetteControleur` (id parsed from String → non-numeric = 404).
6. Messages: `messages.properties` only; keys are full `"erreur.…"` literals so `MessagesTest` can scan `src/main/java` and check each exists.
7. Tests (all `*Test`): `ValidateurRecetteTest` (limits max/max+1), `RecetteApiTest` (MockMvc, AC-2..7), concurrence test, `MessagesTest`, `FrontieresZonesTest` (ArchUnit core, plain JUnit).
Reuse: nothing in repo to reuse; JDK `Collator`, Spring `MessageSource`, Hibernate `@Version` instead of hand-written equivalents. Bean Validation not used (hand validator gives the contract's codes, trimming and indexes directly) → starter-validation not added.

### Mend
- X1: in `ValidateurRecette`, check the quantity's range (`signum`/`compareTo`, cheap at any exponent) before `normaliser`; out-of-range values are no longer normalised. X2: stop the per-entry checks once a list has more than `LISTE_MAX` entries. X3/R3: `server.address=127.0.0.1`.


## Code handoff
read: forge/packs/java/personas/architect.md, forge/packs/java/rules/architecture.md, forge/packs/java/rules/coding-standard.md, forge/packs/java/rules/library-first.md, forge/packs/core/rules/areas.md § 1–3, forge/packs/core/rules/areas-split.md § Back end, forge/packs/core/rules/code-discipline.md, ../feature.md § Decisions & risks, docs/vision.md § 2, forge/project.md, forge/packs/core/personas/review-checklist.md (at the end, as § Load says) · not read: — (none left out)

exposes:
- test: `mvn -q -f backend/pom.xml verify` (51 tests, ~25 s) — unchanged from `forge/project.md`
- dev (API half): `mvn -f backend/pom.xml spring-boot:run` → http://localhost:8080 ; stop by port (`kill $(lsof -t -i:8080)`); base `backend/data/maevidoo.mv.db`, `reset: rm -rf backend/data` works
- boundary (Java half): `mvn -f backend/pom.xml test -Dtest=FrontieresZonesTest` (4 tests)
- area test (Java half): `mvn -f backend/pom.xml test -Dtest='app/maevidoo/recettes/**/*' -Dsurefire.failIfNoSpecifiedTests=false` (46 tests)
- HTTP: `/api/recettes` exactly as § Shared shapes; Java packages `app.maevidoo` (MaevidooApplication, FrontieresZonesTest in tests), `app.maevidoo.commun`, `app.maevidoo.recettes`; migration `backend/src/main/resources/db/migration/V1__recettes_creation.sql` (tables `recette`, `recette_ingredient`, `recette_etape`). Paths for T02's `areas.json`: zone recettes = `backend/src/main/java/app/maevidoo/recettes/**`, `backend/src/test/java/app/maevidoo/recettes/**`, `backend/src/main/resources/db/migration/V*__recettes_*.sql`; shared = `backend/src/main/java/app/maevidoo/commun/**`, `backend/src/test/java/app/maevidoo/commun/**`, `backend/src/main/java/app/maevidoo/MaevidooApplication.java`, `backend/src/test/java/app/maevidoo/FrontieresZonesTest.java`, `backend/pom.xml`, `backend/.gitignore`, `backend/src/main/resources/{application,messages}.properties`, `backend/src/test/resources/**`.

What changed: new `backend/` (pom, .gitignore, app, commun, recettes, migration V1, messages.properties, tests). Nothing outside `backend/` but this notes.md.
- Dependencies (library-first, all in the DoD list; latest stable on Maven Central 2026-12-01): Spring Boot parent 4.2.0 → starters `webmvc`, `data-jpa`, `flyway` (flyway-core 12.11.0), H2 2.5.252 (runtime); test: `webmvc-test`, `data-jpa-test` (JUnit 6.1.3, AssertJ 3.27.7, Mockito 5.24.0), ArchUnit 1.5.1 (`archunit` core, plain JUnit test — not the archunit-junit5 engine, so surefire's `-Dtest` filter sees it). **Not added**: `spring-boot-starter-validation` — a hand validator gives the contract's codes, JS-like trimming and sent-array indexes directly.
- Lib API verified from the resolved jars (javap): Boot 4 = Jackson 3 (`tools.jackson.*`): `JacksonException.getPath()`/`Reference`, `MapperFeature.ALLOW_COERCION_OF_SCALARS`, `DeserializationFeature.ACCEPT_FLOAT_AS_INT`, `org.springframework.boot.jackson.autoconfigure.JsonMapperBuilderCustomizer`, `org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc`.
- Reuse decision: searched the repo (no code) → create new; JDK `Collator` (sort), Spring `MessageSource` (texts), Hibernate `@Version` (lock), Jackson strict features (strict ints) rather than hand-written equivalents.
- Pre-flight (java architect): modules = one Maven module, layers by class (controller → service → repository/entity) inside the zone package as § Shared shapes imposes; no web types in the validator; no config to bind (no `@ConfigurationProperties`: nothing configurable yet); no money (quantité is BigDecimal, scale ≤ 3, compared with `compareTo`); DTO records ≠ entities; `@Transactional` on the service only, readOnly on reads; `Clock` injected (`commun.ConfigurationHorloge`). N+1: the list uses a JPQL constructor projection (no collections loaded); a single recipe loads its two collections lazily (2 selects).
- Concurrency: the service compares `version` (409 before writing) and Hibernate's `@Version` refuses the second write of a race (`OptimisticLockingFailureException` → 409 in `GestionnaireErreurs`).
- DELETE is one `delete … where id` query (0 rows → 404); child rows go by `ON DELETE CASCADE` — no read-then-delete race.
- assumption: framework errors outside the 5 codes (unknown route 404, 405, 415) keep their status and get code `requete_illisible` with the generic text — the contract lists no code for them; the front reads `status` only. To confirm or rename by main.
- assumption: a type error (`"portions": "4"`, `2.5`, `4.0`, `true`, overflow) → 400 `saisie_invalide` with one error `{champ: <JSON path>, code: format}`; Jackson stops at the first such error, so other faulty fields in that same body are not listed. Broken/absent/`null`/array body → 400 `requete_illisible` without `erreurs`.
- assumption: absent `ingredients`/`etapes` → `liste_vide` (same as `[]`); a `null` element in the list → `ingredients[i].nom` / `etapes[i].texte` `obligatoire`.
- assumption: trimming follows JS `String.prototype.trim()` (Unicode spaces incl. NBSP, line terminators, U+FEFF), so both sides count the same length.
- assumption: id path segment with more than 18 digits or a sign → 404 (like any non-numeric id).
- assumption: `modifieeLe` always advances on a PUT (+1 ms if the clock has not moved), so "incrémente modifieeLe" holds even within the same millisecond.
- assumption: messages are French whatever `Accept-Language` says (`spring.web.locale=fr`, fixed resolver) — the only language; numbers in them use French grouping (`2 000`, narrow no-break space).
- Convention for AC-11: a message key is always a full `"erreur.…"` literal in Java (never concatenated) — `MessagesTest` scans `src/main/java` for them.
- Field code `conflit` exists in `CodeChamp` (contract) but nothing emits it: a stale version is a 409 without `erreurs`.
- Flyway 12.11 warns at start-up that H2 2.5.252 is newer than the version it was verified with — harmless here; follow-up if it ever matters.
- Not done / for main: `forge/project.md` commands need no change for the Java half. `areas.check`/`areas.changed` and the npm halves not run (T02's).

## Self-check
Plan written in notes.md before the first product-code edit: yes. Lessons: none (`docs/lessons.md` absent). Code ledger: absent (and task governed) → no backlog pass.
Commands (final run, on the finished work):
- `mvn -f backend/pom.xml clean verify` → Tests run: 51, Failures: 0, Errors: 0 — BUILD SUCCESS (and again on a fresh clone of the commit, see below)
- `mvn -f backend/pom.xml test -Dtest=FrontieresZonesTest` → 4 tests, BUILD SUCCESS
- `mvn -f backend/pom.xml test -Dtest='app/maevidoo/recettes/**/*' -Dsurefire.failIfNoSpecifiedTests=false` → 46 tests (5 classes, all in recettes), BUILD SUCCESS
- `commands.lint`: not run — npm only (T02). Red-first proofs: `ValidateurRecetteTest` red with `>` changed to `>=` on the title limit (2 failures), restored; `RecetteConcurrenceTest` red with `@Version` removed (2 failures), restored.
- AC-1: `rm -rf backend/data; mvn -f backend/pom.xml spring-boot:run` → Flyway "Migrating schema PUBLIC to version 1 - recettes creation", "Started MaevidooApplication in 3.6 s"; `curl localhost:8080/api/recettes` → `200 []`; `backend/data/maevidoo.mv.db` created; `git status` does not show `backend/data/` nor `backend/target/`. Server stopped by port.
- AC-10: POST « Crêpes » (201, `Location: /api/recettes/1`), GET /1 saved, server killed (curl then fails), `spring-boot:run` again ("Schema PUBLIC is up to date"), GET /1 → `diff` identical to before the restart. PUT 200, DELETE 204, PATCH 405 problem+json checked with curl on the same run; 0 ERROR lines in the server log.
- AC-2: `RecetteApiTest.creerRend201LocationEtLaRecette` (201, Location relative, version 0, ISO dates, order kept, `0.5`/`250` written plainly, GET returns the same body) + `lesChampsInconnusSontIgnores`.
- AC-3: `listerTrieParTitreSansCasseNiAccents` (Abricot, Banane, eau, éclair, Ecrevisse), `listeVide`, `idInconnuOuNonNumeriqueRend404SurToutesLesMethodes` (999999, abc, 1.5, -1, 23 digits × GET/PUT/DELETE).
- AC-4: `modifierAvecLaVersionLueRemplaceTout`, `modifierAvecUneVersionDepasseeRend409EtNeModifieRien`, 404 in the parameterised test; `RecetteConcurrenceTest` (20 rounds of two simultaneous PUTs with version 0 → exactly one 200 and one 409, base = winner, version 1; and the DB-level race made deterministic: the column refuses a write on a row changed in between); `RecetteErreurInattendueTest.echecDuVerrouAlEcritureRend409`.
- AC-5: `supprimerRend204PuisLaRecetteADisparu` (gone from list and by id, second DELETE 404, child rows gone).
- AC-6: `ValidateurRecetteTest` (12: max accepted / max+1 refused for title 120, portions 1..100, lists 100, name 120, unit 20, step 2000, quantity 0.001..1 000 000 and 3 decimals, UTF-16 length, trimming incl. NBSP/U+3000, null elements); `RecetteSaisieInvalideTest` (16: several fields at once with one message each, maxima accepted over HTTP, title 121, `portions` 2.5 / "4" / 4.0 / true / overflow → `format`, quantity as text with its index, 5 unreadable bodies, PUT without `version` and with `0.5`, nothing written each time).
- AC-11: `MessagesTest` (every `"erreur.…"` key in `src/main/java` exists in messages.properties, guard that the scan finds keys); diff read: no user text in Java (only keys; log line "Erreur inattendue" is for the log, not the person).
- AC-7: `RecetteErreurInattendueTest` (500 `erreur_interne` generic, body free of "Exception", package names, "at ", the exception's message; same check on 400/404 bodies; 404/405/415 of the framework keep their status in the error format).
- AC-8: `FrontieresZonesTest` green; red proof (not committed): `app.maevidoo.catalogue.Sonde` using `recettes.Recette` + `commun.SondeCommun` using `recettes.Etape` → 2 failures ("paquets absents de la carte" for catalogue; "le commun importe une zone"); with `catalogue` added to ZONES → "imports entre zones: Field <…Sonde.r> has type <…recettes.Recette>" + commun failure. Probes removed, test green again.
- AC-9: area command above → 46 tests, only `app.maevidoo.recettes.*` classes (RecetteErreurInattendueTest 4, ValidateurRecetteTest 12, RecetteSaisieInvalideTest 16, RecetteConcurrenceTest 2, RecetteApiTest 12); no failsafe in the pom.
- Neighbour flows: none (no code before). UI probe: not run — no screen in this task.

### Mend
Code handoff:
- X1 (High) fixed: `ValidateurRecette.verifierIngredients` checks the range first and normalises only an in-range quantity; `1e1000000000`, `-1e1000000000` → 400 `hors_limites`; `1e-1000000000` → 400 `trop_de_decimales` (stripTrailingZeros on the unscaled value 1 is cheap). POST and PUT covered.
- X2 (Low) fixed: over `LISTE_MAX` entries → one `liste_trop_longue` error for the list and no per-entry check (ingredients and steps).
- X3/R3 (Medium, for: human) decided for you: API listens on localhost only (undo: remove server.address) — `backend/src/main/resources/application.properties`. The front's dev proxy (`localhost:8080`) is unaffected.
- A3 left as follow-up, as asked (HttpStatus in business exceptions not changed).
Self-check:
- Reproduction of the reviewer, now passing: `RecetteSaisieInvalideTest.quantiteAExposantEnormeRefuseeEn400` (4 values × POST and PUT, `@Timeout(10)`) → 400 in 0.02–0.10 s each; `listeTropLongueUneSeuleErreur` (5 000 empty ingredients + 5 000 empty steps) → 400 with 2 errors only. `ValidateurRecetteTest` extended (huge exponents, 101 empty ingredients → one error).
- Red on the code as it was (validator stashed): `ValidateurRecetteTest.quantiteAuxLimites` ERROR (ArithmeticException), `centElementsAcceptesCentUnRefuses` FAILURE; the HTTP test hung (CPU loop, no answer after > 2 min, JVM killed). Restored.
- `mvn test -Dtest='ValidateurRecetteTest,RecetteSaisieInvalideTest'` → 33 tests, 0 failures. `mvn -f backend/pom.xml clean verify` → Tests run: 56, Failures: 0, Errors: 0 — BUILD SUCCESS. `spring-boot:run`: `localhost:8080/api/recettes` → 200; via the machine's other address (192.0.2.2:8080) → no connection. Server stopped.

