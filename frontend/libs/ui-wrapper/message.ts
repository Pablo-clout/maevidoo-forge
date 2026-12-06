import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Kind of feedback: an error, a warning (something the person did was not done, nothing is broken), or a
 * neutral or successful information.
 */
export type MessageVariant = 'error' | 'warning' | 'info' | 'success';

/**
 * Inline feedback box (icon + projected text, optional projected action after it).
 * `announcement`: `alert` (read at once: a failure the person must act on), `status` (read politely),
 * `none` (the text is not announced, e.g. a state the page heading already says).
 */
@Component({
  selector: 'ui-message',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div [class]="'message message--' + variant()" [attr.role]="role()">
    <span class="icon" aria-hidden="true">{{ variant() === 'info' || variant() === 'success' ? 'i' : '!' }}</span>
    <div class="content"><ng-content /></div>
  </div>`,
  styleUrl: './message.css',
})
export class UiMessage {
  readonly variant = input<MessageVariant>('info');
  readonly announcement = input<'alert' | 'status' | 'none'>('status');
  protected readonly role = computed(() =>
    this.announcement() === 'alert' ? 'alert' : this.announcement() === 'status' ? 'status' : null,
  );
}
