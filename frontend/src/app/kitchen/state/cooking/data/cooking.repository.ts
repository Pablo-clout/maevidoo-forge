import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, fromEvent, takeUntil } from 'rxjs';
import { CookingRecipe } from '../model/cooking.model';
import { isRecipeDto, malformedAnswer, toAppError, toCookingRecipe } from './cooking.mapper';

const BASE = '/api/recipes';

/**
 * Data access of the cooking domain over HTTP: reads one recipe. Returns a Promise of a model,
 * accepts an AbortSignal, and rejects with an AppError (never an HTTP error). An answer that is not the
 * contract's recipe is logged to the console and rejects as a server fault (`malformedAnswer`).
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
    if (!isRecipeDto(answer)) {
      // a contract broken between the front and the API: left in the console for whoever investigates
      console.error(`GET ${BASE}/${id}: the answer is not a recipe of the contract`, answer);
      throw malformedAnswer();
    }
    return toCookingRecipe(answer);
  }
}
