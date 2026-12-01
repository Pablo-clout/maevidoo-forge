#!/usr/bin/env node
// Checks the area map (areas.json at the repository root) against the code.
//
//   node tools/areas-check.mjs                 every file of frontend/src, frontend/libs, backend/src
//                                              belongs to exactly one area or to the shared code, no
//                                              import crosses a border unless the register excuses it,
//                                              and every exception still excuses something → exit 0
//   node tools/areas-check.mjs --changed <base> the areas a change since <base> reaches, one per line
//                                              (shared code reaches every area)
//
// Node built-in modules only: the repository root has no package.json.
// The frontend ESLint rule `zones/frontieres` imports the functions below, so the border is drawn
// by one piece of code for both.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, posix, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Repository root (this file lives in <root>/tools/). */
export const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Folders whose every file must belong to an area or to the shared code (AC-9). */
export const RACINES_CONTROLEES = ['frontend/src', 'frontend/libs', 'backend/src'];

/** Shared code is written `PARTAGE` where an area name is expected. */
export const PARTAGE = 'partage';

/**
 * Reads areas.json.
 * @param {string} [racine]
 * @returns {{ zones: Record<string, { statut: string, chemins: string[] }>, partage: string[],
 *   exceptions: { fichier: string, importe: string, pourquoi: string }[] }}
 */
export function lireCarte(racine = RACINE) {
  return JSON.parse(readFileSync(join(racine, 'areas.json'), 'utf8'));
}

/**
 * Tests a repository-relative path against one path of the map. Dialect: a trailing `/` = every path
 * that starts with it; `*` stays inside one segment; otherwise the exact path.
 * @param {string} chemin path of the map
 * @param {string} fichier repository-relative path, `/` separators
 */
export function correspond(chemin, fichier) {
  if (chemin.endsWith('/')) return fichier.startsWith(chemin);
  if (!chemin.includes('*')) return fichier === chemin;
  const regex = chemin
    .split('*')
    .map((morceau) => morceau.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('[^/]*');
  return new RegExp(`^${regex}$`).test(fichier);
}

/**
 * Every owner of a path: area names and/or PARTAGE. One owner is the healthy case.
 * @param {string} fichier repository-relative path
 * @param {ReturnType<typeof lireCarte>} carte
 * @returns {string[]}
 */
export function proprietaires(fichier, carte) {
  const trouves = Object.entries(carte.zones)
    .filter(([, zone]) => zone.chemins.some((chemin) => correspond(chemin, fichier)))
    .map(([nom]) => nom);
  if (carte.partage.some((chemin) => correspond(chemin, fichier))) trouves.push(PARTAGE);
  return trouves;
}

/**
 * Whether an import from `fichier` to `cible` crosses a border: an area importing another area,
 * or the shared code importing an area. Paths without an owner are outside the map: never a breach.
 * @returns {string | null} the reason, or null
 */
export function infraction(fichier, cible, carte) {
  const [de] = proprietaires(fichier, carte);
  const [vers] = proprietaires(cible, carte);
  if (!de || !vers || vers === PARTAGE || de === vers) return null;
  return de === PARTAGE
    ? `le partagé importe la zone « ${vers} »`
    : `la zone « ${de} » importe la zone « ${vers} »`;
}

/**
 * The app's route table mounts each area with a lazy `import()` (`loadChildren`): the one place the
 * shared code names an area. Only a dynamic import, only in this file, and only of the area's own
 * route file `./<zone>/<zone>.routes` for a zone of the map; anything else from it into an area
 * (a store, a repository, a static import) is still a breach. Mounts are counted in the report.
 */
export const TABLE_DES_ROUTES = 'frontend/src/app/app.routes.ts';

/** Whether an import is the lazy mount of an area by the route table. */
export function estMontage(fichier, dynamique, importe, carte) {
  if (!dynamique || fichier !== TABLE_DES_ROUTES) return false;
  const m = /^\.\/([^/]+)\/([^/]+)\.routes$/.exec(importe);
  return !!m && m[1] === m[2] && Object.hasOwn(carte.zones, m[1]);
}

/** Whether the register excuses this import (`importe` = the specifier as written). */
export function estExcuse(fichier, importe, carte) {
  return carte.exceptions.some((e) => e.fichier === fichier && e.importe === importe);
}

/** @param {string} p */
const enPosix = (p) => p.split(sep).join('/');

function* parcourir(dossier) {
  for (const entree of readdirSync(dossier, { withFileTypes: true })) {
    const chemin = join(dossier, entree.name);
    if (entree.isDirectory()) yield* parcourir(chemin);
    else if (entree.isFile()) yield chemin;
  }
}

/** Repository-relative paths of every file under the controlled roots that exist. */
export function fichiersControles(racine = RACINE) {
  return RACINES_CONTROLEES.filter((r) => existsSync(join(racine, r)))
    .flatMap((r) => [...parcourir(join(racine, r))])
    .map((f) => enPosix(relative(racine, f)))
    .sort();
}

// group 1: `import(` when dynamic; group 2: the specifier
const IMPORT_TS = /(?:\bfrom\s*|\bimport\s*(\()?\s*)['"]([^'"]+)['"]/g;
const IMPORT_JAVA = /^\s*import\s+(?:static\s+)?(app\.maevidoo\.[\w.]+?)(\.\*)?\s*;/gm;

function aliasFrontend(racine) {
  const chemin = join(racine, 'frontend', 'tsconfig.json');
  if (!existsSync(chemin)) return {};
  const texte = readFileSync(chemin, 'utf8').replace(/^\s*\/\*[\s\S]*?\*\/\s*/gm, '');
  return JSON.parse(texte).compilerOptions?.paths ?? {};
}

/**
 * The repository-relative target of an import, or null when it leaves the repository's code
 * (a package, a JDK class).
 */
function resoudre(fichier, specifiant, alias) {
  if (fichier.endsWith('.java')) {
    const classe = specifiant.split('.');
    // a static import names a member: drop segments after the last one that starts with a capital;
    // none at all = a package (wildcard import)
    const derniere = classe.findLastIndex((s) => /^[A-Z]/.test(s));
    const segments = derniere >= 0 ? classe.slice(0, derniere + 1) : classe;
    return `backend/src/main/java/${segments.join('/')}${derniere >= 0 ? '.java' : '/'}`;
  }
  if (specifiant.startsWith('.')) return posix.normalize(posix.join(posix.dirname(fichier), specifiant));
  if (alias[specifiant]) return posix.normalize(posix.join('frontend', alias[specifiant][0]));
  return null;
}

/**
 * Every import that crosses a border, with whether the register excuses it; the route table's mounts
 * of areas are collected apart in `montages` (when given).
 */
export function importsFrontaliers(racine = RACINE, carte = lireCarte(racine), montages = []) {
  const alias = aliasFrontend(racine);
  const trouves = [];
  for (const fichier of fichiersControles(racine)) {
    const java = fichier.endsWith('.java');
    if (!java && !/\.(ts|mjs|js)$/.test(fichier)) continue;
    const texte = readFileSync(join(racine, fichier), 'utf8');
    const motif = java ? IMPORT_JAVA : IMPORT_TS;
    for (const m of texte.matchAll(motif)) {
      const importe = java ? m[1] + (m[2] ?? '') : m[2];
      if (!java && estMontage(fichier, m[1] === '(', importe, carte)) {
        montages.push({ fichier, importe });
        continue;
      }
      let cible = resoudre(fichier, java ? m[1] : importe, alias);
      if (!cible) continue;
      if (java && !existsSync(join(racine, cible))) cible = cible.replace('/src/main/', '/src/test/');
      const raison = infraction(fichier, cible, carte);
      if (raison) trouves.push({ fichier, importe, raison, excuse: estExcuse(fichier, importe, carte) });
    }
  }
  return trouves;
}

/** The full check. @returns {{ ok: boolean, lignes: string[] }} */
export function verifier(racine = RACINE) {
  const carte = lireCarte(racine);
  const lignes = [];
  const fichiers = fichiersControles(racine);
  for (const fichier of fichiers) {
    const qui = proprietaires(fichier, carte);
    if (qui.length === 0) lignes.push(`sans zone : ${fichier}`);
    else if (qui.length > 1) lignes.push(`plusieurs zones (${qui.join(', ')}) : ${fichier}`);
  }
  const montages = [];
  const frontaliers = importsFrontaliers(racine, carte, montages);
  for (const f of frontaliers.filter((f) => !f.excuse)) {
    lignes.push(`import entre zones : ${f.fichier} → ${f.importe} (${f.raison}) — à retirer, ou à inscrire dans areas.json → exceptions avec sa raison`);
  }
  for (const e of carte.exceptions) {
    if (!frontaliers.some((f) => f.fichier === e.fichier && f.importe === e.importe)) {
      lignes.push(`exception qui n'excuse plus rien : ${e.fichier} → ${e.importe} — à retirer de areas.json`);
    }
  }
  const ok = lignes.length === 0;
  const excuses = frontaliers.filter((f) => f.excuse).length;
  lignes.push(
    `${ok ? 'OK' : 'ÉCHEC'} — ${fichiers.length} fichiers sous ${RACINES_CONTROLEES.join(', ')} ; ` +
      `imports entre zones excusés : ${excuses} / exceptions au registre : ${carte.exceptions.length} ; ` +
      `montages de zone par ${TABLE_DES_ROUTES} : ${montages.length}`,
  );
  return { ok, lignes };
}

/**
 * Areas reached by the change between <base> and the working tree (committed, staged, unstaged and
 * untracked). Shared code — or a frontend/backend file outside the map (configuration) — reaches all.
 */
export function zonesTouchees(base, racine = RACINE) {
  const git = (...args) =>
    execFileSync('git', args, { cwd: racine, encoding: 'utf8' }).split('\n').filter(Boolean);
  const fichiers = new Set([...git('diff', '--name-only', base), ...git('ls-files', '--others', '--exclude-standard')]);
  const carte = lireCarte(racine);
  const toutes = Object.keys(carte.zones);
  const zones = new Set();
  for (const fichier of fichiers) {
    const qui = proprietaires(fichier, carte);
    const configuration = qui.length === 0 && /^(frontend|backend)\//.test(fichier);
    if (qui.includes(PARTAGE) || configuration || fichier === 'areas.json') toutes.forEach((z) => zones.add(z));
    qui.filter((z) => z !== PARTAGE).forEach((z) => zones.add(z));
  }
  return [...zones].sort();
}

function principal(args) {
  const i = args.indexOf('--changed');
  if (i >= 0) {
    const base = args[i + 1];
    if (!base) {
      console.error('usage : node tools/areas-check.mjs --changed <base>');
      return 2;
    }
    zonesTouchees(base).forEach((z) => console.log(z));
    return 0;
  }
  const { ok, lignes } = verifier();
  (ok ? console.log : console.error)(lignes.join('\n'));
  return ok ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(principal(process.argv.slice(2)));
}
