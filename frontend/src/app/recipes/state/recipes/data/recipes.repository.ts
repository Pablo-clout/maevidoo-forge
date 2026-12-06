import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom, fromEvent, takeUntil, timeout } from 'rxjs';
import {
  LIST_PAGE_SIZE,
  NO_FILTER,
  PhotoRef,
  READING_TIMEOUT_MS,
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

/**
 * Data access of the recipes domain over HTTP. Every method returns a Promise of models, accepts
 * an AbortSignal, and rejects with an AppError (never an HTTP error).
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
    return toPage(await this.wait(this.http.get<RecipePageDto>(BASE, { params }), signal));
  }

  /** GET /api/recipes/tags?q=…: the tags in use holding `text` (all when empty), the most used first. */
  async tags(text: string, signal?: AbortSignal): Promise<TagSummary[]> {
    let params = new HttpParams().set('page', 0).set('size', TAG_SUGGESTIONS);
    if (text.trim()) params = params.set('q', text.trim());
    return toTags(await this.wait(this.http.get<TagPageDto>(`${BASE}/tags`, { params }), signal));
  }

  /** GET /api/recipes/{id} */
  async read(id: number, signal?: AbortSignal): Promise<Recipe> {
    return toRecipe(await this.wait(this.http.get<RecipeDto>(`${BASE}/${id}`), signal));
  }

  /** POST /api/recipes → the created recipe (read from its `id`, not from `Location`). */
  async create(input: RecipeInput, signal?: AbortSignal): Promise<Recipe> {
    return toRecipe(await this.wait(this.http.post<RecipeDto>(BASE, toInputDto(input)), signal));
  }

  /** PUT /api/recipes/{id} with the version read (409 when someone saved in between). */
  async edit(id: number, input: RecipeInput, version: number, signal?: AbortSignal): Promise<Recipe> {
    const body: RecipeEditDto = { ...toInputDto(input), version };
    return toRecipe(await this.wait(this.http.put<RecipeDto>(`${BASE}/${id}`, body), signal));
  }

  /** DELETE /api/recipes/{id} */
  async delete(id: number, signal?: AbortSignal): Promise<void> {
    await this.wait(this.http.delete<void>(`${BASE}/${id}`), signal);
  }

  /**
   * POST /api/recipes/{id}/photos, the image as the multipart part `file` → the recipe's photos,
   * the new one last (the cover when it is the first).
   */
  async addPhoto(recipeId: number, image: Blob, signal?: AbortSignal): Promise<PhotoRef[]> {
    const body = new FormData();
    body.append('file', image, 'photo.jpg');
    return toPhotos(await this.wait(this.http.post<PhotoListDto>(`${BASE}/${recipeId}/photos`, body), signal));
  }

  /** PUT /api/recipes/{id}/photos/{photoId}/cover → the photos, that one first. */
  async coverPhoto(recipeId: number, photoId: number, signal?: AbortSignal): Promise<PhotoRef[]> {
    const url = `${BASE}/${recipeId}/photos/${photoId}/cover`;
    return toPhotos(await this.wait(this.http.put<PhotoListDto>(url, null), signal));
  }

  /** DELETE /api/recipes/{id}/photos/{photoId} → the photos left (the next one is the cover). */
  async deletePhoto(recipeId: number, photoId: number, signal?: AbortSignal): Promise<PhotoRef[]> {
    const url = `${BASE}/${recipeId}/photos/${photoId}`;
    return toPhotos(await this.wait(this.http.delete<PhotoListDto>(url), signal));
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
    const request = this.http
      .post<RecipeReadingDto>(`${BASE}/readings`, body, { params: { reader } })
      .pipe(timeout(READING_TIMEOUT_MS[reader]));
    const dto = await this.wait(request, signal);
    try {
      return toReading(dto);
    } catch {
      // an answer that is not the contract's shape: a failed reading, never a TypeError on screen
      throw toAppError(null);
    }
  }

  private async wait<T>(request: Observable<T>, signal?: AbortSignal): Promise<T> {
    try {
      return await firstValueFrom(signal ? request.pipe(takeUntil(fromEvent(signal, 'abort'))) : request);
    } catch (error) {
      throw toAppError(error);
    }
  }
}
