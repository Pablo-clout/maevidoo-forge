import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, input, signal } from '@angular/core';

/**
 * Loading indicator that appears only after `delay` ms (300 by default): a fast answer shows no
 * flash. Announced politely once visible.
 */
@Component({
  selector: 'ui-loading',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div role="status">
    @if (visible()) {
      <div class="loading"><span class="round" aria-hidden="true"></span>{{ label() }}</div>
    }
  </div>`,
  styleUrl: './loading.css',
})
export class UiLoading implements OnInit, OnDestroy {
  readonly label = input.required<string>();
  readonly delay = input(300);
  protected readonly visible = signal(false);
  private minuteur: ReturnType<typeof setTimeout> | undefined;

  ngOnInit(): void {
    this.minuteur = setTimeout(() => this.visible.set(true), this.delay());
  }

  ngOnDestroy(): void {
    clearTimeout(this.minuteur);
  }
}
