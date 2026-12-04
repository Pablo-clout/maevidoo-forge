import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import { Status } from '@app/shared-state/core';
import { UiButton, UiDialog, UiFieldText, UiLoading, UiMessage } from '@app/ui-wrapper';
import { TranslocoPipe } from '@jsverse/transloco';
import { Food, IngredientComposition, MatchedBy } from '../state/composition';

/**
 * The choice of the food counted for an ingredient (presentational), in a panel: what is counted now,
 * a search field (the typed text goes up through `queryChange`), the foods found as large buttons (the
 * one counted is pressed), "Back to the automatic choice" when the cook had chosen one, and a failed
 * save with "Retry" (the panel stays open: nothing is lost). Opens with the focus in the search field.
 */
@Component({
  selector: 'app-food-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton, UiDialog, UiFieldText, UiLoading, UiMessage, TranslocoPipe],
  // Escape closes the panel at once, even from the search field (which would otherwise first clear itself)
  host: { '(keydown.escape)': 'escape($event)' },
  template: `
    <ui-dialog
      [open]="open()"
      [title]="'nutrition.picker.title' | transloco: { name: ingredient()?.name ?? '' }"
      [labelClose]="'nutrition.picker.close' | transloco"
      (dismiss)="dismiss.emit()"
    >
      <!-- only while open: one picker's content is never in the page twice -->
      @if (ingredient(); as ingredient) {
        <div class="picker">
          <div class="picker__current">
            <p>
              {{
                ingredient.food
                  ? ('nutrition.picker.current' | transloco: { food: ingredient.food.name })
                  : ('nutrition.picker.none' | transloco)
              }}
            </p>
            @if (ingredient.matchedBy === chosen) {
              <div>
                <ui-button size="compact" [busy]="saving() && savingCode() === null" [disabled]="saving() && savingCode() !== null" (press)="automatic.emit()">{{
                  'nutrition.picker.automatic' | transloco
                }}</ui-button>
              </div>
            }
            <!-- says that the choice is being saved (the tapped food is busy meanwhile) -->
            <p class="picker__saving" role="status">{{ saving() ? ('nutrition.picker.saving' | transloco) : '' }}</p>
          </div>
          @if (failed()) {
            <div class="failure">
              <ui-message variant="error" announcement="alert">
                <p>{{ 'nutrition.picker.saveError' | transloco }}</p>
              </ui-message>
              <div>
                <ui-button [busy]="saving()" (press)="retrySave.emit()">{{ 'common.retry' | transloco }}</ui-button>
              </div>
            </div>
          }
          <ui-field-text
            #field
            [label]="'nutrition.picker.search' | transloco"
            [search]="true"
            [value]="query()"
            (valueChange)="queryChange.emit($event)"
          />
          @switch (statusFoods()) {
            @case ('loading') {
              @if (foods().length === 0) {
                <ui-loading [label]="'nutrition.picker.loading' | transloco" />
              }
            }
            @case ('error') {
              <div class="failure">
                <ui-message variant="error" announcement="alert">
                  <p>{{ 'nutrition.picker.searchError' | transloco }}</p>
                </ui-message>
                <div>
                  <ui-button (press)="retrySearch.emit()">{{ 'common.retry' | transloco }}</ui-button>
                </div>
              </div>
            }
            @case ('success') {
              @if (foods().length === 0) {
                <p class="picker__empty" role="status">{{ 'nutrition.picker.empty' | transloco }}</p>
              }
            }
            @default {
              <p class="picker__empty">{{ 'nutrition.picker.blank' | transloco }}</p>
            }
          }
          @if (listed().length > 0) {
            <ul class="foods" [attr.aria-label]="'nutrition.picker.results' | transloco" [attr.aria-busy]="searching()">
              @for (item of listed(); track item.food.code) {
                <li>
                  <!-- a result of the search running is not pressable: it may belong to the previous text -->
                  <ui-button
                    variant="card"
                    [fullWidth]="true"
                    [pressed]="item.current"
                    [busy]="saving() && savingCode() === item.food.code"
                    [disabled]="(saving() && savingCode() !== item.food.code) || (searching() && !item.current)"
                    (press)="choose.emit(item.food)"
                    ><span class="food__name">{{ item.food.name }}</span></ui-button
                  >
                </li>
              }
            </ul>
          }
        </div>
      }
    </ui-dialog>
  `,
  styleUrl: './nutrition.css',
})
export class FoodPicker {
  /** The ingredient whose food is being chosen; null = the panel is closed. */
  readonly ingredient = input<IngredientComposition | null>(null);
  readonly query = input('');
  readonly foods = input<readonly Food[]>([]);
  readonly statusFoods = input<Status>('idle');
  /** A choice is being sent: the buttons ignore presses meanwhile. */
  readonly saving = input(false);
  /** The code of the food being saved (busy); null when going back to the automatic choice. */
  readonly savingCode = input<string | null>(null);
  /** The last choice sent failed. */
  readonly failed = input(false);
  readonly queryChange = output<string>();
  readonly choose = output<Food>();
  readonly automatic = output<void>();
  readonly retrySave = output<void>();
  readonly retrySearch = output<void>();
  readonly dismiss = output<void>();

  protected readonly chosen = MatchedBy.Chosen;
  protected readonly open = computed(() => this.ingredient() !== null);
  protected readonly searching = computed(() => this.statusFoods() === 'loading');
  /**
   * The foods listed: the one counted now first (pressed), whatever the search shows, then the foods
   * found (none after a failed search).
   */
  protected readonly listed = computed(() => {
    const current = this.ingredient()?.food ?? null;
    const found = this.statusFoods() === 'error' ? [] : this.foods();
    const others = found.filter((f) => f.code !== current?.code).map((food) => ({ food, current: false }));
    return current ? [{ food: current, current: true }, ...others] : others;
  });
  private readonly field = viewChild<UiFieldText>('field');
  private readonly injector = inject(Injector);

  protected escape(event: Event): void {
    event.preventDefault();
    this.dismiss.emit();
  }

  constructor() {
    // effect: on opening, the focus goes to the search field (the panel first puts it on "Close").
    effect(() => {
      const open = this.open();
      untracked(() => {
        if (open) afterNextRender(() => this.field()?.focus(), { injector: this.injector });
      });
    });
  }
}
