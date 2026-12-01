import { TestBed } from '@angular/core/testing';
import { AppError, appError } from '@app/shared-state/core';
import { RecettesRepository } from '../data/recettes.repository';
import { Recette, RecetteSaisie } from '../model/recettes.model';
import { RecettesStore } from '../store/recettes.store';
import { RecettesFacade } from './recettes.facade';
import { RecettesFacadeImpl } from './recettes.facade.impl';

const recette: Recette = {
  id: 7, titre: 'Crêpes', portions: 4, version: 0, creeeLe: '', modifieeLe: '',
  ingredients: [{ quantite: 200, unite: 'g', nom: 'farine' }], etapes: [{ texte: 'Mélanger.' }],
};
const saisie: RecetteSaisie = { titre: 'Crêpes', portions: 4, ingredients: recette.ingredients, etapes: recette.etapes };

/** A promise the test settles by hand. */
function differee<T>() {
  let resoudre!: (v: T) => void;
  let rejeter!: (e: AppError) => void;
  const promesse = new Promise<T>((ok, ko) => ((resoudre = ok), (rejeter = ko)));
  return { promesse, resoudre, rejeter };
}

describe('RecettesFacadeImpl', () => {
  let depot: { [K in keyof RecettesRepository]: ReturnType<typeof vi.fn> };
  let facade: RecettesFacade;

  beforeEach(() => {
    depot = { lister: vi.fn(), lire: vi.fn(), creer: vi.fn(), modifier: vi.fn(), supprimer: vi.fn() };
    TestBed.configureTestingModule({
      providers: [RecettesStore, { provide: RecettesRepository, useValue: depot }, { provide: RecettesFacade, useClass: RecettesFacadeImpl }],
    });
    facade = TestBed.inject(RecettesFacade);
  });

  it('load: loading, then the list in the API order', async () => {
    const d = differee<unknown[]>();
    depot.lister.mockReturnValue(d.promesse);
    facade.load();
    expect(facade.statutListe()).toBe('loading');
    d.resoudre([{ id: 2, titre: 'B', portions: 1, modifieeLe: '' }, { id: 1, titre: 'A', portions: 4, modifieeLe: '' }]);
    await d.promesse;
    expect(facade.statutListe()).toBe('success');
    expect(facade.liste().map((r) => r.id)).toEqual([2, 1]);
  });

  it('load: an error, and the latest request wins', async () => {
    const premiere = differee<unknown[]>();
    const seconde = differee<unknown[]>();
    depot.lister.mockReturnValueOnce(premiere.promesse).mockReturnValueOnce(seconde.promesse);
    facade.load();
    facade.load();
    expect((depot.lister.mock.calls[0][0] as AbortSignal).aborted).toBe(true);
    seconde.rejeter(appError(0));
    premiere.resoudre([{ id: 1, titre: 'A', portions: 4, modifieeLe: '' }]);
    await Promise.allSettled([premiere.promesse, seconde.promesse]);
    expect(facade.statutListe()).toBe('error');
    expect(facade.liste()).toEqual([]);
  });

  it('select: the recipe, a 404, and a non-numeric id without a request', async () => {
    depot.lire.mockResolvedValueOnce(recette);
    facade.select(7);
    await vi.waitFor(() => expect(facade.statutRecette()).toBe('success'));
    expect(facade.recette()).toEqual(recette);

    depot.lire.mockRejectedValueOnce(appError(404, 'recette_introuvable'));
    facade.select(8);
    expect(facade.recette()).toBeNull();
    await vi.waitFor(() => expect(facade.statutRecette()).toBe('error'));
    expect(facade.erreurRecette()?.status).toBe(404);

    facade.select(Number.NaN);
    expect(facade.erreurRecette()?.status).toBe(404);
    expect(depot.lire).toHaveBeenCalledTimes(2);
  });

  it('save: POST without target, PUT with the version read; one request while one runs', async () => {
    const d = differee<Recette>();
    depot.creer.mockReturnValue(d.promesse);
    const premier = facade.save(saisie);
    expect(await facade.save(saisie)).toBeNull();
    expect(depot.creer).toHaveBeenCalledTimes(1);
    d.resoudre(recette);
    expect(await premier).toEqual(recette);
    expect(facade.statutEnregistrement()).toBe('success');

    depot.modifier.mockResolvedValue({ ...recette, version: 1 });
    await facade.save(saisie, { id: 7, version: 0 });
    expect(depot.modifier).toHaveBeenCalledWith(7, saisie, 0);
  });

  it('save: a failure keeps the error (409)', async () => {
    depot.modifier.mockRejectedValue(appError(409, 'version_perimee'));
    expect(await facade.save(saisie, { id: 7, version: 0 })).toBeNull();
    expect(facade.statutEnregistrement()).toBe('error');
    expect(facade.erreurEnregistrement()?.status).toBe(409);
  });

  it('remove: 204 and 404 both mean gone; 500 is a failure; one request while one runs', async () => {
    depot.lister.mockResolvedValue([{ id: 7, titre: 'A', portions: 4, modifieeLe: '' }]);
    facade.load();
    await vi.waitFor(() => expect(facade.liste()).toHaveLength(1));

    const d = differee<void>();
    depot.supprimer.mockReturnValueOnce(d.promesse);
    const premier = facade.remove(7);
    expect(await facade.remove(7)).toBe(false);
    d.resoudre();
    expect(await premier).toBe(true);
    expect(facade.liste()).toEqual([]);
    expect(depot.supprimer).toHaveBeenCalledTimes(1);

    depot.supprimer.mockRejectedValueOnce(appError(404, 'recette_introuvable'));
    expect(await facade.remove(8)).toBe(true);

    depot.supprimer.mockRejectedValueOnce(appError(500, 'erreur_interne'));
    expect(await facade.remove(9)).toBe(false);
    expect(facade.statutSuppression()).toBe('error');
  });

  it('a screen opening abandons a save still running: its outcome is ignored and blocks nothing', async () => {
    const ancienne = differee<Recette>();
    depot.creer.mockReturnValueOnce(ancienne.promesse).mockResolvedValueOnce({ ...recette, id: 8 });
    const premiere = facade.save(saisie);
    facade.reset();
    expect(await facade.save(saisie)).toEqual({ ...recette, id: 8 });
    ancienne.resoudre(recette);
    expect(await premiere).toBeNull();
    expect(facade.recette()?.id).toBe(8);
    expect(depot.creer).toHaveBeenCalledTimes(2);
  });

  it('a removal finishing after another recipe was opened leaves that screen alone', async () => {
    const d = differee<void>();
    depot.supprimer.mockReturnValueOnce(d.promesse);
    depot.lire.mockResolvedValue({ ...recette, id: 9 });
    const suppression = facade.remove(7);
    facade.select(9);
    d.resoudre();
    expect(await suppression).toBe(false);
    expect(facade.statutSuppression()).toBe('idle');
  });
});
