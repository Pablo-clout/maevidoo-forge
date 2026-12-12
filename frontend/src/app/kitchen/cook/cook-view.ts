import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  ElementRef,
  OutputEmitterRef,
  computed,
  effect,
  inject,
  input,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import { UiBarActions, UiButton, UiDialog, UiLink, UiStepper } from '@app/ui-wrapper';
import { TranslocoPipe } from '@jsverse/transloco';
import { formatIngredient } from '../../core/format/ingredient';
import { CookingRecipe, INGREDIENTS_SCREEN, SERVINGS_LIMITS, scaleIngredients } from '../state/cooking';

/** A horizontal finger move counts as a swipe from this distance, and when mostly sideways. */
const SWIPE_MIN_PX = 60;
const SWIPE_SIDEWAYS_RATIO = 1.5;
/**
 * A second press (or swipe) this soon after a change of screen is the same gesture made twice (a
 * double tap on a button that stays in place): it is ignored, so one gesture moves one screen.
 */
export const SCREEN_CHANGE_GAP_MS = 400;

/** Keys that move between screens (the arrows). */
const NavigationKey = {
  Previous: 'ArrowLeft',
  Next: 'ArrowRight',
} as const;

/**
 * The kitchen mode (presentational): screen 0 lists the ingredients (servings − / +), screens 1..N
 * show one step each, in large text. Two large buttons at the bottom move between screens (the next
 * one reads "Finish" on the last step), as do a sideways swipe and the ← / → keys. On a step,
 * "Ingredients" opens them in a panel without leaving it. "Quit" goes back to the recipe card, in
 * place of the kitchen mode in the history (by going back in it when `leaveByBack`). A press or a
 * swipe within 400 ms of the last change of screen is ignored (a double tap moves one screen); a
 * mouse drag selects text and never swipes.
 */
@Component({
  selector: 'app-cook-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiBarActions, UiButton, UiDialog, UiLink, UiStepper, TranslocoPipe],
  host: { class: 'cook-frame', '(document:keydown)': 'onKey($event)' },
  template: `
    <header class="top">
      <ui-link [to]="['/recipes', recipe().id]" variant="back" [replaceUrl]="true" [historyBack]="leaveByBack()">{{ 'cook.quit' | transloco }}</ui-link>
      @if (!onIngredients()) {
        <ui-button (press)="openPanel.emit()">{{ 'cook.ingredients' | transloco }}</ui-button>
      }
    </header>
    <!-- only the step scrolls: "Quit", "Ingredients" and the bottom buttons always stay in view -->
    <div
      #scroller
      class="scroller swipe"
      tabindex="0"
      aria-labelledby="cook-title"
      (pointerdown)="swipeStart($event)"
      (pointerup)="swipeEnd($event)"
      (pointercancel)="swipeCancel()"
    >
      <div class="content">
        <h1 id="cook-title" class="title" tabindex="-1">{{ recipe().title }}</h1>
        <!-- says where the person is after each change of screen -->
        <p class="visuellement-cache" role="status">
          {{ position() | transloco: { number: screen(), total: total() } }}
        </p>
        @if (onIngredients()) {
          <section class="screen" aria-labelledby="cook-ingredients">
            <h2 id="cook-ingredients" class="label">{{ 'cook.ingredients' | transloco }}</h2>
            <ng-container *ngTemplateOutlet="ingredientsBlock" />
          </section>
        } @else {
          <section class="screen" aria-labelledby="cook-step">
            <h2 id="cook-step" class="label">
              {{ 'cook.step' | transloco: { number: screen(), total: total() } }}
            </h2>
            <p class="step-text">{{ stepText() }}</p>
          </section>
        }
        @if (screenMaySleep()) {
          <p class="sleep-note" role="status">{{ 'cook.screenMaySleep' | transloco }}</p>
        }
      </div>
    </div>
    <ui-bar-actions [oneRow]="true">
      @if (!onIngredients()) {
        <ui-button #previousButton class="nav-button" size="large" [fullWidth]="true" (press)="move(previous)">{{
          'cook.previous' | transloco
        }}</ui-button>
      }
      <ui-button #nextButton class="nav-button" size="large" variant="main" [fullWidth]="true" (press)="move(onLast() ? finish : next)">{{
        (onLast() ? 'cook.finish' : 'cook.next') | transloco
      }}</ui-button>
    </ui-bar-actions>
    <ui-dialog
      [open]="panelOpen() && !onIngredients()"
      [title]="'cook.ingredients' | transloco"
      [labelClose]="'cook.closeIngredients' | transloco"
      (dismiss)="closePanel.emit()"
    >
      <!-- only while open: the ingredients and their stepper are never in the page twice -->
      @if (panelOpen() && !onIngredients()) {
        <ng-container *ngTemplateOutlet="ingredientsBlock" />
      }
    </ui-dialog>

    <ng-template #ingredientsBlock>
      <div class="ingredients-block">
        <div class="servings">
          <ui-stepper
            [label]="'cook.servings.label' | transloco"
            [value]="servings()"
            [min]="limits.min"
            [max]="limits.max"
            [valueText]="servingsKey(servings()) | transloco: { number: servings() }"
            [decreaseLabel]="'cook.servings.less' | transloco"
            [increaseLabel]="'cook.servings.more' | transloco"
            (valueChange)="servingsChange.emit($event)"
          />
          @if (servings() !== recipe().servings) {
            <p class="original">
              {{
                'cook.servings.original'
                  | transloco
                    : {
                        servings: servingsKey(recipe().servings) | transloco: { number: recipe().servings },
                      }
              }}
            </p>
          }
        </div>
        <ul class="ingredients">
          @for (line of ingredients(); track $index) {
            <li>{{ line }}</li>
          }
        </ul>
      </div>
    </ng-template>
  `,
  styleUrl: './cook.css',
})
export class CookView {
  readonly recipe = input.required<CookingRecipe>();
  /** 0 = ingredients, 1..N = step n (already within bounds). */
  readonly screen = input.required<number>();
  readonly servings = input.required<number>();
  readonly panelOpen = input(false);
  /** The device cannot keep the screen on: a discreet message says so. */
  readonly screenMaySleep = input(false);
  /** The recipe card is the page just before the kitchen mode: "Quit" goes back in the history to it. */
  readonly leaveByBack = input(false);
  readonly previous = output<void>();
  readonly next = output<void>();
  readonly finish = output<void>();
  readonly openPanel = output<void>();
  readonly closePanel = output<void>();
  readonly servingsChange = output<number>();

  protected readonly limits = SERVINGS_LIMITS;
  protected readonly onIngredients = computed(() => this.screen() === INGREDIENTS_SCREEN);
  protected readonly onLast = computed(() => this.screen() >= this.recipe().steps.length);
  protected readonly stepText = computed(() => this.recipe().steps[this.screen() - 1]?.text ?? '');
  protected readonly ingredients = computed(() =>
    scaleIngredients(this.recipe().ingredients, this.recipe().servings, this.servings()).map(formatIngredient),
  );

  private readonly nextButton = viewChild.required<UiButton>('nextButton');
  private readonly scroller = viewChild.required<ElementRef<HTMLElement>>('scroller');
  private swipe: { x: number; y: number; id: number } | null = null;
  /** When the last change of screen was asked (ms), for `SCREEN_CHANGE_GAP_MS`. */
  private lastMove = Number.NEGATIVE_INFINITY;

  constructor() {
    // effect: a new screen starts at its top (the step scrolls inside its own region, which the
    // router's scroll restoration does not reach).
    effect(() => {
      this.screen();
      untracked(() => (this.scroller().nativeElement.scrollTop = 0));
    });
  }

  protected readonly total = computed(() => this.recipe().steps.length);
  /** Where the person is: "Ingredients" or "Step 2 of 5" (a Transloco key). */
  protected readonly position = computed(() => (this.onIngredients() ? 'cook.ingredients' : 'cook.step'));
  private readonly document = inject(DOCUMENT);

  /**
   * After a change of screen: a focus left on nothing (its button is gone, e.g. "Previous" on the
   * first screen) goes to the next button, so the keyboard never starts over from the top.
   */
  keepFocus(): void {
    const active = this.document.activeElement;
    if (!active || active === this.document.body || !active.isConnected) this.nextButton().focus();
  }

  protected servingsKey(number: number): string {
    return number < 2 ? 'common.servings.one' : 'common.servings.other';
  }

  protected onKey(event: KeyboardEvent): void {
    if (this.panelOpen() || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (event.key === NavigationKey.Next && !this.onLast()) {
      event.preventDefault();
      this.next.emit();
    } else if (event.key === NavigationKey.Previous && !this.onIngredients()) {
      event.preventDefault();
      this.previous.emit();
    }
  }

  /** Asks for a change of screen, unless one was asked less than `SCREEN_CHANGE_GAP_MS` ago. */
  protected move(change: OutputEmitterRef<void>): void {
    const now = Date.now();
    if (now - this.lastMove < SCREEN_CHANGE_GAP_MS) return;
    this.lastMove = now;
    change.emit();
  }

  /**
   * A finger or a pen starts a swipe; a mouse never does (dragging it selects the text). A second
   * finger (a pinch to zoom) cancels the swipe in progress.
   */
  protected swipeStart(event: PointerEvent): void {
    const swipes = event.isPrimary && event.pointerType !== 'mouse';
    this.swipe = swipes ? { x: event.clientX, y: event.clientY, id: event.pointerId } : null;
  }

  protected swipeEnd(event: PointerEvent): void {
    const start = this.swipe;
    this.swipe = null;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * SWIPE_SIDEWAYS_RATIO) return;
    // finger to the left = the next screen (the page follows the finger); never past the last step
    if (dx < 0 && !this.onLast()) this.move(this.next);
    if (dx > 0 && !this.onIngredients()) this.move(this.previous);
  }

  protected swipeCancel(): void {
    this.swipe = null;
  }
}
