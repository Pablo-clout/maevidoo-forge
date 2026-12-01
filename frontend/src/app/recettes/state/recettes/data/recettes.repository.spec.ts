import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RecettesRepository } from './recettes.repository';

describe('RecettesRepository', () => {
  let depot: RecettesRepository;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [RecettesRepository, provideHttpClient(), provideHttpClientTesting()] });
    depot = TestBed.inject(RecettesRepository);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('PUT sends the version read', async () => {
    const promesse = depot.modifier(3, { titre: 'T', portions: 2, ingredients: [{ quantite: null, unite: null, nom: 'sel' }], etapes: [{ texte: 'a' }] }, 5);
    const req = http.expectOne('/api/recettes/3');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.version).toBe(5);
    req.flush({ id: 3, titre: 'T', portions: 2, ingredients: [], etapes: [], version: 6, creeeLe: '', modifieeLe: '' });
    expect((await promesse).version).toBe(6);
  });

  it('rejects with an AppError, and an aborted request rejects too', async () => {
    const lecture = depot.lire(9);
    http.expectOne('/api/recettes/9').flush({ code: 'recette_introuvable' }, { status: 404, statusText: 'Not Found' });
    await expect(lecture).rejects.toEqual({ status: 404, code: 'recette_introuvable', champs: [] });

    const controleur = new AbortController();
    const liste = depot.lister(controleur.signal);
    const req = http.expectOne('/api/recettes');
    controleur.abort();
    expect(req.cancelled).toBe(true);
    await expect(liste).rejects.toMatchObject({ status: 0 });
  });

  it('DELETE resolves on 204', async () => {
    const suppression = depot.supprimer(4);
    const req = http.expectOne('/api/recettes/4');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    await expect(suppression).resolves.toBeUndefined();
  });
});
