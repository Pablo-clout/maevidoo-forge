import { ChangeDetectionStrategy, Component, computed, input, output, viewChildren } from '@angular/core';
import { Status } from '@app/shared-state/core';
import { UiButton, UiLink, UiLoading, UiMessage } from '@app/ui-wrapper';
import { TranslocoPipe } from '@jsverse/transloco';
import { formatIngredient } from '../../core/format/ingredient';
import {
  Composition,
  Ingredient,
  IngredientComposition,
  MatchedBy,
  NUTRIENT_ROWS,
  NutrientUnit,
  NutritionRecipe,
  Weight,
  isCounted,
  isGramUnit,
  isUnknown,
} from '../state/composition';

/** How a value is written: kcal to the unit, grams always to 0.1 (the API's rounding: "1,0 g" beside "1,4 g"), the French way. */
const FORMATS: Record<NutrientUnit, Intl.NumberFormat> = {
  kcal: new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }),
  g: new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
};
const GRAMS = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

/**
 * The Transloco key of the weight shown for an ingredient, or null when the line already says it
 * ("250 g farine" counted 250 g).
 */
function weightKey(counted: IngredientComposition, line: Ingredient | undefined): string | null {
  if (!isCounted(counted)) {
    return counted.food && line && line.quantity === null ? 'nutrition.weight.noQuantity' : 'nutrition.weight.uncounted';
  }
  if (counted.weight === Weight.Estimated) return 'nutrition.weight.estimated';
  const sameAsLine =
    !!line && line.quantity !== null && isGramUnit(line.unit) && Math.round(line.quantity) === counted.grams;
  return sameAsLine ? null : 'nutrition.weight.exact';
}

/** One row of the label as shown. */
interface ValueRow {
  readonly key: string;
  readonly label: string;
  readonly unit: NutrientUnit;
  readonly value: string;
  readonly complete: boolean;
  /** No data at all for it: written "—" (unknown), without the asterisk of an incomplete value. */
  readonly unknown: boolean;
  readonly part: boolean;
}

/** One ingredient as shown: its line as written, the food counted, the weight counted. */
interface IngredientRow {
  readonly line: string;
  readonly food: string | null;
  readonly chosen: boolean;
  /** Transloco key of the weight text; null when the line already says it. */
  readonly weight: string | null;
  readonly grams: string;
}

/**
 * The nutrition screen of a recipe (presentational): its values per serving or for the whole recipe
 * (a toggle), in large text; an asterisk on an incomplete value and its note, "—" for a value with no
 * data at all; a sentence when weights
 * are estimated or ingredients not counted; the table's source; then each ingredient with the food
 * and the weight counted — pressing one asks to change its food (`openIngredient`, its index).
 */
@Component({
  selector: 'app-nutrition-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton, UiLink, UiLoading, UiMessage, TranslocoPipe],
  template: `
    <header class="top">
      <ui-link [to]="['/recipes', recipe().id]" variant="back">{{ 'nutrition.back' | transloco }}</ui-link>
    </header>
    <div class="content">
      <div class="heading">
        <h1 tabindex="-1">{{ 'nutrition.title' | transloco }}</h1>
        <p class="recipe">
          {{ recipe().title }} ·
          {{ servingsKey(recipe().servings) | transloco: { number: recipe().servings } }}
        </p>
      </div>
      @if (recipe().ingredients.length === 0) {
        <ui-message announcement="none"><p>{{ 'nutrition.noIngredient' | transloco }}</p></ui-message>
      } @else {
        @if (statusComposition() === 'error') {
          <div class="failure">
            <ui-message variant="error" announcement="alert">
              <p>{{ 'nutrition.computeError' | transloco }}</p>
            </ui-message>
            <div>
              <ui-button variant="main" (press)="retry.emit()">{{ 'common.retry' | transloco }}</ui-button>
            </div>
          </div>
        }
        @if (composition(); as composition) {
          <section class="values-block" aria-labelledby="nutrition-values" [attr.aria-busy]="statusComposition() === 'loading'">
            <div class="toggle" role="group" [attr.aria-label]="'nutrition.show' | transloco">
              <ui-button size="compact" [pressed]="!whole()" [fullWidth]="true" (press)="wholeChange.emit(false)">{{
                'nutrition.perServing' | transloco
              }}</ui-button>
              <ui-button size="compact" [pressed]="whole()" [fullWidth]="true" (press)="wholeChange.emit(true)">{{
                'nutrition.whole' | transloco
              }}</ui-button>
            </div>
            <h2 id="nutrition-values" class="caption">
              {{
                'nutrition.valuesFor'
                  | transloco: { servings: servingsKey(servingsShown()) | transloco: { number: servingsShown() } }
              }}
            </h2>
            <dl class="values">
              @for (row of rows(); track row.key) {
                <div class="value" [class.value--part]="row.part" [class.value--energy]="row.unit === 'kcal'">
                  <dt>{{ row.label | transloco }}</dt>
                  <dd>
                    @if (row.unknown) {
                      <span aria-hidden="true">{{ 'nutrition.unknownValue' | transloco }}</span>
                      <span class="visuellement-cache">{{ 'nutrition.unknownValueLabel' | transloco }}</span>
                    } @else {
                      {{ 'nutrition.units.' + row.unit | transloco: { value: row.value } }}
                    }
                    @if (!row.complete && !row.unknown) {
                      <span class="mark" aria-hidden="true">{{ 'nutrition.incompleteMark' | transloco }}</span>
                      <span class="visuellement-cache">({{ 'nutrition.incompleteValue' | transloco }})</span>
                    }
                  </dd>
                </div>
              }
            </dl>
            @if (incomplete()) {
              <p class="note">
                <span aria-hidden="true">{{ 'nutrition.incompleteMark' | transloco }}</span>
                {{ 'nutrition.incomplete' | transloco }}
              </p>
            }
            @if (composition.estimated || composition.uncounted > 0) {
              <ui-message announcement="none">
                @if (composition.estimated) {
                  <p>{{ 'nutrition.estimated' | transloco }}</p>
                }
                @if (composition.uncounted > 0) {
                  <p>{{ uncountedKey(composition.uncounted) | transloco: { number: composition.uncounted } }}</p>
                }
              </ui-message>
            }
            <p class="source">{{ 'nutrition.source' | transloco }}</p>
          </section>
          <section class="section" aria-labelledby="nutrition-ingredients">
            <h2 id="nutrition-ingredients">{{ 'nutrition.ingredients' | transloco }}</h2>
            <p class="hint">{{ 'nutrition.ingredientsHint' | transloco }}</p>
            <ul class="ingredients">
              @for (row of ingredients(); track $index) {
                <li>
                  <ui-button #ingredient variant="card" [fullWidth]="true" (press)="openIngredient.emit($index)">
                    <span class="ingredient__line">{{ row.line }}</span>
                    <span class="ingredient__count">
                      <span class="ingredient__food">
                        {{ row.food ?? ('nutrition.noFood' | transloco) }}
                        @if (row.chosen) {
                          <span class="ingredient__chosen">· {{ 'nutrition.chosen' | transloco }}</span>
                        }
                      </span>
                      @if (row.weight) {
                        <span class="ingredient__weight">{{ row.weight | transloco: { grams: row.grams } }}</span>
                      }
                    </span>
                  </ui-button>
                </li>
              }
            </ul>
          </section>
        } @else if (statusComposition() !== 'error') {
          <ui-loading [label]="'nutrition.computing' | transloco" />
        }
      }
    </div>
  `,
  styleUrl: './nutrition.css',
})
export class NutritionView {
  readonly recipe = input.required<NutritionRecipe>();
  /** The last composition computed, or null before the first one. */
  readonly composition = input<Composition | null>(null);
  readonly statusComposition = input<Status>('idle');
  /** true = the values of the whole recipe; false = of one serving. */
  readonly whole = input(false);
  readonly wholeChange = output<boolean>();
  /** "Retry" after a computation failed. */
  readonly retry = output<void>();
  /** An ingredient was pressed: its index in the recipe. */
  readonly openIngredient = output<number>();

  private readonly ingredientButtons = viewChildren<UiButton>('ingredient');

  protected readonly servingsShown = computed(() => (this.whole() ? this.recipe().servings : 1));
  private readonly nutrients = computed(() => {
    const composition = this.composition();
    return composition ? (this.whole() ? composition.total : composition.perServing) : null;
  });
  protected readonly rows = computed<ValueRow[]>(() => {
    const nutrients = this.nutrients();
    if (!nutrients) return [];
    return NUTRIENT_ROWS.map((row) => ({
      key: row.key,
      label: `nutrition.nutrients.${row.key}`,
      unit: row.unit,
      value: FORMATS[row.unit].format(nutrients[row.key].value),
      complete: nutrients[row.key].complete,
      unknown: isUnknown(nutrients[row.key]),
      part: row.part,
    }));
  });
  /** The note of the asterisk: only when a value carries one (an unknown value carries none). */
  protected readonly incomplete = computed(() => this.rows().some((row) => !row.complete && !row.unknown));
  protected readonly ingredients = computed<IngredientRow[]>(() => {
    const lines = this.recipe().ingredients;
    return (this.composition()?.ingredients ?? []).map((counted, i) => ({
      // the composition lists the ingredients in the order sent: the recipe's
      line: formatIngredient(lines[i] ?? { quantity: null, unit: null, name: counted.name }),
      food: counted.food?.name ?? null,
      chosen: counted.matchedBy === MatchedBy.Chosen,
      weight: weightKey(counted, lines[i]),
      grams: counted.grams === null ? '' : GRAMS.format(counted.grams),
    }));
  });

  /** Puts the focus on the ingredient at `index` (back from its food picker). */
  focusIngredient(index: number): void {
    this.ingredientButtons()[index]?.focus();
  }

  protected servingsKey(number: number): string {
    return number < 2 ? 'common.servings.one' : 'common.servings.other';
  }

  protected uncountedKey(number: number): string {
    return number < 2 ? 'nutrition.uncounted.one' : 'nutrition.uncounted.other';
  }
}
