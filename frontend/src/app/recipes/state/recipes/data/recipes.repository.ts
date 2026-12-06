import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom, fromEvent, takeUntil, timeout } from 'rxjs';
import { malformedAnswer } from '@app/shared-state/core';
import {
  LIST_PAGE_SIZE,
  NO_FILTER,
  PhotoRef,
  READING_TIMEOUT_MS,
  REQUEST_TIMEOUT_MS,
  ReadingReader,
  Recipe,
  RecipeFilter,
  RecipePage,
  RecipeInput,
  RecipeReading,
  TAG_SUGGESTIONS,
  TagSummary,
} from '../model/recipes.model';
import { PhotoListDto, RecipeDto, RecipeEditDto, RecipePageDto, RecipeReadingDto, TagPageDto } from './recipes.dto';
import { toAppError, toInputDto, toPage, toPhotos, toReading, toRecipe, toTags } from './recipes.mapper';

const BASE = '/api/recipes';
/** HTTP header of a creation (docs/api-recipes.md): a key already seen gives back the recipe it created. */
const IDEMPOTENCY_KEY = 'Idempotency-Key';

/**
 * Data access of the recipes domain over HTTP. Every method returns a Promise of models, accepts
 * an AbortSignal, and rejects with an AppError (never an HTTP error): no answer within
 * REQUEST_TIMEOUT_MS (a reading: its own timeout) rejects as unanswered (status 0), like the network; an
 * answer that is not the contract's shape, by the shared rule (`malformedAnswer`: logged, 500).
 */
@Injectable()
export class RecipesRepository {
  private readonly http = inject(HttpClient);

  /**
   * GET /api/recipes?page=…&size=…[&q=…][&category=…][&tag=…]…: one page of the list, in the API's
   * order (by title); a filter left empty is not sent, `tag` is repeated for each tag.
   */
  async list(page: number, filter: RecipeFilter = NO_FILTER, signal?: AbortSignal): Promise<RecipePage> {
    let params = new HttpParams().set('page', page).set('size', LIST_PAGE_SIZE);
    const query = filter.query.trim();
    if (query) params = params.set('q', query);
    if (filter.category) params = params.set('category', filter.category);
    for (const tag of filter.tags) params = params.append('tag', tag);
    return this.wait(this.http.get<RecipePageDto>(BASE, { params }), toPage, signal);
  }

  /** GET /api/recipes/tags?q=…: the tags in use holding `text` (all when empty), the most used first. */
  async tags(text: string, signal?: AbortSignal): Promise<TagSummary[]> {
    let params = new HttpParams().set('page', 0).set('size', TAG_SUGGESTIONS);
    if (text.trim()) params = params.set('q', text.trim());
    return this.wait(this.http.get<TagPageDto>(`${BASE}/tags`, { params }), toTags, signal);
  }

  /** GET /api/recipes/{id} */
  async read(id: number, signal?: AbortSignal): Promise<Recipe> {
    return this.wait(this.http.get<RecipeDto>(`${BASE}/${id}`), toRecipe, signal);
  }

  /**
   * POST /api/recipes with `Idempotency-Key: key` → the created recipe (read from its `id`, not from
   * `Location`). Sent again with the same key, it answers the recipe that key created, not a second one.
   */
  async create(input: RecipeInput, key: string, signal?: AbortSignal): Promise<Recipe> {
    const headers = { [IDEMPOTENCY_KEY]: key };
    return this.wait(this.http.post<RecipeDto>(BASE, toInputDto(input), { headers }), toRecipe, signal);
  }

  /**
   * A new key for `create` (a version 4 UUID), drawn with `crypto.getRandomValues`: unlike
   * `crypto.randomUUID`, it also works when the app is opened over plain http on the local network.
   */
  creationKey(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
    bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 10
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  /** PUT /api/recipes/{id} with the version read (409 when someone saved in between). */
  async edit(id: number, input: RecipeInput, version: number, signal?: AbortSignal): Promise<Recipe> {
    const body: RecipeEditDto = { ...toInputDto(input), version };
    return this.wait(this.http.put<RecipeDto>(`${BASE}/${id}`, body), toRecipe, signal);
  }

  /** DELETE /api/recipes/{id} */
  async delete(id: number, signal?: AbortSignal): Promise<void> {
    await this.wait(this.http.delete<void>(`${BASE}/${id}`), () => undefined, signal);
  }

  /**
   * POST /api/recipes/{id}/photos, the image as the multipart part `file` → the recipe's photos,
   * the new one last (the cover when it is the first).
   */
  async addPhoto(recipeId: number, image: Blob, signal?: AbortSignal): Promise<PhotoRef[]> {
    const body = new FormData();
    body.append('file', image, 'photo.jpg');
    return this.wait(this.http.post<PhotoListDto>(`${BASE}/${recipeId}/photos`, body), toPhotos, signal);
  }

  /** PUT /api/recipes/{id}/photos/{photoId}/cover → the photos, that one first. */
  async coverPhoto(recipeId: number, photoId: number, signal?: AbortSignal): Promise<PhotoRef[]> {
    const url = `${BASE}/${recipeId}/photos/${photoId}/cover`;
    return this.wait(this.http.put<PhotoListDto>(url, null), toPhotos, signal);
  }

  /** DELETE /api/recipes/{id}/photos/{photoId} → the photos left (the next one is the cover). */
  async deletePhoto(recipeId: number, photoId: number, signal?: AbortSignal): Promise<PhotoRef[]> {
    const url = `${BASE}/${recipeId}/photos/${photoId}`;
    return this.wait(this.http.delete<PhotoListDto>(url), toPhotos, signal);
  }

  /**
   * POST /api/recipes/readings?reader=…, the picture as the multipart part `file` → the recipe read on
   * it by that reader, a draft nothing stores. A reading takes 5 to 30 s (often more with Ollama); past
   * READING_TIMEOUT_MS of the reader it fails as unanswered (status 0). Aborting stops the wait only:
   * the server finishes its reading.
   */
  async readPhoto(photo: Blob, signal: AbortSignal | undefined, reader: ReadingReader): Promise<RecipeReading> {
    const body = new FormData();
    body.append('file', photo, 'photo.jpg');
    const request = this.http.post<RecipeReadingDto>(`${BASE}/readings`, body, { params: { reader } });
    return this.wait(request, toReading, signal, READING_TIMEOUT_MS[reader]);
  }

  /**
   * The answer of `request`, turned into a model by `map`. Any failure rejects with an AppError: no answer
   * within `timeoutMs` reads as unanswered (status 0); an answer that `map` cannot read (not the contract's
   * shape) as a server fault (`malformedAnswer`: 500 `malformed_answer`, logged). « Retry » stays offered
   * for both, and a creation keeps its key (its outcome is unknown).
   */
  private async wait<T, M>(request: Observable<T>, map: (dto: T) => M, signal?: AbortSignal, timeoutMs = REQUEST_TIMEOUT_MS): Promise<M> {
    const timed = request.pipe(timeout(timeoutMs));
    let answer: T;
    try {
      answer = await firstValueFrom(signal ? timed.pipe(takeUntil(fromEvent(signal, 'abort'))) : timed);
    } catch (error) {
      throw toAppError(error);
    }
    try {
      return map(answer);
    } catch {
      throw malformedAnswer('An answer of the recipes API', answer);
    }
  }
}
