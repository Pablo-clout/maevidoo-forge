import { ChangeDetectionStrategy, Component, input, output, signal, viewChild } from '@angular/core';
import { UiButton, UiDialogConfirmation, UiMessage } from '@app/ui-wrapper';
import { TranslocoPipe } from '@jsverse/transloco';
import { PhotoPicker } from '../form/photo-picker';
import { LIMITS, ReadingFailure } from '../state/recipes';

/**
 * « Import from a photo » at the top of "New recipe" (presentational): the action, which asks first
 * to replace what is typed (`confirmFirst`) before opening the picker, so no reading is paid for
 * nothing; while reading, a message announced to screen readers with « Annuler »; once read, a
 * message asking to check the form; a failure, each with its own text.
 */
@Component({
  selector: 'app-import-photo-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PhotoPicker, UiButton, UiDialogConfirmation, UiMessage, TranslocoPipe],
  template: `
    <section class="import" [attr.aria-label]="'form.import.action' | transloco">
      <app-photo-picker
        #picker
        [busy]="reading()"
        [disabled]="disabled()"
        [confirmFirst]="confirmFirst()"
        (confirm)="replacing.set(true)"
        (picked)="picked.emit($event)"
        >{{ 'form.import.action' | transloco }}</app-photo-picker
      >
      @if (reading()) {
        <ui-message variant="info" announcement="status">
          <p>{{ 'form.import.reading' | transloco }}</p>
          <ui-button [accessibleName]="'form.import.cancelName' | transloco" (press)="stopReading.emit()">{{
            'form.import.cancel' | transloco
          }}</ui-button>
        </ui-message>
      } @else if (failure(); as failure) {
        <ui-message variant="error" announcement="alert">
          <p>{{ 'form.import.failure.' + failure | transloco: failureParams }}</p>
        </ui-message>
      } @else if (read()) {
        <ui-message variant="info" announcement="status">
          <p>{{ 'form.import.read' | transloco }}</p>
        </ui-message>
      } @else {
        <p class="import__hint">{{ 'form.import.hint' | transloco }}</p>
      }
    </section>
    <ui-dialog-confirmation
      [open]="replacing()"
      [title]="'form.import.replace.title' | transloco"
      [text]="'form.import.replace.text' | transloco"
      [labelCancel]="'form.import.replace.keep' | transloco"
      [labelConfirm]="'form.import.replace.confirm' | transloco"
      (dismiss)="replacing.set(false)"
      (confirm)="replace()"
    />
  `,
  styles: `
    .import {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: var(--space-3);
      width: 100%;
      max-width: calc(var(--column) + 2 * var(--gutter));
      margin: 0 auto;
      padding: var(--space-6) var(--gutter) 0;
    }

    .import > ui-message {
      align-self: stretch;
    }

    .import__hint {
      color: var(--colour-text-doux);
    }
  `,
})
export class ImportPhotoView {
  /** A photo is being read: the action is busy, « Annuler » is offered. */
  readonly reading = input(false);
  /** Nothing can be imported now (a save runs). */
  readonly disabled = input(false);
  /** The form holds a typing of the person: importing asks to replace it first. */
  readonly confirmFirst = input(false);
  /** Why the last reading failed, or null. */
  readonly failure = input<ReadingFailure | null>(null);
  /** The last reading filled the form: asks to check it. */
  readonly read = input(false);
  /** A picture was chosen: read it. */
  readonly picked = output<File>();
  /** « Annuler » while reading. */
  readonly stopReading = output<void>();

  /** The numbers the failure texts quote: 5 MB. */
  protected readonly failureParams = { size: Math.round(LIMITS.photoBytes / (1024 * 1024)) };
  protected readonly replacing = signal(false);
  private readonly picker = viewChild.required<PhotoPicker>('picker');

  /** Moves the keyboard focus to « Import from a photo ». */
  focusAction(): void {
    this.picker().focus();
  }

  /** « Replace »: the picker opens within this press; the typing is replaced only once a photo is read. */
  protected replace(): void {
    this.replacing.set(false);
    this.picker().open();
  }
}
