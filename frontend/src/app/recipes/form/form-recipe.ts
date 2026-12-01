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
  UiBarActions,
  UiButton,
  UiFieldText,
  UiDialogConfirmation,
  UiMessage,
} from '@app/ui-wrapper';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import {
  DraftRecipe,
  Match,
  ErrorInput,
  RecipeInput,
  validateInput,
  toDisplayedLines,
} from '../state/recipes';
import { Text, messageOfField } from './messages';

interface LineIngredientEditee {
  readonly key: number;
  readonly quantity: WritableSignal<string>;
  readonly unit: WritableSignal<string>;
  readonly name: WritableSignal<string>;
}

interface LineStepEditee {
  readonly key: number;
  readonly text: WritableSignal<string>;
}

let next = 0;
const ingredient = (quantity = '', unit = '', name = ''): LineIngredientEditee => ({
  key: ++next,
  quantity: signal(quantity),
  unit: signal(unit),
  name: signal(name),
});
const step = (text = ''): LineStepEditee => ({ key: ++next, text: signal(text) });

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
  imports: [UiBarActions, UiButton, UiFieldText, UiDialogConfirmation, UiMessage, TranslocoPipe],
  templateUrl: './form-recipe.html',
  styleUrl: './form-recipe.css',
  host: { '(window:beforeunload)': 'avantDechargement($event)' },
})
export class FormRecipe {
  /** The draft the form starts from; a new value replaces what is typed (after a reload). */
  readonly valueInitiale = input.required<DraftRecipe>();
  /** Field errors of a 400, with the indexes of the arrays sent. */
  readonly serverErrors = input<readonly ErrorInput[]>([]);
  readonly sendInProgress = input(false);
  /** A message about the last save, shown above the buttons and announced. */
  readonly message = input<Text | null>(null);
  /** Offers "Reload the recipe" under the message (after a 409). */
  readonly reloadPossible = input(false);
  /** Puts the focus in the title field when the form opens. */
  readonly focusTitle = input(false);
  readonly save = output<RecipeInput>();
  readonly abandon = output<void>();
  /** The person confirmed replacing the draft with the recipe as saved. */
  readonly reload = output<void>();

  protected readonly title = signal('');
  protected readonly servings = signal('');
  protected readonly ingredients = signal<readonly LineIngredientEditee[]>([]);
  protected readonly steps = signal<readonly LineStepEditee[]>([]);
  protected readonly errors = signal<ReadonlyMap<string, ErrorInput>>(new Map());
  protected readonly dialogExit = signal(false);
  protected readonly dialogReload = signal(false);

  private readonly draft = computed<DraftRecipe>(() => ({
    title: this.title(),
    servings: this.servings(),
    ingredients: this.ingredients().map((l) => ({ quantity: l.quantity(), unit: l.unit(), name: l.name() })),
    steps: this.steps().map((e) => e.text()),
  }));
  private readonly start = signal('');
  /** Whether what is typed differs from what the form started from. */
  readonly edited = computed(() => JSON.stringify(this.draft()) !== this.start());
  /** Set after a successful save: leaving no longer asks. */
  private releases = false;

  private readonly transloco = inject(TranslocoService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly fields = viewChildren(UiFieldText);
  private readonly hostFields = viewChildren(UiFieldText, { read: ElementRef });
  private readonly fieldTitle = viewChild.required<UiFieldText>('fieldTitle');
  private readonly addIngredientButton = viewChild.required<UiButton>('addIngredientButton');
  private readonly addStepButton = viewChild.required<UiButton>('addStepButton');
  private match: Match | null = null;
  private resolveExit: ((leave: boolean) => void) | null = null;

  constructor() {
    // effect: a new starting draft (first load, or a reload after a 409) replaces the typed one.
    effect(() => {
      const initiale = this.valueInitiale();
      untracked(() => this.fill(initiale));
    });
    // effect: a 400 from the server is moved onto the rows displayed, then focus goes to the first.
    effect(() => {
      const serveur = this.serverErrors();
      untracked(() => {
        if (serveur.length === 0 || !this.match) return;
        this.displayErrors(toDisplayedLines(serveur, this.match));
      });
    });
    afterNextRender(() => {
      if (this.focusTitle()) this.fieldTitle().focus();
    });
  }

  /** Asks "Leave without saving?"; resolves true when the person leaves. */
  confirmExit(): Promise<boolean> {
    this.resolveExit?.(false);
    this.dialogExit.set(true);
    return new Promise((resolve) => (this.resolveExit = resolve));
  }

  /** After a successful save: leaving no longer asks. */
  release(): void {
    this.releases = true;
  }

  /** Whether leaving now would lose what was typed. */
  hasChanges(): boolean {
    return !this.releases && this.edited();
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

  protected avantDechargement(event: BeforeUnloadEvent): void {
    if (!this.hasChanges()) return;
    event.preventDefault();
    // Older browsers show their own "leave site?" alert only when returnValue is set.
    event.returnValue = '';
  }

  protected textError(key: string): string | null {
    const error = this.errors().get(key);
    if (!error) return null;
    const { key: keyText, params = {} } = messageOfField(error);
    const traduits = Object.fromEntries(
      Object.entries(params).map(([name, value]) => [name, name === 'quoi' ? this.transloco.translate(String(value)) : value]),
    );
    return this.transloco.translate(keyText, traduits);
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
    this.errors.set(new Map());
    this.match = result.match;
    this.save.emit(result.input);
  }

  private fill(draft: DraftRecipe): void {
    this.title.set(draft.title);
    this.servings.set(draft.servings);
    this.ingredients.set(draft.ingredients.map((l) => ingredient(l.quantity, l.unit, l.name)));
    this.steps.set(draft.steps.map((t) => step(t)));
    this.errors.set(new Map());
    this.match = null;
    this.start.set(JSON.stringify(this.draft()));
  }

  /** Errors on displayed rows, keyed by the rows' stable keys; focus goes to the first one. */
  private displayErrors(errors: readonly ErrorInput[]): void {
    const parKey = new Map<string, ErrorInput>();
    for (const error of errors) {
      const key = this.keyDuField(error.field);
      if (key && !parKey.has(key)) parKey.set(key, error);
    }
    this.errors.set(parKey);
    afterNextRender(() => this.focaliserFirstError(), { injector: this.injector });
  }

  /** "ingredients[2].name" → "i<row key>.name"; null when no displayed field matches. */
  private keyDuField(field: string): string | null {
    if (['title', 'servings', 'ingredients', 'steps'].includes(field)) return field;
    const m = /^(ingredients|steps)\[(\d+)\]\.(quantity|unit|name|text)$/.exec(field);
    if (!m) return null;
    const line = (m[1] === 'ingredients' ? this.ingredients() : this.steps())[Number(m[2])];
    return line ? `${m[1] === 'ingredients' ? 'i' : 'e'}${line.key}.${m[3]}` : null;
  }

  private focaliserFirstError(): void {
    const first = this.host.nativeElement.querySelector<HTMLElement>('[data-error="true"]');
    if (!first) return;
    const index = this.hostFields().findIndex((h) => h.nativeElement === first);
    if (index >= 0) this.fields()[index].focus();
    else first.focus();
  }

  private focusLine(line: string): void {
    afterNextRender(
      () => {
        const conteneur = this.host.nativeElement.querySelector(`[data-line="${line}"]`);
        const index = this.hostFields().findIndex((h) => conteneur?.contains(h.nativeElement));
        if (index >= 0) this.fields()[index].focus();
      },
      { injector: this.injector },
    );
  }
}
