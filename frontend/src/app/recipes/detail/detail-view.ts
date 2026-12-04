import { ChangeDetectionStrategy, Component, computed, input, output, viewChild } from '@angular/core';
import { UiBarActions, UiButton, UiDialogConfirmation, UiLink, UiMessage } from '@app/ui-wrapper';
import { TranslocoPipe } from '@jsverse/transloco';
import { HeaderScreen } from '../header/header-screen';
import { formatIngredient } from '../../core/format/ingredient';
import { Recipe, photoAddress } from '../state/recipes';

/**
 * A recipe's card (presentational): category and servings, its cover photo large (when it has one),
 * its tags (each opens the list filtered on it), ingredients, numbered steps, then what is projected
 * (the « Photos » section), "Nutritional values" (a secondary link), "Delete" at the end of the card; in the bottom bar "Edit" and
 * "Cook" (its one main action, the widest: the kitchen mode).
 */
@Component({
  selector: 'app-detail-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HeaderScreen, UiBarActions, UiButton, UiDialogConfirmation, UiLink, UiMessage, TranslocoPipe],
  template: `
    <app-header-screen [title]="recipe().title">
      <p class="servings">
        {{ 'categories.' + recipe().category | transloco }} ·
        {{ (recipe().servings < 2 ? 'common.servings.one' : 'common.servings.other') | transloco: { number: recipe().servings } }}
      </p>
    </app-header-screen>
    <div class="content">
      @if (cover(); as cover) {
        <!-- the cover, whole (never cropped nor stretched); without a photo nothing takes its place -->
        <img class="cover" [src]="cover" [alt]="'detail.photos.alt' | transloco: { title: recipe().title }" />
      }
      @if (recipe().tags.length > 0) {
        <ul class="tags" [attr.aria-label]="'detail.tags' | transloco">
          @for (tag of recipe().tags; track tag) {
            <li>
              <ui-link to="/recipes" variant="chip" [query]="{ tag }">{{ tag }}</ui-link>
            </li>
          }
        </ul>
      }
      <section class="section" aria-labelledby="detail-ingredients">
        <h2 id="detail-ingredients">{{ 'detail.ingredients' | transloco }}</h2>
        <ul class="ingredients">
          @for (line of ingredients(); track $index) {
            <li>{{ line }}</li>
          }
        </ul>
      </section>
      <section class="section" aria-labelledby="detail-steps">
        <h2 id="detail-steps">{{ 'detail.steps' | transloco }}</h2>
        <ol class="steps">
          @for (step of recipe().steps; track $index) {
            <li class="step">{{ step.text }}</li>
          }
        </ol>
      </section>
      <ng-content />
      <!-- a secondary way on from the card; the nutrition area's address, written as text: no import crosses the border -->
      <div>
        <ui-link [to]="['/nutrition', recipe().id]" variant="secondary">{{ 'detail.nutrition' | transloco }}</ui-link>
      </div>
      <!-- deleting is occasional and destructive: at the end of the card, away from the thumb's main action -->
      <section class="section delete">
        @if (failureDelete()) {
          <ui-message variant="error" announcement="alert">
            <p>{{ 'detail.delete.failure' | transloco }}</p>
          </ui-message>
        }
        <div>
          <ui-button #delete variant="danger" (press)="requestDelete.emit()">{{ 'detail.deleteButton' | transloco }}</ui-button>
        </div>
      </section>
    </div>
    <ui-bar-actions>
      <ui-link [to]="['/recipes', recipe().id, 'edit']" variant="secondary" [fullWidth]="true">{{
        'detail.edit' | transloco
      }}</ui-link>
      <!-- the card's one main action; the kitchen area's address, written as text: no import crosses the border -->
      <ui-link class="main-action" [to]="['/cook', recipe().id]" variant="main" [fullWidth]="true">{{
        'detail.cook' | transloco
      }}</ui-link>
    </ui-bar-actions>
    <ui-dialog-confirmation
      [open]="confirmation()"
      [title]="'detail.delete.title' | transloco: { title: recipe().title }"
      [text]="'detail.delete.text' | transloco"
      [labelCancel]="'detail.delete.cancel' | transloco"
      [labelConfirm]="'detail.delete.confirm' | transloco"
      variant="danger"
      [busy]="deleteInProgress()"
      (dismiss)="cancelDelete.emit()"
      (confirm)="confirmDelete.emit()"
    />
  `,
  styleUrl: '../screen.css',
})
export class DetailView {
  readonly recipe = input.required<Recipe>();
  readonly confirmation = input(false);
  readonly deleteInProgress = input(false);
  readonly failureDelete = input(false);
  readonly requestDelete = output<void>();
  readonly cancelDelete = output<void>();
  readonly confirmDelete = output<void>();

  protected readonly ingredients = computed(() => this.recipe().ingredients.map(formatIngredient));
  /** The address of the cover (the first photo) in full size, or null. */
  protected readonly cover = computed(() => {
    const first = this.recipe().photos[0];
    return first ? photoAddress(this.recipe().id, first.id, 'full') : null;
  });
  private readonly buttonDelete = viewChild.required<UiButton>('delete');

  /** Puts the focus back on "Delete". */
  focusDelete(): void {
    this.buttonDelete().focus();
  }
}
