import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpStatus } from '@app/shared-state/core';
import { Announcer } from '../../core/announcements/announcer';
import { FocusArrival } from '../../core/navigation/focus-arrival';
import { TitleDocument } from '../../core/navigation/document-title';
import { LIMITS, PhotoFailure, RecipesFacade } from '../state/recipes';
import { StateOpening, LoadingStates } from './loading-states';
import { DetailView } from './detail-view';
import { PhotosView } from './photos-view';

/** Failures of sending a photo that the same picture may get past by being sent again. */
const RETRYABLE: readonly PhotoFailure[] = ['network', 'server'];

/** "/recipes/:id" as a number; anything else is NaN (shown as not found). */
export function routeId(route: ActivatedRoute): number {
  const raw = route.snapshot.paramMap.get('id') ?? '';
  return /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
}

/** Whether a recipe screen shows the recipe or one of its opening states. */
export function stateOpening(facade: RecipesFacade): StateOpening | null {
  if (facade.statusRecipe() === 'success' && facade.recipe()) return null;
  if (facade.statusRecipe() !== 'error') return 'loading';
  return facade.errorRecipe()?.status === HttpStatus.NotFound ? 'missing' : 'error';
}

/**
 * A recipe's card (/recipes/:id): opens it, removes it after confirmation; adds photos to it, opens
 * one large, makes it the cover or deletes it (after confirmation), each change announced and the
 * focus put back somewhere sensible.
 */
@Component({
  selector: 'app-detail-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LoadingStates, DetailView, PhotosView],
  template: `
    @if (state(); as state) {
      <app-states-loading [state]="state" (retry)="retry()" />
    } @else if (facade.recipe(); as recipe) {
      <app-detail-view
        [recipe]="recipe"
        [confirmation]="confirmation()"
        [deleteInProgress]="facade.statusDelete() === 'loading'"
        [failureDelete]="facade.statusDelete() === 'error'"
        (requestDelete)="confirmation.set(true)"
        (cancelDelete)="confirmation.set(false)"
        (confirmDelete)="delete(recipe.id)"
      >
        <app-photos-view
          [recipeId]="recipe.id"
          [title]="recipe.title"
          [photos]="recipe.photos"
          [sending]="sending()"
          [busy]="changing()"
          [viewing]="viewing()"
          [confirmation]="photoConfirmation()"
          [failureInSection]="failureInSection()"
          [retryable]="retryable()"
          [failureInViewer]="failureInViewer()"
          [pickIgnored]="busyNotice()"
          (picked)="addPhoto($event)"
          (retry)="retryPhoto()"
          (opened)="openPhoto($event)"
          (closed)="viewing.set(null)"
          (cover)="cover($event)"
          (requestDelete)="photoConfirmation.set(true)"
          (cancelDelete)="photoConfirmation.set(false)"
          (confirmDelete)="deletePhoto()"
        />
      </app-detail-view>
    }
  `,
  styleUrl: '../screen.css',
})
export class DetailContainer {
  protected readonly facade = inject(RecipesFacade);
  private readonly router = inject(Router);
  private readonly announcer = inject(Announcer);
  private readonly focus = inject(FocusArrival);
  private readonly id = routeId(inject(ActivatedRoute));
  protected readonly confirmation = signal(false);
  protected readonly state = computed(() => stateOpening(this.facade));
  private readonly view = viewChild(DetailView);
  private readonly photosView = viewChild(PhotosView);

  /** The photo open large, or null. */
  protected readonly viewing = signal<number | null>(null);
  protected readonly photoConfirmation = signal(false);
  /** Set once a change was asked from the viewer now open: only its own failure shows there. */
  private readonly viewerActed = signal(false);
  /** The last picture chosen, kept until it is added: « Retry » sends it again (a camera shot is nowhere else). */
  private readonly lastPicked = signal<File | null>(null);
  /** A picture was chosen while another change of the photos ran: it was not added. */
  private readonly pickIgnored = signal(false);

  private readonly photoLoading = computed(() => this.facade.statusPhoto() === 'loading');
  /** The card says a picture was not added only while the change that stood in its way runs. */
  protected readonly busyNotice = computed(() => this.pickIgnored() && this.photoLoading());
  private readonly failedChange = computed(() => (this.facade.statusPhoto() === 'error' ? this.facade.photoChange() : null));
  protected readonly sending = computed(() => this.photoLoading() && this.facade.photoChange() === 'add');
  protected readonly changing = computed(() => this.photoLoading() && this.facade.photoChange() !== 'add');
  /** A failed add, or a photo gone (the viewer closed on it), shows under the thumbnails. */
  protected readonly failureInSection = computed(() => {
    const failure = this.facade.failurePhoto();
    return this.failedChange() === 'add' || (this.failedChange() && failure === 'photoMissing') ? failure : null;
  });
  protected readonly retryable = computed(
    () => this.failedChange() === 'add' && RETRYABLE.includes(this.facade.failurePhoto() as PhotoFailure) && this.lastPicked() !== null,
  );
  protected readonly failureInViewer = computed(() =>
    this.viewerActed() && this.failedChange() !== null && this.failedChange() !== 'add' ? this.facade.failurePhoto() : null,
  );
  /** Set when the screen is left: an answer arriving later no longer navigates nor shows anything. */
  private left = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.left = true));
    const title = inject(TitleDocument);
    // effect: the document title is the recipe's title once it is loaded.
    effect(() => {
      const recipe = this.facade.recipe();
      if (recipe && !this.state()) title.set(recipe.title);
    });
    this.facade.select(this.id);
  }

  private readonly injector = inject(Injector);

  protected retry(): void {
    this.viewing.set(null);
    this.pickIgnored.set(false);
    this.photoConfirmation.set(false);
    this.facade.select(this.id);
    // once the error heading is gone, the focus goes to the heading that replaces it
    afterNextRender(() => this.focus.focusTitle(), { injector: this.injector });
  }

  protected async delete(id: number): Promise<void> {
    const deleted = await this.facade.remove(id);
    if (this.left) return;
    if (deleted) {
      this.confirmation.set(false);
      this.announcer.announce('list.deleted');
      await this.router.navigate(['/recipes']);
      return;
    }
    if (this.facade.statusDelete() === 'error') {
      // the dialog closes and gives the focus back to "Delete"; the card and the message stay
      this.confirmation.set(false);
      afterNextRender(() => this.view()?.focusDelete(), { injector: this.injector });
    }
  }

  protected async addPhoto(file: File): Promise<void> {
    // one change of the photos at a time: a picture chosen meanwhile is not sent, and not kept for
    // « Retry » either (that stays the picture being sent) — the card says to choose it again
    if (this.photoLoading()) {
      this.pickIgnored.set(true);
      return;
    }
    this.pickIgnored.set(false);
    // a new action: the outcome of the last one (« Photo ajoutée »…) no longer stands
    this.announcer.clear();
    this.lastPicked.set(file);
    const added = await this.facade.savePhoto(file);
    if (this.left || !added) return;
    this.lastPicked.set(null);
    this.announcer.announce('detail.photos.added');
    // « Add a photo » keeps the focus (it stays focused while busy); at 10 photos it gives way to a
    // sentence: the focus goes to the photo just added
    if ((this.facade.recipe()?.photos.length ?? 0) >= LIMITS.photosMax) this.afterRender((photos) => photos.focusPhoto(LIMITS.photosMax - 1));
  }

  protected async retryPhoto(): Promise<void> {
    const file = this.lastPicked();
    if (!file) return;
    // « Retry » leaves with its message while sending: the focus waits on « Add a photo »
    this.afterRender((photos) => photos.focusAdd());
    await this.addPhoto(file);
  }

  protected openPhoto(photoId: number): void {
    this.viewerActed.set(false);
    this.viewing.set(photoId);
  }

  protected async cover(photoId: number): Promise<void> {
    this.viewerActed.set(true);
    this.pickIgnored.set(false);
    this.announcer.clear();
    const covered = await this.facade.selectCover(photoId);
    if (this.left) return;
    if (covered) {
      this.announcer.announce('detail.photos.covered');
      if (this.viewing() !== photoId) return;
      // back on the card, on the photo that is now the cover
      this.viewing.set(null);
      this.afterRender((photos) => photos.focusPhoto(0));
      return;
    }
    this.focusIfGone(photoId, 0);
  }

  protected async deletePhoto(): Promise<void> {
    const photoId = this.viewing();
    const place = this.facade.recipe()?.photos.findIndex((p) => p.id === photoId) ?? -1;
    if (photoId === null || place < 0) return;
    this.viewerActed.set(true);
    this.pickIgnored.set(false);
    this.announcer.clear();
    const deleted = await this.facade.removePhoto(photoId);
    if (this.left) return;
    // the confirmation closes either way: on a failure the focus goes back to « Delete the photo »
    this.photoConfirmation.set(false);
    if (deleted) {
      this.announcer.announce('detail.photos.deleted');
      if (this.viewing() !== photoId) return;
      this.viewing.set(null);
      // on the photo that took its place, else the one before, else « Add a photo »
      this.afterRender((photos) => photos.focusPhoto(place) || photos.focusAdd());
      return;
    }
    this.focusIfGone(photoId, place);
  }

  /** The photo open in the viewer is gone (deleted elsewhere): the viewer closes, the focus stays near. */
  private focusIfGone(photoId: number, place: number): void {
    if (this.viewing() !== photoId || this.facade.recipe()?.photos.some((p) => p.id === photoId)) return;
    this.photoConfirmation.set(false);
    this.viewing.set(null);
    this.afterRender((photos) => photos.focusPhoto(place) || photos.focusAdd());
  }

  private afterRender(focus: (photos: PhotosView) => void): void {
    afterNextRender(
      () => {
        const photos = this.photosView();
        if (photos) focus(photos);
      },
      { injector: this.injector },
    );
  }
}
