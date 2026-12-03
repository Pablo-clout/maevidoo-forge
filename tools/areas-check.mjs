#!/usr/bin/env node
// Checks the area map (areas.json at the repository root) against the code.
//
//   node tools/areas-check.mjs                 every file of frontend/src, frontend/libs, backend/src
//                                              belongs to exactly one area or to the shared code, no
//                                              import crosses a border unless the register excused it,
//                                              and every exception still excused something → exit 0
//   node tools/areas-check.mjs --changed <base> the areas a change since <base> reaches, one per line
//                                              (shared code reaches every area)
//
// Node built-in modules only: the repository root has no package.json.
// The frontend ESLint rule `zones/borders` imports the functions below, so the border is drawn
// by one piece of code for both.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, posix, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Repository root (this file lives in <root>/tools/). */
export const Root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Folders whose every file must belong to an area or to the shared code (AC-9). */
export const CONTROLLED_ROOTS = ['frontend/src', 'frontend/libs', 'backend/src'];

/** Shared code is written `Shared` where an area name is expected. */
export const Shared = 'shared';

/**
 * Reads areas.json.
 * @param {string} [root]
 * @returns {{ zones: Record<string, { status: string, paths: string[] }>, shared: string[],
 *   exceptions: { file: string, imports: string, pourquoi: string }[] }}
 */
export function readCard(root = Root) {
  return JSON.parse(readFileSync(join(root, 'areas.json'), 'utf8'));
}

/**
 * Tests a repository-relative path against one path of the map. Dialect: a trailing `/` = every path
 * that starts with it; `*` stays inside one segment; otherwise the exact path.
 * @param {string} path path of the map
 * @param {string} file repository-relative path, `/` separators
 */
export function matches(path, file) {
  if (path.endsWith('/')) return file.startsWith(path);
  if (!path.includes('*')) return file === path;
  const regex = path
    .split('*')
    .map((morceau) => morceau.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('[^/]*');
  return new RegExp(`^${regex}$`).test(file);
}

/**
 * Every owner of a path: area names and/or Shared. One owner is the healthy case.
 * @param {string} file repository-relative path
 * @param {ReturnType<typeof readCard>} card
 * @returns {string[]}
 */
export function owners(file, card) {
  const found = Object.entries(card.zones)
    .filter(([, zone]) => zone.paths.some((path) => matches(path, file)))
    .map(([name]) => name);
  if (card.shared.some((path) => matches(path, file))) found.push(Shared);
  return found;
}

/**
 * Whether an import from `file` to `target` crosses a border: an area importing another area,
 * or the shared code importing an area. Paths without an owner are outside the map: never a breach.
 * @returns {string | null} the reason, or null
 */
export function breach(file, target, card) {
  const [from] = owners(file, card);
  const [to] = owners(target, card);
  if (!from || !to || to === Shared || from === to) return null;
  return from === Shared
    ? `the shared code imports the zone « ${to} »`
    : `the zone « ${from} » imports the zone « ${to} »`;
}

/**
 * The app's route table mounts each area with a lazy `import()` (`loadChildren`): the one place the
 * shared code names an area. Only a dynamic import, only in this file, and only of the area's own
 * route file `./<zone>/<zone>.routes` for a zone of the map; anything else from it into an area
 * (a store, a repository, a static import) is still a breach. Mounts are counted in the report.
 */
export const ROUTES_TABLE = 'frontend/src/app/app.routes.ts';

/** Whether an import is the lazy mount of an area by the route table. */
export function isMount(file, dynamic, imports, card) {
  if (!dynamic || file !== ROUTES_TABLE) return false;
  const m = /^\.\/([^/]+)\/([^/]+)\.routes$/.exec(imports);
  return !!m && m[1] === m[2] && Object.hasOwn(card.zones, m[1]);
}

/** Whether the register excused this import (`imports` = the specifier as written). */
export function isExcused(file, imports, card) {
  return card.exceptions.some((e) => e.file === file && e.imports === imports);
}

/** @param {string} p */
const enPosix = (p) => p.split(sep).join('/');

function* browse(folder) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) yield* browse(path);
    else if (entry.isFile()) yield path;
  }
}

/** Repository-relative paths of every file under the controlled roots that exist. */
export function filesChecked(root = Root) {
  return CONTROLLED_ROOTS.filter((r) => existsSync(join(root, r)))
    .flatMap((r) => [...browse(join(root, r))])
    .map((f) => enPosix(relative(root, f)))
    .sort();
}

// group 1: `import(` when dynamic; group 2: the specifier
const IMPORT_TS = /(?:\bfrom\s*|\bimport\s*(\()?\s*)['"]([^'"]+)['"]/g;
const IMPORT_JAVA = /^\s*import\s+(?:static\s+)?(app\.maevidoo\.[\w.]+?)(\.\*)?\s*;/gm;

function aliasFrontend(root) {
  const path = join(root, 'frontend', 'tsconfig.json');
  if (!existsSync(path)) return {};
  const text = readFileSync(path, 'utf8').replace(/^\s*\/\*[\s\S]*?\*\/\s*/gm, '');
  return JSON.parse(text).compilerOptions?.paths ?? {};
}

/**
 * The repository-relative target of an import, or null when it leaves the repository's code
 * (a package, a JDK class).
 */
function resolve(file, specifiant, alias) {
  if (file.endsWith('.java')) {
    const classe = specifiant.split('.');
    // a static import names a member: drop segments after the last one that starts with a capital;
    // none at all = a package (wildcard import)
    const last = classe.findLastIndex((s) => /^[A-Z]/.test(s));
    const segments = last >= 0 ? classe.slice(0, last + 1) : classe;
    return `backend/src/main/java/${segments.join('/')}${last >= 0 ? '.java' : '/'}`;
  }
  if (specifiant.startsWith('.')) return posix.normalize(posix.join(posix.dirname(file), specifiant));
  if (alias[specifiant]) return posix.normalize(posix.join('frontend', alias[specifiant][0]));
  return null;
}

/**
 * Every import that crosses a border, with whether the register excused it; the route table's mounts
 * of areas are collected apart in `montages` (when given).
 */
export function importsFrontaliers(root = Root, card = readCard(root), montages = []) {
  const alias = aliasFrontend(root);
  const found = [];
  for (const file of filesChecked(root)) {
    const java = file.endsWith('.java');
    if (!java && !/\.(ts|mjs|js)$/.test(file)) continue;
    const text = readFileSync(join(root, file), 'utf8');
    const reason = java ? IMPORT_JAVA : IMPORT_TS;
    for (const m of text.matchAll(reason)) {
      const imports = java ? m[1] + (m[2] ?? '') : m[2];
      if (!java && isMount(file, m[1] === '(', imports, card)) {
        montages.push({ file, imports });
        continue;
      }
      let target = resolve(file, java ? m[1] : imports, alias);
      if (!target) continue;
      if (java && !existsSync(join(root, target))) target = target.replace('/src/main/', '/src/test/');
      const reason = breach(file, target, card);
      if (reason) found.push({ file, imports, reason, excused: isExcused(file, imports, card) });
    }
  }
  return found;
}

/** The full check. @returns {{ ok: boolean, lines: string[] }} */
export function check(root = Root) {
  const card = readCard(root);
  const lines = [];
  const files = filesChecked(root);
  for (const file of files) {
    const owning = owners(file, card);
    if (owning.length === 0) lines.push(`no zone: ${file}`);
    else if (owning.length > 1) lines.push(`several zones (${owning.join(', ')}): ${file}`);
  }
  const montages = [];
  const border = importsFrontaliers(root, card, montages);
  for (const f of border.filter((f) => !f.excused)) {
    lines.push(`import between zones: ${f.file} → ${f.imports} (${f.reason}) — to remove, or to list in areas.json → exceptions with its reason`);
  }
  for (const e of card.exceptions) {
    if (!border.some((f) => f.file === e.file && f.imports === e.imports)) {
      lines.push(`exception that excuses nothing any more: ${e.file} → ${e.imports} — to remove from areas.json`);
    }
  }
  const ok = lines.length === 0;
  const excused = border.filter((f) => f.excused).length;
  lines.push(
    `${ok ? 'OK' : 'FAILED'} — ${files.length} files under ${CONTROLLED_ROOTS.join(', ')}; ` +
      `imports between zones excused: ${excused} / exceptions in the register: ${card.exceptions.length}; ` +
      `zone mounts through ${ROUTES_TABLE}: ${montages.length}`,
  );
  return { ok, lines };
}

/**
 * Areas reached by the change between <base> and the working tree (committed, staged, unstaged and
 * untracked). Shared code — or a frontend/backend file outside the map (configuration) — reaches all.
 */
export function zonesTouchees(base, root = Root) {
  const git = (...args) =>
    execFileSync('git', args, { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
  const files = new Set([...git('diff', '--name-only', base), ...git('ls-files', '--others', '--exclude-standard')]);
  const card = readCard(root);
  const all = Object.keys(card.zones);
  const zones = new Set();
  for (const file of files) {
    const owning = owners(file, card);
    const configuration = owning.length === 0 && /^(frontend|backend)\//.test(file);
    if (owning.includes(Shared) || configuration || file === 'areas.json') all.forEach((z) => zones.add(z));
    owning.filter((z) => z !== Shared).forEach((z) => zones.add(z));
  }
  return [...zones].sort();
}

function main(args) {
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
  const { ok, lines } = check();
  (ok ? console.log : console.error)(lines.join('\n'));
  return ok ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.argv.slice(2)));
}
