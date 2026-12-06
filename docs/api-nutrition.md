# Nutrition API: HTTP contract

> Contract between the Spring API (`backend/`) and the Angular app (`frontend/`) for the nutrition zone. Written with the plan of nutrition/T01–T02 (2026-12-03); it changes with the code, in a task that touches both sides.

**What it does.** It computes the nutritional composition of a dish from its ingredient list, with the French food composition table **Ciqual 2025** (Anses, licence Etalab 2.0), and remembers which food the cook chose for an ingredient name. The nutrition zone never reads the recipes: the front end sends the ingredients it shows.

Base path: `/api/nutrition`, JSON in UTF-8, field names in English camelCase. Same conventions as `docs/api-recipes.md` (numbers, unknown fields ignored, errors as `ErrorBody`, `type` `about:blank`, French `message`/`title`/`detail` from `messages.properties`, never shown by the front end). The front end relies on `status` and `code` only.

```ts
// Request bodies
type IngredientLine = { quantity: number | null; unit: string | null; name: string };   // as in a Recipe
type CompositionInput = { servings: number; ingredients: IngredientLine[] };
type ChoiceInput = { ingredient: string; foodCode: string };

// Responses
type Food = { code: string; name: string };            // a Ciqual food: alim_code, alim_nom_fr
type Amount = {
  value: number;
  complete: boolean;       // false when a counted food has no value for it (counted as 0)
  known: boolean;          // false when no counted food has a value for it (none of them, or no counted ingredient): value unknown, not 0
};
type Nutrients = {
  energyKcal: Amount;      // kcal, rounded to the unit
  protein: Amount; carbohydrates: Amount; sugars: Amount;
  fat: Amount; saturatedFat: Amount; fibre: Amount; salt: Amount;   // grams, rounded to 0.1
};
type Weight = 'exact' | 'estimated' | 'unknown';
type MatchedBy = 'automatic' | 'chosen' | 'none';
type IngredientComposition = {
  name: string;            // as sent
  food: Food | null;       // the food counted for it; null when none matched
  matchedBy: MatchedBy;    // 'chosen' = the cook's choice for this name; 'none' = no food
  grams: number | null;    // weight counted for the whole recipe, rounded to the gram; null when not counted
  weight: Weight;          // exact (g, kg, mg) · estimated (volume, spoon, pinch, piece…) · unknown (not counted)
};
type Composition = {
  servings: number;
  total: Nutrients;        // the whole recipe, counted ingredients only
  perServing: Nutrients;   // total ÷ servings, rounded after the division
  ingredients: IngredientComposition[];   // in the order sent
  estimated: boolean;      // at least one counted ingredient has weight 'estimated'
  uncounted: number;       // how many ingredients are not counted (food null or weight unknown)
};
type ChoiceResult = { ingredient: string; food: Food };   // ingredient = the name as cleaned
```

| Method | Path | Body | Success | Failures |
|--------|------|------|---------|----------|
| POST | `/api/nutrition/composition` | `CompositionInput` | 200 `Composition` | 400, 403 `forbidden_origin` `ErrorBody` |
| GET | `/api/nutrition/foods?q=&page=&size=` | none | 200 `Page<Food>` (`Page` as in `api-recipes.md`) | 400 `ErrorBody` |
| PUT | `/api/nutrition/choices` | `ChoiceInput` | 200 `ChoiceResult` | 400, 403 `forbidden_origin` `ErrorBody` |
| DELETE | `/api/nutrition/choices?ingredient=` | none | 204 (also when there was no choice) | 400, 403 `forbidden_origin` `ErrorBody` |

**Origin of a write.** Every `POST`, `PUT` and `DELETE` above is refused with 403 `forbidden_origin`, nothing changed, when its `Origin` header is not the origin it was sent to: a page of another site cannot write (`docs/api-recipes.md` § Origin of a write, recipes/T05). Reads (`GET`) and requests without `Origin` are not checked.

**Limits** (the same as a recipe's): `servings` integer 1..100; 1..100 ingredients; `name` 1..120; `quantity` > 0, ≤ 1 000 000, at most 3 decimals, or null; `unit` 0..20 (empty → null); `q` 1..100 (required: a blank `q` → `required`); `ingredient` 1..120; `foodCode` a code of the table, else `format`. Paging as in `api-recipes.md` (`size` 1..100, default 20). `errors[].field`: `servings`, `ingredients`, `ingredients[i].name|quantity|unit`, `q`, `page`, `size`, `ingredient`, `foodCode`. Codes: those of `FieldCode`.

**Ingredient name key.** A choice is stored per ingredient name under its folded key: the name cleaned (trimmed, inner spaces reduced to one), folded by `TextFold` (lower case, no accents, `œ`→`oe`, `æ`→`ae`), with leading articles (`de`, `d'`, `du`, `des`, `le`, `la`, `l'`, `les`) dropped, the words in brackets kept as words, and a plural `s`/`x` taken off each word — so `Œufs`, `oeuf ` and `d'oeufs` share one choice, `farine (T110)`, `Farines (t110)` and `la farine (T110)` share another, and `farine`, `Farines`, `de la farine` a third. (It is the key of the matcher's first try once folded; the matcher looks a default food up by the name with its accents before that key, § Matching.) A variant in brackets and the plain name never share a choice, either way: there is no fallback from one to the other. **Notes are not variants:** a bracket is split into parts on its commas (not on one between two digits: `1,5 l` is one part); a part is a note, left out of the key, only when it **starts** with a word of `note-words.csv` (`facultatif`, `optionnel`, `environ`, `pour`, `selon`, `au goût`…; several words in a row) or **is** a quantity followed by a unit of `units.csv` (`200 g`, `200g`, `1 c. à soupe`); every other part stays in the key. So `beurre (pour le moule)`, `sel (facultatif)`, `farine (environ 200 g)`, `beurre (50 g)` share the choice of `beurre`, `sel`, `farine`, `beurre`; `sucre (glace, pour décorer)` keeps `glace` (key `sucre glace`); `farine (T45)`, `farine (T45 de préférence)`, `chocolat (noir pour pâtisserie)`, `chocolat (70 %)` and `beurre (50 g ramolli)` stay variants whole. **A name with no word outside its brackets** (`(facultatif)`, `(T45)`, `()`) is an empty name: its key is empty, the composition counts it with no food (`matchedBy: 'none'`). A name whose key is empty → `required`; a key longer than 240 → `too_long`. It applies to every recipe. A key stored before this rule (brackets dropped) is now the key of the name without brackets: a choice made earlier for `farine (T110)` holds for `farine`; one stored under a key that held a note word (`beurre pour le moule`) is no longer reached. *(amended at the end review, 2026-12-03; words in brackets kept, nutrition/T03, 2026-12-06; notes and names in brackets only, nutrition/T04, 2026-12-06; a note is a part of a bracket, nutrition/T04 mend)*

**Food search** (`/foods`): `q` goes through the words rule of the key, except that text in brackets is dropped (articles and brackets dropped, plural `s`/`x` tolerated); a food is listed when each of those words is found in its folded name, plural tolerated (`oeufs` finds « Oeuf cru »). Order: the names starting with the first word first, then the shorter names, then by code. When the words find no food and `q` has a default food (`default-foods.csv`, looked up as in § Matching: `crème fraîche`, `sucre semoule`), that food is the one item listed. A `q` with no word left (`(facultatif)`, `()`) → `required`, as for a choice. *(amended at the end review, 2026-12-03; default food, nutrition/T04, 2026-12-06)*

**Rounding.** Sums and the division by `servings` use unrounded values (unrounded grams included); rounding happens at output only.

**Owner of a choice.** No accounts yet (the API listens on this machine only, `application.properties`): a choice is global, for the one cook. The sign-in task will add the user to its key.

**Weights.** A quantity in `g`, `kg`, `mg` is exact. Volumes (`ml`, `cl`, `dl`, `l`) count 1 g per ml, spoons, pinches and other known units a fixed weight, a quantity without unit a typical weight per piece of the food counted (keyed by its Ciqual code; a chosen food with none falls back to the piece weight of the automatic match) when one is known: all `estimated`. Anything else (`quantity` null, unknown unit, a piece with no known weight) is `unknown` and not counted. The weights per unit and per piece are data files of the zone (`backend/src/main/resources/nutrition/`), not code.

**Matching.** A line with a unit first takes the food of `unit-foods.csv` for its name and unit (`1 cube` of `bouillon`: the dehydrated stock, « Bouillon de volaille, déshydraté », a cube weighing 10 g as in `units.csv` — not 10 g of stock ready to drink). Then the full name is tried (default foods — by the name with its accents, then by its folded key —, then prefix), then the name without its brackets. A note in brackets is never part of the name (§ Ingredient name key). The cook's choice for the name wins over all of these.

**Values.** Ciqual's `traces` and `< x` count as 0; `-` (no value) counts as 0 and makes that nutrient `complete: false`. `known` is false when no counted food has a value for the nutrient — every counted food has `-`, or no ingredient is counted at all (then `complete` stays true and `value` is 0): the front end writes such an amount « — », unknown. A `known` amount is written as a number even when it is 0 (a real 0, or a sum that rounds to 0.0), with « * » when `complete` is false *(nutrition/T04, mend)*. Energy is Ciqual's « Energie, Règlement UE N° 1169/2011 (kcal/100 g) ».

**Source to show.** The front end shows « Anses. 2025. Table de composition nutritionnelle des aliments Ciqual » under the values (the licence asks for the source).
