import { Page, Route } from '@playwright/test';

// In-browser simulation of `/api/recettes`, after the contract of
// epics/planned/recettes/T01/task.md § Shared shapes (statuses, bodies, error codes).

interface Recette {
  id: number;
  titre: string;
  portions: number;
  ingredients: { quantite: number | null; unite: string | null; nom: string }[];
  etapes: { texte: string }[];
  version: number;
  creeeLe: string;
  modifieeLe: string;
}

const PROBLEME = 'application/problem+json';

/** Installs the simulated API on `page`; returns its store, to look at or change from the test. */
export async function simulerApi(page: Page, depart: Recette[] = []) {
  const recettes = new Map<number, Recette>(depart.map((r) => [r.id, r]));
  let suivant = Math.max(0, ...depart.map((r) => r.id)) + 1;
  const requetes: string[] = [];
  const maintenant = () => new Date().toISOString();
  const erreur = (route: Route, status: number, code: string) =>
    route.fulfill({ status, contentType: PROBLEME, body: JSON.stringify({ type: 'about:blank', title: code, status, code }) });

  await page.route('**/api/recettes**', async (route) => {
    const requete = route.request();
    const chemin = new URL(requete.url()).pathname;
    const methode = requete.method();
    requetes.push(`${methode} ${chemin}`);
    const brut = /^\/api\/recettes\/([^/]+)$/.exec(chemin)?.[1];
    const id = brut !== undefined && /^\d+$/.test(brut) ? Number(brut) : null;

    if (chemin === '/api/recettes' && methode === 'GET') {
      const liste = [...recettes.values()]
        .sort((a, b) => a.titre.localeCompare(b.titre, 'fr', { sensitivity: 'base' }))
        .map(({ id, titre, portions, modifieeLe }) => ({ id, titre, portions, modifieeLe }));
      return route.fulfill({ json: liste });
    }
    if (chemin === '/api/recettes' && methode === 'POST') {
      const saisie = requete.postDataJSON();
      const recette: Recette = { ...saisie, id: suivant++, version: 0, creeeLe: maintenant(), modifieeLe: maintenant() };
      recettes.set(recette.id, recette);
      return route.fulfill({ status: 201, json: recette, headers: { Location: `/api/recettes/${recette.id}` } });
    }
    const existante = brut !== undefined && id !== null ? recettes.get(id) : undefined;
    if (!existante) return erreur(route, 404, 'recette_introuvable');
    if (methode === 'GET') return route.fulfill({ json: existante });
    if (methode === 'PUT') {
      const { titre, portions, ingredients, etapes, version } = requete.postDataJSON();
      if (version !== existante.version) return erreur(route, 409, 'version_perimee');
      const modifiee = { ...existante, titre, portions, ingredients, etapes, version: version + 1, modifieeLe: maintenant() };
      recettes.set(existante.id, modifiee);
      return route.fulfill({ json: modifiee });
    }
    if (methode === 'DELETE') {
      recettes.delete(existante.id);
      return route.fulfill({ status: 204, body: '' });
    }
    return erreur(route, 400, 'requete_illisible');
  });

  return { recettes, requetes };
}
