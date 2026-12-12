import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  WritableSignal,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import {
  SelectOption,
  UiBarActions,
  UiButton,
  UiFieldChips,
  UiFieldSelect,
  UiFieldText,
  UiDialogConfirmation,
  UiMessage,
} from '@app/ui-wrapper';
import { TranslocoPipe, TranslocoService, translateObjectSignal } from '@jsverse/transloco';
import {
  DEFAULT_CATEGORY,
  DraftRecipe,
  cleanTag,
  RECIPE_CATEGORIES,
  RecipeCategory,
  isRecipeCategory,
  Match,
  ErrorInput,
  RecipeInput,
  validateInput,
  toDisplayedLines,
  TAG_ENTRY,
} from '../state/recipes';
import { Text, messageOfField } from './messages';

interface EditedIngredientLine {
  readonly key: number;
  readonly quantity: WritableSignal<string>;
  readonly unit: WritableSignal<string>;
  readonly name: WritableSignal<string>;
}

interface EditedStepLine {
  readonly key: number;
  readonly text: WritableSignal<string>;
}

/** An error shown under a field, and what the field held when it was found: changing it hides the error. */
interface ShownError {
  readonly error: ErrorInput;
  readonly value: string;
}

/** The value of a field whose row was removed: never equal to what the row held. */
const ROW_GONE = '\u0000gone';

let next = 0;
const ingredient = (quantity = '', unit = '', name = ''): EditedIngredientLine => ({
  key: ++next,
  quantity: signal(quantity),
  unit: signal(unit),
  name: signal(name),
});
const step = (text = ''): EditedStepLine => ({ key: ++next, text: signal(text) });

/**
 * The recipe form, shared by "New recipe" and "Edit": title, servings, ingredient and
 * step rows (add, remove), its action bar (Cancel, Save) and its two confirmations
 * (leave without saving, reload the recipe). It checks the draft with the domain's rules and emits
 * what to send; it keeps, for the last send, which displayed row each sent index came from, so a
 * server 400 shows under the row the person sees.
 */
@Component({
  selector: 'app-form-recipe',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiBarActions, UiButton, UiFieldChips, UiFieldSelect, UiFieldText, UiDialogConfirmation, UiMessage, TranslocoPipe],
  templateUrl: './form-recipe.html',
  styleUrl: './form-recipe.css',
  host: { '(window:beforeunload)': 'beforeUnload($event)' },
})
export class FormRecipe {
  /** The draft the form starts from; a new value replaces what is typed (after a reload). */
  readonly initialValue = input.required<DraftRecipe>();
  /** Field errors of a 400, with the indexes of the arrays sent. */
  readonly serverErrors = input<readonly ErrorInput[]>([]);
  /** A save is running: the fields are locked (inert) until it ends, so nothing typed meanwhile is lost. */
  readonly sendInProgress = input(false);
  /** A message about the last save, shown above the buttons and announced. */
  readonly message = input<Text | null>(null);
  /** Offers "Reload the recipe" under the message (after a 409). */
  readonly reloadPossible = input(false);
  /** Puts the focus in the title field when the form opens. */
  readonly focusTitle = input(false);
  /** The existing tags suggested for the text typed in the tag field. */
  readonly tagSuggestions = input<readonly string[]>([]);
  /**
   * Nothing can be typed nor saved (a photo is being read): the fields are inert; the bar's actions
   * stay seen but are disabled (announced unavailable, greyed), so nobody thinks they still work.
   */
  readonly locked = input(false);
  readonly save = output<RecipeInput>();
  readonly abandon = output<void>();
  /** The person confirmed replacing the draft with the recipe as saved. */
  readonly reload = output<void>();
  /** The person typed in the tag field (empty after a pick): suggestions for it are wanted. */
  readonly tagTyped = output<string>();

  protected readonly title = signal('');
  protected readonly servings = signal('');
  protected readonly category = signal<string>(DEFAULT_CATEGORY);
  protected readonly tags = signal<readonly string[]>([]);
  protected readonly ingredients = signal<readonly EditedIngredientLine[]>([]);
  protected readonly steps = signal<readonly EditedStepLine[]>([]);
  /** The errors found by the last check, by field key ("title", "i<row key>.name"…), each with the value it was found on. */
  private readonly found = signal<ReadonlyMap<string, ShownError>>(new Map());
  /**
   * The errors shown: those found whose field still holds the value they were found on. An error goes as
   * soon as its field is changed (the person is correcting it); the others stay until the next check.
   */
  protected readonly errors = computed<ReadonlyMap<string, ShownError>>(() => {
    const found = this.found();
    return new Map([...found].filter(([key, { value }]) => this.valueOf(key) === value));
  });
  protected readonly dialogExit = signal(false);
  /** The question to leave says the recipe may already be saved (a creation whose outcome is unknown). */
  protected readonly exitMaybeSaved = signal(false);
  protected readonly dialogReload = signal(false);

  private readonly draft = computed<DraftRecipe>(() => {
    const category = this.category();
    return {
      title: this.title(),
      servings: this.servings(),
      category: isRecipeCategory(category) ? category : DEFAULT_CATEGORY,
      ingredients: this.ingredients().map((l) => ({ quantity: l.quantity(), unit: l.unit(), name: l.name() })),
      steps: this.steps().map((e) => e.text()),
      tags: this.tags(),
    };
  });
  /** The category labels (`categories.<code>` of fr.json), once the texts are loaded. */
  private readonly categoryLabels = translateObjectSignal('categories');
  protected readonly cleanTag = cleanTag;
  protected readonly removeTag = (tag: string): string => this.transloco.translate('form.removeTag', { tag });
  protected readonly newTag = (tag: string): string => this.transloco.translate('form.newTag', { tag });
  protected readonly categoryOptions = computed<readonly SelectOption[]>(() => {
    const labels = this.categoryLabels() as Partial<Record<RecipeCategory, string>>;
    return RECIPE_CATEGORIES.map((value) => ({ value, label: labels[value] ?? value }));
  });
  private readonly start = signal('');
  /** Whether what is typed differs from what the form started from. */
  readonly edited = computed(() => JSON.stringify(this.draft()) !== this.start());
  /** Set after a successful save: leaving no longer asks. */
  private readonly released = signal(false);
  /**
   * Nothing can be typed or changed: while a photo is read, while a save runs, and once it succeeded
   * until the screen is left — a change made then would be dropped by the answer without a word.
   */
  protected readonly frozen = computed(() => this.locked() || this.sendInProgress() || this.released());

  private readonly transloco = inject(TranslocoService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly fields = viewChildren(UiFieldText);
  private readonly hostFields = viewChildren(UiFieldText, { read: ElementRef });
  private readonly fieldTitle = viewChild.required<UiFieldText>('fieldTitle');
  private readonly fieldTags = viewChild.required(UiFieldChips);
  private readonly hostTags = viewChild.required(UiFieldChips, { read: ElementRef });
  private readonly addIngredientButton = viewChild.required<UiButton>('addIngredientButton');
  private readonly addStepButton = viewChild.required<UiButton>('addStepButton');
  private match: Match | null = null;
  private resolveExit: ((leave: boolean) => void) | null = null;

  constructor() {
    // effect: a new starting draft (first load, or a reload after a 409) replaces the typed one.
    effect(() => {
      const initial = this.initialValue();
      untracked(() => this.fill(initial));
    });
    // effect: a 400 from the server is moved onto the rows displayed, then focus goes to the first.
    effect(() => {
      const server = this.serverErrors();
      untracked(() => {
        if (server.length === 0 || !this.match) return;
        this.displayErrors(toDisplayedLines(server, this.match));
      });
    });
    afterNextRender(() => {
      if (this.focusTitle()) this.fieldTitle().focus();
      // the tag field offers the most used tags as soon as it is entered
      this.tagTyped.emit('');
    });
  }

  /**
   * Asks "Leave without saving?" — or, with `maybeSaved` (a save whose outcome is unknown: no answer,
   * a server error), says the recipe may already be saved; resolves true when the person leaves.
   */
  confirmExit(maybeSaved = false): Promise<boolean> {
    this.resolveExit?.(false);
    this.exitMaybeSaved.set(maybeSaved);
    this.dialogExit.set(true);
    return new Promise((resolve) => (this.resolveExit = resolve));
  }

  /**
   * Fills the form with a draft that does not come from what is stored (a recipe read on a photo):
   * what was typed is replaced, but the starting point is kept, so the form counts as modified —
   * leaving asks, as after typing. The focus goes to the title.
   */
  prefill(draft: DraftRecipe): void {
    const start = this.start();
    this.fill(draft);
    this.start.set(start);
    afterNextRender(() => this.fieldTitle().focus(), { injector: this.injector });
  }

  /** After a successful save: leaving no longer asks. */
  release(): void {
    this.released.set(true);
  }

  /** Whether leaving now would lose what was typed. */
  hasChanges(): boolean {
    return !this.released() && this.edited();
  }

  protected answerExit(leave: boolean): void {
    this.dialogExit.set(false);
    this.resolveExit?.(leave);
    this.resolveExit = null;
  }

  protected confirmReload(): void {
    this.dialogReload.set(false);
    this.reload.emit();
  }

  protected beforeUnload(event: BeforeUnloadEvent): void {
    if (!this.hasChanges()) return;
    event.preventDefault();
    // Older browsers show their own "leave site?" alert only when returnValue is set.
    event.returnValue = '';
  }

  protected textError(key: string): string | null {
    const error = this.errors().get(key)?.error;
    if (!error) return null;
    const { key: keyText, params = {} } = messageOfField(error);
    const translated = Object.fromEntries(
      Object.entries(params).map(([name, value]) => [name, name === 'what' ? this.transloco.translate(String(value)) : value]),
    );
    return this.transloco.translate(keyText, translated);
  }

  protected addIngredient(): void {
    const line = ingredient();
    this.ingredients.update((lines) => [...lines, line]);
    this.focusLine(`i${line.key}`);
  }

  protected removeIngredient(index: number): void {
    const lines = this.ingredients().filter((_, i) => i !== index);
    this.ingredients.set(lines);
    const neighbour = lines[index - 1] ?? lines[0];
    if (neighbour) this.focusLine(`i${neighbour.key}`);
    else afterNextRender(() => this.addIngredientButton().focus(), { injector: this.injector });
  }

  protected addStep(): void {
    const line = step();
    this.steps.update((lines) => [...lines, line]);
    this.focusLine(`e${line.key}`);
  }

  protected removeStep(index: number): void {
    const lines = this.steps().filter((_, i) => i !== index);
    this.steps.set(lines);
    const neighbour = lines[index - 1] ?? lines[0];
    if (neighbour) this.focusLine(`e${neighbour.key}`);
    else afterNextRender(() => this.addStepButton().focus(), { injector: this.injector });
  }

  protected submit(): void {
    if (this.sendInProgress()) return;
    const result = validateInput(this.draft());
    if (!result.valid) {
      this.match = null;
      this.displayErrors(result.errors);
      return;
    }
    this.found.set(new Map());
    this.match = result.match;
    this.save.emit(result.input);
  }

  private fill(draft: DraftRecipe): void {
    this.title.set(draft.title);
    this.servings.set(draft.servings);
    this.category.set(draft.category);
    this.tags.set([...draft.tags]);
    this.ingredients.set(draft.ingredients.map((l) => ingredient(l.quantity, l.unit, l.name)));
    this.steps.set(draft.steps.map((t) => step(t)));
    this.found.set(new Map());
    this.match = null;
    this.start.set(JSON.stringify(this.draft()));
  }

  /** Errors on displayed rows, keyed by the rows' stable keys; focus goes to the first one. */
  private displayErrors(errors: readonly ErrorInput[]): void {
    const byKey = new Map<string, ShownError>();
    for (const error of errors) {
      const key = this.fieldKey(error.field);
      if (key && !byKey.has(key)) byKey.set(key, { error, value: untracked(() => this.valueOf(key)) });
    }
    this.found.set(byKey);
    afterNextRender(() => this.focusFirstError(), { injector: this.injector });
  }

  /** "ingredients[2].name" → "i<row key>.name", "tags[1]" → "tags"; null when no displayed field matches. */
  private fieldKey(field: string): string | null {
    if (['title', 'servings', 'category', 'tags', 'ingredients', 'steps'].includes(field)) return field;
    // the tags are one field: an error on one of them (`tags[1]` from the API) shows under it
    if (TAG_ENTRY.test(field)) return 'tags';
    const m = /^(ingredients|steps)\[(\d+)\]\.(quantity|unit|name|text)$/.exec(field);
    if (!m) return null;
    const line = (m[1] === 'ingredients' ? this.ingredients() : this.steps())[Number(m[2])];
    return line ? `${m[1] === 'ingredients' ? 'i' : 'e'}${line.key}.${m[3]}` : null;
  }

  /** What the field of an error key holds now, as text (a list as JSON); a removed row's never matches. */
  private valueOf(key: string): string {
    switch (key) {
      case 'title':
        return this.title();
      case 'servings':
        return this.servings();
      case 'category':
        return this.category();
      case 'tags':
        return JSON.stringify(this.tags());
      case 'ingredients':
        return JSON.stringify(this.draft().ingredients);
      case 'steps':
        return JSON.stringify(this.draft().steps);
    }
    const m = /^([ie])(\d+)\.(quantity|unit|name|text)$/.exec(key);
    if (!m) return ROW_GONE;
    const row = Number(m[2]);
    if (m[1] === 'e') return this.steps().find((l) => l.key === row)?.text() ?? ROW_GONE;
    const line = this.ingredients().find((l) => l.key === row);
    return line ? line[m[3] as 'quantity' | 'unit' | 'name']() : ROW_GONE;
  }

  private focusFirstError(): void {
    const first = this.host.nativeElement.querySelector<HTMLElement>('[data-error="true"]');
    if (!first) return;
    const index = this.hostFields().findIndex((h) => h.nativeElement === first);
    if (index >= 0) this.fields()[index].focus();
    else if (first === this.hostTags().nativeElement) this.fieldTags().focus();
    else first.focus();
  }

  private focusLine(line: string): void {
    afterNextRender(
      () => {
        const container = this.host.nativeElement.querySelector(`[data-line="${line}"]`);
        const index = this.hostFields().findIndex((h) => container?.contains(h.nativeElement));
        if (index >= 0) this.fields()[index].focus();
      },
      { injector: this.injector },
    );
  }
}
