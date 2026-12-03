import { ChangeDetectionStrategy, Component, computed, input, output, viewChild } from '@angular/core';
import { UiBarActions, UiButton, UiDialogConfirmation, UiLink, UiMessage } from '@app/ui-wrapper';
import { TranslocoPipe } from '@jsverse/transloco';
import { HeaderScreen } from '../header/header-screen';
import { formatIngredient } from '../../core/format/ingredient';
import { Recipe } from '../state/recipes';

/**
 * A recipe's card (presentational): category and servings, its tags (each opens the list filtered on
 * it), ingredients, numbered steps, "Delete", "Edit" and "Cook" (its main action: the kitchen mode).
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
    </div>
    <ui-bar-actions>
      @if (failureDelete()) {
        <ui-message bar-message variant="error" announcement="alert">
          <p>{{ 'detail.delete.failure' | transloco }}</p>
        </ui-message>
      }
      <ui-button #delete [fullWidth]="true" variant="danger" (press)="requestDelete.emit()">{{
        'detail.deleteButton' | transloco
      }}</ui-button>
      <ui-link [to]="['/recipes', recipe().id, 'edit']" variant="secondary" [fullWidth]="true">{{
        'detail.edit' | transloco
      }}</ui-link>
      <!-- the kitchen area's address, written as text: no import crosses the border -->
      <ui-link [to]="['/cook', recipe().id]" variant="main" [fullWidth]="true">{{ 'detail.cook' | transloco }}</ui-link>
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
  private readonly buttonDelete = viewChild.required<UiButton>('delete');

  /** Puts the focus back on "Delete". */
  focusDelete(): void {
    this.buttonDelete().focus();
  }
}
