import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom, fromEvent, takeUntil } from 'rxjs';
import { LIST_PAGE_SIZE, Recipe, RecipePage, RecipeInput } from '../model/recipes.model';
import { RecipeDto, RecipeEditDto, RecipePageDto } from './recipes.dto';
import { toAppError, toInputDto, toPage, toRecipe } from './recipes.mapper';

const BASE = '/api/recipes';

/**
 * Data access of the recipes domain over HTTP. Every method returns a Promise of models, accepts
 * an AbortSignal, and rejects with an AppError (never an HTTP error).
 */
@Injectable()
export class RecipesRepository {
  private readonly http = inject(HttpClient);

  /** GET /api/recipes?page=…&size=…: one page of the list, in the API's order (by title). */
  async list(page: number, signal?: AbortSignal): Promise<RecipePage> {
    const params = new HttpParams().set('page', page).set('size', LIST_PAGE_SIZE);
    return toPage(await this.wait(this.http.get<RecipePageDto>(BASE, { params }), signal));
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

  private async wait<T>(request: Observable<T>, signal?: AbortSignal): Promise<T> {
    try {
      return await firstValueFrom(signal ? request.pipe(takeUntil(fromEvent(signal, 'abort'))) : request);
    } catch (error) {
      throw toAppError(error);
    }
  }
}
