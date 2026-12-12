import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, fromEvent, takeUntil } from 'rxjs';
import { malformedAnswer } from '@app/shared-state/core';
import { CookingRecipe } from '../model/cooking.model';
import { isRecipeDto, toAppError, toCookingRecipe } from './cooking.mapper';

const BASE = '/api/recipes';

/**
 * Data access of the cooking domain over HTTP: reads one recipe. Returns a Promise of a model,
 * accepts an AbortSignal, and rejects with an AppError (never an HTTP error). An answer that is not the
 * contract's recipe rejects by the shared rule (`malformedAnswer`: logged, 500 `malformed_answer`).
 */
@Injectable()
export class CookingRepository {
  private readonly http = inject(HttpClient);

  /** GET /api/recipes/{id} */
  async read(id: number, signal?: AbortSignal): Promise<CookingRecipe> {
    const request = this.http.get<unknown>(`${BASE}/${id}`);
    let answer: unknown;
    try {
      answer = await firstValueFrom(signal ? request.pipe(takeUntil(fromEvent(signal, 'abort'))) : request);
    } catch (error) {
      throw toAppError(error);
    }
    if (!isRecipeDto(answer)) throw malformedAnswer(`GET ${BASE}/${id}`, answer);
    return toCookingRecipe(answer);
  }
}
