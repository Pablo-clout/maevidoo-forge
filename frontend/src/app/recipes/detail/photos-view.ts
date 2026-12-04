import { ChangeDetectionStrategy, Component, ElementRef, computed, input, output, viewChild, viewChildren } from '@angular/core';
import { UiButton, UiDialog, UiDialogConfirmation, UiMessage } from '@app/ui-wrapper';
import { TranslocoPipe } from '@jsverse/transloco';
import { LIMITS, PhotoFailure, PhotoRef, photoAddress } from '../state/recipes';

/**
 * The « Photos » section of a recipe's card (presentational): the thumbnails in their order (the
 * first is the cover), « Add a photo » (the phone's picker: camera or gallery), busy and announced
 * while one is sending, replaced by a sentence at 10 photos; the failure of a change, with « Retry »
 * when sending again may work. Touching a thumbnail opens the photo large (`viewing`), with « Make it
 * the cover » (not for the cover) and « Delete the photo » (asks first).
 */
@Component({
  selector: 'app-photos-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton, UiDialog, UiDialogConfirmation, UiMessage, TranslocoPipe],
  template: `
    <section class="section" aria-labelledby="detail-photos">
      <h2 id="detail-photos">{{ 'detail.photos.title' | transloco }}</h2>
      @if (photos().length > 0) {
        <ul class="photos">
          @for (photo of photos(); track photo.id; let i = $index) {
            <li>
              <ui-button
                #thumbnail
                variant="picture"
                [fullWidth]="true"
                [accessibleName]="
                  (i === 0 ? 'detail.photos.openCover' : 'detail.photos.open') | transloco: { number: i + 1, total: photos().length }
                "
                (press)="opened.emit(photo.id)"
                ><img class="photos__image" [src]="address(photo.id, 'thumbnail')" alt="" loading="lazy" decoding="async"
              /></ui-button>
            </li>
          }
        </ul>
      }
      @if (sending()) {
        <ui-message variant="info" announcement="status">
          <p>{{ 'detail.photos.sending' | transloco }}</p>
        </ui-message>
      }
      @if (failureInSection(); as failure) {
        <ui-message variant="error" announcement="alert">
          <p>{{ sectionFailureKey(failure) | transloco: failureParams }}</p>
          @if (retryable()) {
            <ui-button (press)="retry.emit()">{{ 'common.retry' | transloco }}</ui-button>
          }
        </ui-message>
      }
      @if (photos().length < max) {
        <div>
          <ui-button #add [busy]="sending()" (press)="choose()">{{ 'detail.photos.add' | transloco }}</ui-button>
        </div>
        <!-- the phone's own picker (camera or gallery); no wrapper exists for a file control, the button above opens it -->
        <input #file class="photos__file" type="file" accept="image/*" hidden tabindex="-1" (change)="pick(file)" />
      } @else {
        <p class="photos__full">{{ 'detail.photos.full' | transloco: { max: max } }}</p>
      }
    </section>
    <ui-dialog
      [open]="viewed() !== null"
      [title]="
        viewed()
          ? ('detail.photos.open' | transloco: { number: viewedNumber(), total: photos().length })
          : ('detail.photos.title' | transloco)
      "
      [labelClose]="'detail.photos.close' | transloco"
      (dismiss)="closed.emit()"
    >
      @if (viewed(); as viewed) {
        <div class="viewer" [class.viewer--cover]="viewed.index === 0" [class.viewer--message]="failureInViewer() !== null">
          <img class="viewer__image" [src]="address(viewed.id, 'full')" [alt]="'detail.photos.alt' | transloco: { title: title() }" />
          @if (failureInViewer(); as failure) {
            <ui-message variant="error" announcement="alert">
              <p>{{ 'detail.photos.failure.' + failure | transloco: failureParams }}</p>
            </ui-message>
          }
          @if (viewed.index === 0) {
            <p class="viewer__cover">{{ 'detail.photos.isCover' | transloco }}</p>
          }
          <div class="viewer__actions">
            @if (viewed.index > 0) {
              <ui-button [fullWidth]="true" [busy]="busy()" (press)="cover.emit(viewed.id)">{{ 'detail.photos.cover' | transloco }}</ui-button>
            }
            <ui-button [fullWidth]="true" variant="danger" [busy]="busy()" (press)="requestDelete.emit()">{{
              'detail.photos.delete' | transloco
            }}</ui-button>
          </div>
        </div>
      }
    </ui-dialog>
    <ui-dialog-confirmation
      [open]="confirmation()"
      [title]="'detail.photos.confirm.title' | transloco"
      [text]="'detail.photos.confirm.text' | transloco"
      [labelCancel]="'detail.photos.confirm.cancel' | transloco"
      [labelConfirm]="'detail.photos.confirm.confirm' | transloco"
      variant="danger"
      [busy]="busy()"
      (dismiss)="cancelDelete.emit()"
      (confirm)="confirmDelete.emit()"
    />
  `,
  styleUrls: ['../screen.css', './photos-view.css'],
})
export class PhotosView {
  readonly recipeId = input.required<number>();
  /** The recipe's title: the photo's alternative text says whose photo it is. */
  readonly title = input.required<string>();
  /** Cover first. */
  readonly photos = input.required<readonly PhotoRef[]>();
  /** A photo is being sent: « Add a photo » is busy, a message says so. */
  readonly sending = input(false);
  /** A cover or delete change runs: the viewer's actions ignore presses. */
  readonly busy = input(false);
  /** The photo shown large, or null (viewer closed). */
  readonly viewing = input<number | null>(null);
  /** The delete confirmation is open. */
  readonly confirmation = input(false);
  /** The failure to show under the thumbnails, or null. */
  readonly failureInSection = input<PhotoFailure | null>(null);
  /** With it, « Retry » sends the last picture again. */
  readonly retryable = input(false);
  /** The failure to show in the viewer, or null. */
  readonly failureInViewer = input<PhotoFailure | null>(null);

  /** A picture was chosen in the phone's picker. */
  readonly picked = output<File>();
  readonly retry = output<void>();
  /** A thumbnail was touched: open that photo large. */
  readonly opened = output<number>();
  /** The viewer's close button, or Escape. */
  readonly closed = output<void>();
  readonly cover = output<number>();
  readonly requestDelete = output<void>();
  readonly cancelDelete = output<void>();
  readonly confirmDelete = output<void>();

  protected readonly max = LIMITS.photosMax;
  /** The numbers the failure texts quote: 10 photos, 5 MB. */
  protected readonly failureParams = { max: LIMITS.photosMax, size: Math.round(LIMITS.photoBytes / (1024 * 1024)) };
  private readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('file');
  private readonly buttonAdd = viewChild<UiButton>('add');
  private readonly thumbnails = viewChildren<UiButton>('thumbnail');

  /** The photo open in the viewer and its place, or null when it is closed (or that photo is gone). */
  protected readonly viewed = computed(() => {
    const id = this.viewing();
    const index = this.photos().findIndex((p) => p.id === id);
    return index < 0 ? null : { id: id as number, index };
  });

  /** The place of the photo open in the viewer, from 1. */
  protected readonly viewedNumber = computed(() => (this.viewed()?.index ?? 0) + 1);

  /**
   * The text of a failure shown under the thumbnails: there, a network or server failure is always
   * a photo that could not be sent (cover and delete failures show in the viewer).
   */
  protected sectionFailureKey(failure: PhotoFailure): string {
    if (failure === 'network') return 'detail.photos.failure.sendNetwork';
    if (failure === 'server') return 'detail.photos.failure.sendServer';
    return `detail.photos.failure.${failure}`;
  }

  protected address(photoId: number, size: 'full' | 'thumbnail'): string {
    return photoAddress(this.recipeId(), photoId, size);
  }

  protected choose(): void {
    this.fileInput()?.nativeElement.click();
  }

  protected pick(input: HTMLInputElement): void {
    const file = input.files?.[0];
    // emptied, so that choosing the same picture again (a retry) is seen as a change
    input.value = '';
    if (file) this.picked.emit(file);
  }

  /** Moves the focus to the thumbnail at `index` (the last one when fewer); false when there is none. */
  focusPhoto(index: number): boolean {
    const all = this.thumbnails();
    const target = all[Math.min(index, all.length - 1)];
    target?.focus();
    return !!target;
  }

  /** Moves the focus to « Add a photo » when it is shown; false otherwise. */
  focusAdd(): boolean {
    const add = this.buttonAdd();
    add?.focus();
    return !!add;
  }
}
