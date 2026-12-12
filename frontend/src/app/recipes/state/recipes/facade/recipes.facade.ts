import { Signal } from '@angular/core';
import { AppError, Status } from '@app/shared-state/core';
import { PhotoChange, PhotoFailure, ReadingFailure, Recipe, RecipeFilter, RecipeSummary, RecipeInput, TagSummary } from '../model/recipes.model';
import { DraftRecipe } from '../model/recipes.validators';

/** What a change needs to name: the recipe and the version that was read (optimistic lock). */
export interface TargetEdit {
  readonly id: number;
  readonly version: number;
}

/** Which page `load` asks for: the first one (the list starts over) or the next one (added at the end). */
export const ListPage = {
  First: 'first',
  Next: 'next',
} as const;
export type ListPage = (typeof ListPage)[keyof typeof ListPage];

/**
 * Public contract of the recipes domain: read-only signals and intentions. Screens inject this
 * abstract class (it is also the injection token), never the store nor the repository.
 */
export abstract class RecipesFacade {
  /** The recipes of the pages loaded so far, in the API's order. */
  abstract readonly list: Signal<readonly RecipeSummary[]>;
  /** Status of the first page. */
  abstract readonly statusList: Signal<Status>;
  /** Whether a page of the list is left to load. */
  abstract readonly hasMore: Signal<boolean>;
  /** Status of the last next page asked for (`load(ListPage.Next)`). */
  abstract readonly statusMore: Signal<Status>;
  /** What the list shown was asked with (search, category, tag). */
  abstract readonly filter: Signal<RecipeFilter>;
  /** The tags suggested for the text typed in a tag field (`suggestTags`), the most used first. */
  abstract readonly tagSuggestions: Signal<readonly TagSummary[]>;
  /** The recipe opened by `select`, or null. */
  abstract readonly recipe: Signal<Recipe | null>;
  abstract readonly statusRecipe: Signal<Status>;
  abstract readonly errorRecipe: Signal<AppError | null>;
  abstract readonly statusSave: Signal<Status>;
  abstract readonly errorSave: Signal<AppError | null>;
  abstract readonly statusDelete: Signal<Status>;
  abstract readonly errorDelete: Signal<AppError | null>;
  /** Status of the last change of the opened recipe's photos (add, cover, remove). */
  abstract readonly statusPhoto: Signal<Status>;
  /** Which change of the photos was asked last, or null. */
  abstract readonly photoChange: Signal<PhotoChange | null>;
  /** Why the last change of the photos failed (one message per case), or null. */
  abstract readonly failurePhoto: Signal<PhotoFailure | null>;
  /** Status of the last reading of a photo (`readPhoto`): `loading` while the recipe is being read. */
  abstract readonly statusReading: Signal<Status>;
  /** Why the last reading of a photo failed (one message per case), or null. */
  abstract readonly failureReading: Signal<ReadingFailure | null>;
  /**
   * The last reading, by Ollama, failed in a way Claude may not (no recipe found, not configured,
   * not reachable, too slow): the screen asks whether to read the same photo with Claude instead.
   * False once answered (`readWithClaude`, `declineClaude`), after a reading by Claude, or a cancel.
   */
  abstract readonly offerClaude: Signal<boolean>;

  /**
   * Loads the first page of the list (a new call replaces the one in flight), with `filter` when
   * given (it is kept for the next pages), else with the filter in force; or with `ListPage.Next`
   * adds the next page at the end. A next page is ignored when none is left, or while one or the
   * first page is loading.
   */
  abstract load(page?: ListPage, filter?: RecipeFilter): void;
  /**
   * Loads the tags in use that hold `text` (all of them, the most used first, when empty); a new call
   * replaces the one in flight. A failure leaves no suggestion: typing goes on.
   */
  abstract suggestTags(text: string): void;
  /** Opens a recipe by id; an id that is not a whole number is reported as not found (404). */
  abstract select(id: number): void;
  /**
   * Creates the recipe, or changes it when `target` is given. Resolves with the recipe saved, or
   * null when it failed (see `errorSave`), a save of the same screen was already running
   * (no double send), or a screen opened since (`select`, `reset`) abandoned it. A creation carries an
   * `Idempotency-Key`: after one whose outcome stayed unknown (no answer, server error), the same input
   * saved again (« Retry ») sends the same key, so a recipe created after all is answered, not doubled.
   */
  abstract save(input: RecipeInput, target?: TargetEdit): Promise<Recipe | null>;
  /**
   * Removes a recipe. Resolves true when it is gone (a 404 counts as gone), false when it failed
   * (see `errorDelete`) or a removal was already running.
   */
  abstract remove(id: number): Promise<boolean>;
  /**
   * Adds a photo to the recipe opened: the picture is redrawn (JPEG, ≤ 1600 px, orientation applied)
   * and sent; the recipe's photos become those the API answers. Resolves true when added, false when
   * it failed (see `failurePhoto`), a change of the photos was already running (a double choice sends
   * once), or a screen opened since abandoned it. After an add whose outcome stayed unknown, the
   * same picture given again (« Retry », or the same file picked again: same name, size, type and date)
   * first reads the recipe and is not sent when a photo not there before the send is found.
   */
  abstract savePhoto(file: Blob): Promise<boolean>;
  /** Makes a photo of the recipe opened its cover (first). Same outcome rules as `savePhoto`. */
  abstract selectCover(photoId: number): Promise<boolean>;
  /**
   * Deletes a photo of the recipe opened (the next one becomes the cover). A photo already gone (404)
   * counts as deleted. Same outcome rules as `savePhoto`.
   */
  abstract removePhoto(photoId: number): Promise<boolean>;
  /**
   * Reads a recipe on a photo (a cookbook page, a handwritten sheet) to fill the "new recipe" form:
   * the picture is redrawn (JPEG, ≤ 1600 px) and sent to be read by Ollama, always first (never by
   * Claude unasked: see `offerClaude`); nothing is stored. Resolves with
   * the form's draft (what was not read is what an empty form holds), or null when it failed (see
   * `failureReading`), was cancelled (`cancelReading`), replaced by a newer reading, or a screen
   * opened since (`reset`) abandoned it.
   */
  abstract readPhoto(file: Blob): Promise<DraftRecipe | null>;
  /**
   * The cook accepted to have the photo read by Claude (the photo leaves for Anthropic): the picture
   * Ollama failed on, as already redrawn, is read again with `reader=claude`. Same outcome as
   * `readPhoto`; resolves null at once when Claude is not offered (`offerClaude`). A failure of
   * Claude offers nothing more.
   */
  abstract readWithClaude(): Promise<DraftRecipe | null>;
  /** The cook declined Claude: the offer goes, the failure stays said, the picture is forgotten. */
  abstract declineClaude(): void;
  /** Stops waiting for the reading in flight: it resolves null, the status goes back to idle. */
  abstract cancelReading(): void;
  /**
   * Keeps a picture chosen on another screen (the list) for the "new recipe" screen to read when it
   * opens: a browser opens its picker only on a press, so the picker opens where the press is.
   */
  abstract holdPhotoToRead(file: Blob): void;
  /** The picture kept by `holdPhotoToRead`, once (then forgotten), or null. */
  abstract takePhotoToRead(): Blob | null;
  /**
   * Forgets everything (back to the initial state) but a picture held to read. A save, removal or
   * reading still running is abandoned:
   * its outcome is ignored and it no longer blocks a new one. A new form calls it when it opens.
   */
  abstract reset(): void;
}
