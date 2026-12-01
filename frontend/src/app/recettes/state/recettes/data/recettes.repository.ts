import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom, fromEvent, takeUntil } from 'rxjs';
import { Recette, RecetteResume, RecetteSaisie } from '../model/recettes.model';
import { RecetteDto, RecetteModificationDto, RecetteResumeDto } from './recettes.dto';
import { versAppError, versRecette, versResume, versSaisieDto } from './recettes.mapper';

const BASE = '/api/recettes';

/**
 * Data access of the recettes domain over HTTP. Every method returns a Promise of models, accepts
 * an AbortSignal, and rejects with an AppError (never an HTTP error).
 */
@Injectable()
export class RecettesRepository {
  private readonly http = inject(HttpClient);

  /** GET /api/recettes — in the API's order (by title). */
  async lister(signal?: AbortSignal): Promise<RecetteResume[]> {
    const dtos = await this.attendre(this.http.get<RecetteResumeDto[]>(BASE), signal);
    return dtos.map(versResume);
  }

  /** GET /api/recettes/{id} */
  async lire(id: number, signal?: AbortSignal): Promise<Recette> {
    return versRecette(await this.attendre(this.http.get<RecetteDto>(`${BASE}/${id}`), signal));
  }

  /** POST /api/recettes → the created recipe (opened by its `id`, not by `Location`). */
  async creer(saisie: RecetteSaisie, signal?: AbortSignal): Promise<Recette> {
    return versRecette(await this.attendre(this.http.post<RecetteDto>(BASE, versSaisieDto(saisie)), signal));
  }

  /** PUT /api/recettes/{id} with the version read (409 when someone saved in between). */
  async modifier(id: number, saisie: RecetteSaisie, version: number, signal?: AbortSignal): Promise<Recette> {
    const corps: RecetteModificationDto = { ...versSaisieDto(saisie), version };
    return versRecette(await this.attendre(this.http.put<RecetteDto>(`${BASE}/${id}`, corps), signal));
  }

  /** DELETE /api/recettes/{id} */
  async supprimer(id: number, signal?: AbortSignal): Promise<void> {
    await this.attendre(this.http.delete<void>(`${BASE}/${id}`), signal);
  }

  private async attendre<T>(requete: Observable<T>, signal?: AbortSignal): Promise<T> {
    try {
      return await firstValueFrom(signal ? requete.pipe(takeUntil(fromEvent(signal, 'abort'))) : requete);
    } catch (erreur) {
      throw versAppError(erreur);
    }
  }
}
