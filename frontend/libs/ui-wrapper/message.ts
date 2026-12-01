import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Kind of feedback: an error, or a neutral or successful information. */
export type VarianteMessage = 'erreur' | 'info' | 'succes';

/**
 * Inline feedback box (icon + projected text, optional projected action after it).
 * `annonce`: `alerte` (read at once: a failure the person must act on), `statut` (read politely),
 * `aucune` (the text is not announced, e.g. a state the page heading already says).
 */
@Component({
  selector: 'ui-message',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div [class]="'message message--' + variante()" [attr.role]="role()">
    <span class="icone" aria-hidden="true">{{ variante() === 'erreur' ? '!' : 'i' }}</span>
    <div class="contenu"><ng-content /></div>
  </div>`,
  styleUrl: './message.css',
})
export class UiMessage {
  readonly variante = input<VarianteMessage>('info');
  readonly annonce = input<'alerte' | 'statut' | 'aucune'>('statut');
  protected readonly role = computed(() =>
    this.annonce() === 'alerte' ? 'alert' : this.annonce() === 'statut' ? 'status' : null,
  );
}
