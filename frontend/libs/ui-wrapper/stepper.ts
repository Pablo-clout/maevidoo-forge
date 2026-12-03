import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { UiButton } from './button';

/**
 * A number chosen with two large − / + buttons (no typing: one finger, one hand), between `min` and
 * `max`. `valueText` is what is shown and read out for the value ("6 portions"); each change is
 * announced politely. A button at its bound stays focusable and says it is unavailable.
 */
@Component({
  selector: 'ui-stepper',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton],
  template: `<div class="stepper" role="group" [attr.aria-label]="label()">
    <ui-button size="large" [accessibleName]="decreaseLabel()" [disabled]="atMin()" (press)="step(-1)">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M5 12h14" />
      </svg>
    </ui-button>
    <output class="value" aria-live="polite">{{ valueText() }}</output>
    <ui-button size="large" [accessibleName]="increaseLabel()" [disabled]="atMax()" (press)="step(1)">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M5 12h14M12 5v14" />
      </svg>
    </ui-button>
  </div>`,
  styleUrl: './stepper.css',
})
export class UiStepper {
  readonly value = model.required<number>();
  readonly min = input(1);
  readonly max = input(100);
  /** Name of the group ("Portions"). */
  readonly label = input.required<string>();
  /** The value as shown and announced ("6 portions"). */
  readonly valueText = input.required<string>();
  readonly decreaseLabel = input.required<string>();
  readonly increaseLabel = input.required<string>();

  protected readonly atMin = computed(() => this.value() <= this.min());
  protected readonly atMax = computed(() => this.value() >= this.max());

  protected step(delta: number): void {
    const next = Math.min(this.max(), Math.max(this.min(), this.value() + delta));
    if (next !== this.value()) this.value.set(next);
  }
}
