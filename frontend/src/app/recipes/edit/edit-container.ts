import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { HttpStatus } from '@app/shared-state/core';
import { FocusArrival } from '../../core/navigation/focus-arrival';
import { TitleDocument } from '../../core/navigation/document-title';
import { HeaderScreen } from '../header/header-screen';
import { LoadingStates } from '../detail/loading-states';
import { stateOpening, routeId } from '../detail/detail-container';
import { errorsOfFields } from '../form/server-errors';
import { FormRecipe } from '../form/form-recipe';
import { ScreenWithInput } from '../form/input-guard';
import { Text, saveMessage } from '../form/messages';
import { DraftRecipe, ErrorInput, RecipeInput, RecipesFacade, toDraft } from '../state/recipes';

/** What the form was filled from: the draft and the version read (sent back with the change). */
interface EditStart {
  readonly draft: DraftRecipe;
  readonly version: number;
}

/**
 * "Edit" (/recipes/:id/edit): the form filled with the recipe, saved with the version
 * read. Once the form is shown it stays, whatever happens: a 409 offers to reload (after
 * confirmation), a 404 says the recipe was deleted in the meantime — what is typed is never emptied.
 */
@Component({
  selector: 'app-edit-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HeaderScreen, LoadingStates, FormRecipe, TranslocoPipe],
  template: `
    @if (start(); as start) {
      <app-header-screen [title]="'form.titleEdit' | transloco" />
      <app-form-recipe
        [initialValue]="start.draft"
        [sendInProgress]="facade.statusSave() === 'loading'"
        [serverErrors]="serverErrors()"
        [message]="message()"
        [reloadPossible]="reloadPossible()"
        (save)="save($event, start.version)"
        (abandon)="cancel()"
        [tagSuggestions]="tagSuggestions()"
        (tagTyped)="facade.suggestTags($event)"
        (reload)="reload()"
      />
    } @else if (state(); as state) {
      <app-states-loading [state]="state" (retry)="retry()" />
    }
  `,
  styleUrl: '../screen.css',
})
export class EditContainer implements ScreenWithInput {
  protected readonly facade = inject(RecipesFacade);
  protected readonly tagSuggestions = computed(() => this.facade.tagSuggestions().map((t) => t.name));
  private readonly router = inject(Router);
  private readonly focus = inject(FocusArrival);
  private readonly injector = inject(Injector);
  private readonly id = routeId(inject(ActivatedRoute));
  private readonly form = viewChild(FormRecipe);
  protected readonly start = signal<EditStart | null>(null);
  protected readonly state = computed(() => stateOpening(this.facade));
  protected readonly serverErrors = signal<readonly ErrorInput[]>([]);
  protected readonly message = signal<Text | null>(null);
  protected readonly reloadPossible = signal(false);
  private reloadRequest = false;
  /** Set when the screen is left: an answer arriving later no longer navigates nor shows anything. */
  private left = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.left = true));
    const title = inject(TitleDocument);
    // effect: the form is filled from the recipe the first time it arrives, and again only when
    // the person asked to reload it; any other change of the domain's recipe leaves the form alone.
    effect(() => {
      const recipe = this.facade.recipe();
      const load = this.facade.statusRecipe() === 'success';
      untracked(() => {
        if (!recipe || !load || (this.start() && !this.reloadRequest)) return;
        if (this.reloadRequest) {
          // the "Reload the recipe" button that had the focus goes away with its message
          afterNextRender(() => this.focus.focusTitle(), { injector: this.injector });
        }
        this.reloadRequest = false;
        this.start.set({ draft: toDraft(recipe), version: recipe.version });
        this.message.set(null);
        this.reloadPossible.set(false);
        title.translate('titles.edit', { title: recipe.title });
      });
    });
    // effect: a reload that fails leaves the form as it is, with a message.
    effect(() => {
      const failure = this.facade.statusRecipe() === 'error';
      untracked(() => {
        if (!failure || !this.start() || !this.reloadRequest) return;
        this.reloadRequest = false;
        this.message.set({ key: 'detail.error' });
      });
    });
    this.facade.select(this.id);
  }

  hasChanges(): boolean {
    return this.form()?.hasChanges() ?? false;
  }

  confirmExit(): Promise<boolean> {
    return this.form()?.confirmExit() ?? Promise.resolve(true);
  }

  protected async save(input: RecipeInput, version: number): Promise<void> {
    this.message.set(null);
    this.serverErrors.set([]);
    this.reloadPossible.set(false);
    const recipe = await this.facade.save(input, { id: this.id, version });
    if (this.left) return;
    if (recipe) {
      this.form()?.release();
      await this.router.navigate(['/recipes', recipe.id], { replaceUrl: true });
      return;
    }
    const error = this.facade.errorSave();
    if (!error) return;
    const fields = errorsOfFields(error);
    this.serverErrors.set(fields);
    this.message.set(saveMessage(error, fields.length > 0));
    this.reloadPossible.set(error.status === HttpStatus.Conflict);
  }

  protected reload(): void {
    this.reloadRequest = true;
    this.facade.select(this.id);
  }

  protected retry(): void {
    this.facade.select(this.id);
    afterNextRender(() => this.focus.focusTitle(), { injector: this.injector });
  }

  protected cancel(): void {
    void this.router.navigate(Number.isNaN(this.id) ? ['/recipes'] : ['/recipes', this.id]);
  }
}
