import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { HeaderScreen } from '../header/header-screen';
import { FormRecipe } from '../form/form-recipe';
import { ScreenWithInput } from '../form/input-guard';
import { Text, saveMessage } from '../form/messages';
import { DraftRecipe, ErrorInput, DEFAULT_SERVINGS, Recipe, RecipeInput, RecipesFacade, newDraft, saveOutcomeUnknown } from '../state/recipes';
import { errorsOfFields } from '../form/server-errors';
import { ImportPhotoView } from './import-photo-view';

/** A new form: one empty ingredient row, one empty step row, 4 servings, the category "Plat". */
const EMPTY_DRAFT: DraftRecipe = newDraft(DEFAULT_SERVINGS);

/**
 * "New recipe" (/recipes/new): creates the recipe, then opens its card. « Import from a photo » fills
 * the form with the recipe read on a photo by Ollama — when that fails, the screen offers to read it
 * with Claude instead (nothing is stored until « Enregistrer »); a picture chosen on the list (held
 * by the facade) is read as soon as the screen opens.
 */
@Component({
  selector: 'app-new-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HeaderScreen, FormRecipe, ImportPhotoView, TranslocoPipe],
  template: `
    <app-header-screen [title]="'form.titleNew' | transloco" />
    <app-import-photo-view
      [reading]="reading()"
      [disabled]="facade.statusSave() === 'loading'"
      [confirmFirst]="typed()"
      [failure]="facade.failureReading()"
      [read]="read()"
      [offerClaude]="facade.offerClaude()"
      (picked)="readPhoto($event)"
      (stopReading)="cancelReading()"
      (readWithClaude)="readWithClaude()"
      (declineClaude)="declineClaude()"
    />
    <app-form-recipe
      [initialValue]="start"
      [focusTitle]="true"
      [locked]="reading()"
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
  /** The form, read without throwing before it is created (the import action sits above it). */
  private readonly formShown = viewChild(FormRecipe);
  /** The person typed something: importing asks to replace it first. */
  protected readonly typed = computed(() => this.formShown()?.edited() ?? false);
  private readonly importView = viewChild.required(ImportPhotoView);
  protected readonly reading = computed(() => this.facade.statusReading() === 'loading');
  /** The last reading filled the form: the screen asks to check it. */
  protected readonly read = signal(false);
  protected readonly start = EMPTY_DRAFT;
  protected readonly serverErrors = signal<readonly ErrorInput[]>([]);
  protected readonly message = signal<Text | null>(null);
  /** Set when the screen is left: an answer arriving later no longer navigates nor shows anything. */
  private left = false;
  /**
   * The save running, or null. Leaving waits for it, so that a recipe it creates is opened rather than
   * left behind without a word.
   */
  private saving: Promise<Recipe | null> | null = null;
  /**
   * The person went back (or forward) in the history while a save ran: the browser already shows the
   * entry they went to, so the recipe saved is opened as a new entry after it, not in its place.
   */
  private leftByHistory = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.left = true;
      // a reading nobody will see: stop waiting for it
      if (this.reading()) this.facade.cancelReading();
    });
    // a picture chosen on the list, taken before reset (which keeps it anyway)
    const held = this.facade.takePhotoToRead();
    // a new form: a save still running from an earlier form is abandoned and blocks nothing here
    this.facade.reset();
    if (held) void this.readPhoto(held);
  }

  hasChanges(): boolean {
    return this.saving !== null || this.form().hasChanges();
  }

  /**
   * While a save runs, leaving (back, a link) first waits for it: once saved, the recipe opens instead
   * (`save` goes there, this navigation is dropped); once failed, "Leave without saving?" as usual — or,
   * when its outcome is unknown (no answer, a server error), the question says the recipe may already be
   * saved.
   */
  async confirmExit(): Promise<boolean> {
    if (this.saving) {
      this.leftByHistory = this.router.currentNavigation()?.trigger === 'popstate';
      if (await this.saving) return false;
      this.leftByHistory = false;
    }
    if (!this.form().hasChanges()) return true;
    const error = this.facade.errorSave();
    return this.form().confirmExit(error !== null && saveOutcomeUnknown(error));
  }

  protected async save(input: RecipeInput): Promise<void> {
    this.message.set(null);
    this.serverErrors.set([]);
    const saving = this.facade.save(input);
    this.saving = saving;
    const recipe = await saving;
    this.saving = null;
    if (this.left) return;
    if (recipe) {
      this.form().release();
      await this.router.navigate(['/recipes', recipe.id], { replaceUrl: !this.leftByHistory });
      return;
    }
    const error = this.facade.errorSave();
    if (!error) return;
    const fields = errorsOfFields(error);
    this.serverErrors.set(fields);
    this.message.set(saveMessage(error, fields.length > 0));
  }

  /** Reads the picture (Ollama); once read, the form is filled (focus on the title) and asks to be checked. */
  protected async readPhoto(file: Blob): Promise<void> {
    await this.fill(this.facade.readPhoto(file));
  }

  /** « Lire avec Claude »: the same picture, read by Claude, with the same outcome as a first reading. */
  protected async readWithClaude(): Promise<void> {
    const reading = this.facade.readWithClaude();
    // the question goes with its buttons: the focus waits on the action, busy while reading
    this.importView().focusAction();
    await this.fill(reading);
  }

  /** « Non »: the question goes, the failure stays said, the form as it was; focus on the action. */
  protected declineClaude(): void {
    this.facade.declineClaude();
    this.importView().focusAction();
  }

  private async fill(reading: Promise<DraftRecipe | null>): Promise<void> {
    this.read.set(false);
    const draft = await reading;
    if (this.left) return;
    if (draft) {
      this.serverErrors.set([]);
      this.message.set(null);
      this.form().prefill(draft);
      this.read.set(true);
    } else if (this.facade.failureReading()) {
      // the failure is announced; the focus stays on (or goes back to) the action, to try another photo
      this.importView().focusAction();
    }
  }

  /** « Annuler » while reading: the form stays as it was, the focus goes back to the action. */
  protected cancelReading(): void {
    this.facade.cancelReading();
    this.importView().focusAction();
  }

  protected cancel(): void {
    void this.router.navigate(['/recipes']);
  }
}
