import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { HeaderScreen } from '../header/header-screen';
import { FormRecipe } from '../form/form-recipe';
import { ScreenWithInput } from '../form/input-guard';
import { Text, saveMessage } from '../form/messages';
import { DraftRecipe, ErrorInput, DEFAULT_SERVINGS, RecipeInput, RecipesFacade, newDraft } from '../state/recipes';
import { errorsOfFields } from '../form/server-errors';

/** A new form: one empty ingredient row, one empty step row, 4 servings, the category "Plat". */
const EMPTY_DRAFT: DraftRecipe = newDraft(DEFAULT_SERVINGS);

/** "EMPTY_DRAFT recipe" (/recipes/new): creates the recipe, then opens its card. */
@Component({
  selector: 'app-new-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HeaderScreen, FormRecipe, TranslocoPipe],
  template: `
    <app-header-screen [title]="'form.titleNew' | transloco" />
    <app-form-recipe
      [initialValue]="start"
      [focusTitle]="true"
      [sendInProgress]="facade.statusSave() === 'loading'"
      [serverErrors]="serverErrors()"
      [message]="message()"
      (save)="save($event)"
      [tagSuggestions]="tagSuggestions()"
      (tagTyped)="facade.suggestTags($event)"
      (abandon)="cancel()"
    />
  `,
  styleUrl: '../screen.css',
})
export class NewContainer implements ScreenWithInput {
  protected readonly facade = inject(RecipesFacade);
  protected readonly tagSuggestions = computed(() => this.facade.tagSuggestions().map((t) => t.name));
  private readonly router = inject(Router);
  private readonly form = viewChild.required(FormRecipe);
  protected readonly start = EMPTY_DRAFT;
  protected readonly serverErrors = signal<readonly ErrorInput[]>([]);
  protected readonly message = signal<Text | null>(null);
  /** Set when the screen is left: an answer arriving later no longer navigates nor shows anything. */
  private left = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.left = true));
    // a new form: a save still running from an earlier form is abandoned and blocks nothing here
    this.facade.reset();
  }

  hasChanges(): boolean {
    return this.form().hasChanges();
  }

  confirmExit(): Promise<boolean> {
    return this.form().confirmExit();
  }

  protected async save(input: RecipeInput): Promise<void> {
    this.message.set(null);
    this.serverErrors.set([]);
    const recipe = await this.facade.save(input);
    if (this.left) return;
    if (recipe) {
      this.form().release();
      await this.router.navigate(['/recipes', recipe.id], { replaceUrl: true });
      return;
    }
    const error = this.facade.errorSave();
    if (!error) return;
    const fields = errorsOfFields(error);
    this.serverErrors.set(fields);
    this.message.set(saveMessage(error, fields.length > 0));
  }

  protected cancel(): void {
    void this.router.navigate(['/recipes']);
  }
}
