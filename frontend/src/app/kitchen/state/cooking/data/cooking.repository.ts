import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, fromEvent, takeUntil } from 'rxjs';
import { CookingRecipe } from '../model/cooking.model';
import { RecipeDto } from './cooking.dto';
import { toAppError, toCookingRecipe } from './cooking.mapper';

const BASE = '/api/recipes';

/**
 * Data access of the cooking domain over HTTP: reads one recipe. Returns a Promise of a model,
 * accepts an AbortSignal, and rejects with an AppError (never an HTTP error).
 */
@Injectable()
export class CookingRepository {
  private readonly http = inject(HttpClient);

  /** GET /api/recipes/{id} */
  async read(id: number, signal?: AbortSignal): Promise<CookingRecipe> {
    const request = this.http.get<RecipeDto>(`${BASE}/${id}`);
    try {
      return toCookingRecipe(await firstValueFrom(signal ? request.pipe(takeUntil(fromEvent(signal, 'abort'))) : request));
    } catch (error) {
      throw toAppError(error);
    }
  }
}
