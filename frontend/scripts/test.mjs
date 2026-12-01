// Runs `ng test` with the arguments it is given (`npm test -- --include='src/app/<zone>/**'`).
// Why a wrapper, for the area test command (`forge/project.md` → areas.test, task recettes/T02 AC-9):
// - `ng test --include='src/app/<zone>/**'` takes every file under the folder for a test file, not
//   only the specs: a folder pattern is narrowed here to the specs it holds (`…/**/*.spec.ts`);
// - `ng test` stops with "No tests found matching…" when an --include matches no spec, and an area
//   that has no spec yet must pass.
// Everything else — the run, its output, its exit code — is Angular's own.
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const ng = join(racine, 'node_modules', '.bin', 'ng');
const AUCUN_TEST = 'No tests found matching';

// A folder pattern (`src/app/x/` followed by two stars, or `src/app/x/`) becomes its specs; a pattern naming files is kept.
function versSpecs(motif) {
  if (/\.[cm]?[jt]s$/.test(motif)) return motif;
  const dossier = motif.replace(/\/+$/, '').replace(/\/\*\*$/, '');
  return `${dossier}/**/*.spec.ts`;
}

const args = process.argv.slice(2).map((arg, i, tous) => {
  if (arg.startsWith('--include=')) return `--include=${versSpecs(arg.slice('--include='.length))}`;
  if (tous[i - 1] === '--include') return versSpecs(arg);
  return arg;
});

const enfant = spawn(ng, ['test', ...args], {
  cwd: racine,
  stdio: ['inherit', 'pipe', 'pipe'],
});

let sortie = '';
for (const [flux, vers] of [
  [enfant.stdout, process.stdout],
  [enfant.stderr, process.stderr],
]) {
  flux.on('data', (morceau) => {
    sortie += morceau;
    vers.write(morceau);
  });
}

enfant.on('close', (code) => {
  const filtre = process.argv.some((arg) => arg.startsWith('--include'));
  if (code !== 0 && filtre && sortie.includes(AUCUN_TEST)) {
    console.log('\nAucun fichier de spec ne correspond au filtre : rien à lancer, pas d’échec.');
    process.exit(0);
  }
  process.exit(code ?? 1);
});
