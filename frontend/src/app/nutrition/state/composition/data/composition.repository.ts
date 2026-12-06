import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, defer, firstValueFrom, fromEvent, takeUntil } from 'rxjs';
import { malformedAnswer } from '@app/shared-state/core';
import { Choice, Composition, Food, Ingredient, NutritionRecipe } from '../model/composition.model';
import { ChoiceInputDto, CompositionDto, FoodPageDto, RecipeDto } from './composition.dto';
import { toAppError, toComposition, toCompositionInput, toFood, toNutritionRecipe } from './composition.mapper';

const RECIPES = '/api/recipes';
const NUTRITION = '/api/nutrition';

/**
 * Data access of the composition domain over HTTP: reads a recipe, computes its composition, searches
 * the foods, keeps or forgets the food chosen for an ingredient. Returns Promises of models, accepts
 * an AbortSignal, and rejects with an AppError (never an HTTP error).
 */
@Injectable()
export class CompositionRepository {
  private readonly http = inject(HttpClient);

  /** GET /api/recipes/{id} */
  read(id: number, signal?: AbortSignal): Promise<NutritionRecipe> {
    return this.send(this.http.get<RecipeDto>(`${RECIPES}/${id}`), toNutritionRecipe, signal);
  }

  /** POST /api/nutrition/composition */
  compose(servings: number, ingredients: readonly Ingredient[], signal?: AbortSignal): Promise<Composition> {
    const body = toCompositionInput(servings, ingredients);
    return this.send(this.http.post<CompositionDto>(`${NUTRITION}/composition`, body), toComposition, signal);
  }

  /** GET /api/nutrition/foods?q= — the first page of the foods matching `q` (1..100 characters). */
  searchFoods(q: string, signal?: AbortSignal): Promise<Food[]> {
    // deferred: a text the address cannot hold (half an emoji) rejects with an AppError, it never throws here
    const foods = defer(() => this.http.get<FoodPageDto>(`${NUTRITION}/foods`, { params: new HttpParams().set('q', q) }));
    return this.send(foods, (page) => page.items.map(toFood), signal);
  }

  /** PUT /api/nutrition/choices */
  choose(choice: Choice): Promise<void> {
    const body: ChoiceInputDto = { ingredient: choice.ingredient, foodCode: choice.foodCode };
    return this.send(this.http.put<unknown>(`${NUTRITION}/choices`, body), () => undefined);
  }

  /** DELETE /api/nutrition/choices?ingredient= (204, also when there was no choice) */
  forget(ingredient: string): Promise<void> {
    const params = new HttpParams().set('ingredient', ingredient);
    return this.send(defer(() => this.http.delete<unknown>(`${NUTRITION}/choices`, { params })), () => undefined);
  }

  /**
   * Sends `request` (abandoned when `signal` aborts) and maps its answer; any failure → an AppError. An
   * answer `map` cannot read (not the contract's shape) rejects by the shared rule (`malformedAnswer`).
   */
  private async send<T, R>(request: Observable<T>, map: (dto: T) => R, signal?: AbortSignal): Promise<R> {
    let answer: T;
    try {
      answer = await firstValueFrom(signal ? request.pipe(takeUntil(fromEvent(signal, 'abort'))) : request);
    } catch (error) {
      throw toAppError(error);
    }
    try {
      return map(answer);
    } catch {
      throw malformedAnswer('An answer of the nutrition API', answer);
    }
  }
}
