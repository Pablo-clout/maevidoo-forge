import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, input, signal } from '@angular/core';

/**
 * Loading indicator that appears only after `delai` ms (300 by default): a fast answer shows no
 * flash. Announced politely once visible.
 */
@Component({
  selector: 'ui-chargement',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div role="status">
    @if (visible()) {
      <div class="chargement"><span class="rond" aria-hidden="true"></span>{{ libelle() }}</div>
    }
  </div>`,
  styleUrl: './chargement.css',
})
export class UiChargement implements OnInit, OnDestroy {
  readonly libelle = input.required<string>();
  readonly delai = input(300);
  protected readonly visible = signal(false);
  private minuteur: ReturnType<typeof setTimeout> | undefined;

  ngOnInit(): void {
    this.minuteur = setTimeout(() => this.visible.set(true), this.delai());
  }

  ngOnDestroy(): void {
    clearTimeout(this.minuteur);
  }
}
