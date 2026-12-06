import { Injectable, computed, inject } from '@angular/core';
import { AppError, HttpStatus, LastWins, appError } from '@app/shared-state/core';
import { RecipeImages } from '../data/recipes.image';
import { draftFromReading } from '../data/recipes.mapper';
import { RecipesRepository } from '../data/recipes.repository';
import {
  ApiErrorCode,
  PhotoChange,
  PhotoFailure,
  PhotoErrorField,
  PhotoRef,
  Recipe,
  ReadingReader,
  RecipeFilter,
  RecipeInput,
  claudeMayRead,
  photoFailureOf,
  readingFailureOf,
} from '../model/recipes.model';
import { DraftRecipe } from '../model/recipes.validators';
import { RecipesStore } from '../store/recipes.store';
import { ListPage, TargetEdit, RecipesFacade } from './recipes.facade';

const FIRST_PAGE = 0;

/** Failures of an add after which the recipe's photos are read again before anything else is offered. */
const REREAD_AFTER: readonly PhotoFailure[] = ['network', 'server', 'full', 'recipeMissing'];

/** Coordination of the recipes domain: calls the repository, hands the outcome to the store. */
@Injectable()
export class RecipesFacadeImpl extends RecipesFacade {
  private readonly store = inject(RecipesStore);
  private readonly repository = inject(RecipesRepository);
  private readonly images = inject(RecipeImages);
  private readonly requestList = new LastWins();
  private readonly requestMore = new LastWins();
  private readonly requestTags = new LastWins();
  private readonly requestRecipe = new LastWins();
  private readonly requestReading = new LastWins();
  /** A picture chosen on the list, kept for the "new recipe" screen. */
  private photoToRead: Blob | null = null;
  /** The picture Ollama was asked to read, as sent (already redrawn): Claude reads it if accepted. */
  private photoSent: Blob | null = null;
  /**
   * Bumped by `select` and `reset` (a screen opening): a save or removal started before it is
   * abandoned — its outcome is not written into the state, and it no longer blocks a new one.
   */
  private generation = 0;
  private saveInProgress: number | null = null;
  private deleteInProgress: number | null = null;
  private photoInProgress: number | null = null;
  /** An add whose outcome is unknown, and how many photos the recipe had before it. */
  private unconfirmedAdd: { recipeId: number; count: number } | null = null;

  readonly list = this.store.listItems;
  readonly statusList = computed(() => this.store.list().status);
  readonly hasMore = this.store.hasMore;
  readonly statusMore = computed(() => this.store.more().status);
  readonly filter = this.store.filter;
  readonly tagSuggestions = this.store.tagItems;
  readonly recipe = this.store.openRecipe;
  readonly statusRecipe = computed(() => this.store.recipe().status);
  readonly errorRecipe = computed(() => this.store.recipe().error);
  readonly statusSave = computed(() => this.store.save().status);
  readonly errorSave = computed(() => this.store.save().error);
  readonly statusDelete = computed(() => this.store.delete().status);
  readonly errorDelete = computed(() => this.store.delete().error);
  readonly statusPhoto = computed(() => this.store.photo().status);
  readonly photoChange = computed(() => this.store.photo().value);
  readonly failurePhoto = computed(() => {
    const error = this.store.photo().error;
    return error ? photoFailureOf(error) : null;
  });
  readonly statusReading = computed(() => this.store.reading().status);
  readonly failureReading = computed(() => {
    const error = this.store.reading().error;
    return error ? readingFailureOf(error) : null;
  });
  readonly offerClaude = computed(() => {
    const reading = this.store.reading();
    return reading.status === 'error' && reading.value === ReadingReader.Ollama && reading.error !== null && claudeMayRead(readingFailureOf(reading.error));
  });

  load(page: ListPage = ListPage.First, filter?: RecipeFilter): void {
    if (page === ListPage.Next) {
      this.loadNext();
      return;
    }
    this.requestMore.cancel();
    const signal = this.requestList.next();
    if (filter) this.store.setFilter(filter);
    this.store.start('list');
    this.repository.list(FIRST_PAGE, this.store.filter(), signal).then(
      (first) => !signal.aborted && this.store.firstPage(first),
      (error: AppError) => !signal.aborted && this.store.fail('list', error),
    );
  }

  private loadNext(): void {
    const next = this.store.list().value.nextPage;
    const busy = this.store.list().status === 'loading' || this.store.more().status === 'loading';
    if (next === null || busy) return;
    const signal = this.requestMore.next();
    this.store.start('more');
    this.repository.list(next, this.store.filter(), signal).then(
      (page) => !signal.aborted && this.store.nextPage(page),
      (error: AppError) => !signal.aborted && this.store.fail('more', error),
    );
  }

  suggestTags(text: string): void {
    const signal = this.requestTags.next();
    this.store.start('tags');
    this.repository.tags(text, signal).then(
      (tags) => !signal.aborted && this.store.succeed('tags', tags),
      () => !signal.aborted && this.store.succeed('tags', []),
    );
  }

  select(id: number): void {
    this.generation++;
    const signal = this.requestRecipe.next();
    this.store.forgetRecipe();
    this.store.start('recipe');
    if (!Number.isSafeInteger(id) || id < 1) {
      this.store.fail('recipe', appError(HttpStatus.NotFound, ApiErrorCode.RecipeNotFound));
      return;
    }
    this.repository.read(id, signal).then(
      (recipe) => !signal.aborted && this.store.succeed('recipe', recipe),
      (error: AppError) => !signal.aborted && this.store.fail('recipe', error),
    );
  }

  async save(input: RecipeInput, target?: TargetEdit): Promise<Recipe | null> {
    const generation = this.generation;
    if (this.saveInProgress === generation) return null;
    this.saveInProgress = generation;
    this.store.start('save');
    try {
      const recipe = target
        ? await this.repository.edit(target.id, input, target.version)
        : await this.repository.create(input);
      if (generation !== this.generation) return null;
      this.store.succeed('save', recipe);
      this.store.succeed('recipe', recipe);
      return recipe;
    } catch (error) {
      if (generation !== this.generation) return null;
      this.store.fail('save', error as AppError);
      return null;
    } finally {
      if (this.saveInProgress === generation) this.saveInProgress = null;
    }
  }

  async remove(id: number): Promise<boolean> {
    const generation = this.generation;
    if (this.deleteInProgress === generation) return false;
    this.deleteInProgress = generation;
    this.store.start('delete');
    try {
      await this.repository.delete(id);
    } catch (error) {
      if ((error as AppError).status !== HttpStatus.NotFound) {
        if (generation === this.generation) this.store.fail('delete', error as AppError);
        return false;
      }
      // 404: someone removed it already — the outcome the person asked for.
    } finally {
      if (this.deleteInProgress === generation) this.deleteInProgress = null;
    }
    this.store.removeFromList(id);
    if (generation !== this.generation) return false;
    this.store.succeed('delete', null);
    return true;
  }

  savePhoto(file: Blob): Promise<boolean> {
    return this.changePhotos('add', async (recipeId, photos) => {
      // the last send's outcome is unknown (its answer lost, the card could not be re-read): look first
      const unknown = this.unconfirmedAdd;
      if (unknown?.recipeId === recipeId) {
        const fresh = await this.repository.read(recipeId);
        this.unconfirmedAdd = null;
        if (fresh.photos.length > unknown.count) return fresh.photos;
      }
      const image = await this.images.prepare(file);
      if (!(image instanceof Blob)) {
        // refused before sending, with the field code the API would give (or `unreadable`)
        throw appError(HttpStatus.BadRequest, ApiErrorCode.InvalidInput, [{ field: PhotoErrorField.File, code: image }]);
      }
      try {
        return await this.repository.addPhoto(recipeId, image);
      } catch (error) {
        const saved = await this.reread(recipeId, photos.length, error as AppError);
        if (saved) return saved;
        throw error;
      }
    });
  }

  /**
   * After an add that failed in a way that may hide the truth (answer lost, server error, the
   * recipe full or gone from another device), the card takes the recipe's photos as they are now.
   * Resolves those photos when, after a network or server failure, there are more than before the
   * send (it was saved after all), else null. When they cannot be read, the next add looks before sending.
   */
  private async reread(recipeId: number, countBefore: number, error: AppError): Promise<readonly PhotoRef[] | null> {
    const failure = photoFailureOf(error);
    if (!REREAD_AFTER.includes(failure)) return null;
    // only a lost answer can hide a saved photo; a refusal (10 photos, recipe gone) saved nothing
    const unknownOutcome = failure === 'network' || failure === 'server';
    try {
      const fresh = await this.repository.read(recipeId);
      if (unknownOutcome && fresh.photos.length > countBefore) return fresh.photos;
      this.store.setPhotos(recipeId, fresh.photos);
    } catch {
      // still unreachable: « Retry » stays offered, and the retry looks before sending again
      if (unknownOutcome) this.unconfirmedAdd = { recipeId, count: countBefore };
    }
    return null;
  }

  selectCover(photoId: number): Promise<boolean> {
    return this.changePhotos('cover', async (recipeId, photos) => {
      try {
        return await this.repository.coverPhoto(recipeId, photoId);
      } catch (error) {
        // deleted elsewhere: it leaves the card, and the failure says why
        if ((error as AppError).code === ApiErrorCode.PhotoNotFound) this.store.setPhotos(recipeId, photos.filter((p) => p.id !== photoId));
        throw error;
      }
    });
  }

  removePhoto(photoId: number): Promise<boolean> {
    return this.changePhotos('remove', async (recipeId, photos) => {
      try {
        return await this.repository.deletePhoto(recipeId, photoId);
      } catch (error) {
        // already gone (deleted elsewhere): the outcome the person asked for
        if ((error as AppError).code === ApiErrorCode.PhotoNotFound) return photos.filter((p) => p.id !== photoId);
        throw error;
      }
    });
  }

  /**
   * Runs one change of the opened recipe's photos: one at a time (a second one while it runs is
   * ignored), its outcome dropped when another screen opened meanwhile.
   */
  private async changePhotos(
    change: PhotoChange,
    run: (recipeId: number, photos: readonly PhotoRef[]) => Promise<readonly PhotoRef[]>,
  ): Promise<boolean> {
    const recipe = this.store.openRecipe();
    const generation = this.generation;
    if (!recipe || this.photoInProgress === generation) return false;
    this.photoInProgress = generation;
    this.store.startPhoto(change);
    try {
      const photos = await run(recipe.id, recipe.photos);
      if (generation !== this.generation) return false;
      this.store.setPhotos(recipe.id, photos);
      this.store.succeed('photo', change);
      return true;
    } catch (error) {
      if (generation === this.generation) this.store.fail('photo', error as AppError);
      return false;
    } finally {
      if (this.photoInProgress === generation) this.photoInProgress = null;
    }
  }

  async readPhoto(file: Blob): Promise<DraftRecipe | null> {
    // a newer reading (or a cancel, or a screen opening) aborts this one: its outcome is dropped
    const signal = this.requestReading.next();
    this.photoSent = null;
    this.store.startReading(ReadingReader.Ollama);
    try {
      const image = await this.images.prepare(file);
      if (signal.aborted) return null;
      if (!(image instanceof Blob)) {
        // refused before sending, with the field code the API would give (or `unreadable`)
        throw appError(HttpStatus.BadRequest, ApiErrorCode.InvalidInput, [{ field: PhotoErrorField.File, code: image }]);
      }
      this.photoSent = image;
      return await this.read(image, ReadingReader.Ollama, signal);
    } catch (error) {
      if (!signal.aborted) this.store.fail('reading', error as AppError);
      return null;
    }
  }

  async readWithClaude(): Promise<DraftRecipe | null> {
    const image = this.photoSent;
    if (!image || !this.offerClaude()) return null;
    // asked once: a failure of Claude offers nothing more
    this.photoSent = null;
    const signal = this.requestReading.next();
    this.store.startReading(ReadingReader.Claude);
    try {
      return await this.read(image, ReadingReader.Claude, signal);
    } catch (error) {
      if (!signal.aborted) this.store.fail('reading', error as AppError);
      return null;
    }
  }

  /** Sends the picture to `reader`; the draft of the form once read, null when abandoned meanwhile. */
  private async read(image: Blob, reader: ReadingReader, signal: AbortSignal): Promise<DraftRecipe | null> {
    const reading = await this.repository.readPhoto(image, signal, reader);
    if (signal.aborted) return null;
    this.photoSent = null;
    this.store.succeed('reading', reader);
    return draftFromReading(reading);
  }

  declineClaude(): void {
    this.photoSent = null;
    this.store.forgetReader();
  }

  cancelReading(): void {
    this.requestReading.cancel();
    this.photoSent = null;
    this.store.forgetReading();
  }

  holdPhotoToRead(file: Blob): void {
    this.photoToRead = file;
  }

  takePhotoToRead(): Blob | null {
    const file = this.photoToRead;
    this.photoToRead = null;
    return file;
  }

  reset(): void {
    this.generation++;
    this.requestReading.cancel();
    this.photoSent = null;
    this.requestList.cancel();
    this.requestMore.cancel();
    this.requestTags.cancel();
    this.requestRecipe.cancel();
    this.store.reset();
  }
}
