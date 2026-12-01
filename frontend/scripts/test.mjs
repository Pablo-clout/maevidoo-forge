// Runs `ng test` with the arguments it is given (`npm test -- --include='src/app/<zone>/**'`).
// Why a wrapper, for the area test command (`forge/project.md` → areas.test, task recipes/T02 AC-9):
// - `ng test --include='src/app/<zone>/**'` takes every file under the folder for a test file, not
//   only the specs: a folder pattern is narrowed here to the specs it holds (`…/**/*.spec.ts`);
// - `ng test` stops with "No tests found matching…" when an --include matches no spec, and an area
//   that has no spec yet must pass.
// Everything else — the run, its output, its exit code — is Angular's own.
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ng = join(root, 'node_modules', '.bin', 'ng');
const None_TEST = 'No tests found matching';

// A folder pattern (`src/app/x/` followed by two stars, or `src/app/x/`) becomes its specs; a pattern naming files is kept.
function toSpecs(reason) {
  if (/\.[cm]?[jt]s$/.test(reason)) return reason;
  const folder = reason.replace(/\/+$/, '').replace(/\/\*\*$/, '');
  return `${folder}/**/*.spec.ts`;
}

const args = process.argv.slice(2).map((arg, i, all) => {
  if (arg.startsWith('--include=')) return `--include=${toSpecs(arg.slice('--include='.length))}`;
  if (all[i - 1] === '--include') return toSpecs(arg);
  return arg;
});

const child = spawn(ng, ['test', ...args], {
  cwd: root,
  stdio: ['inherit', 'pipe', 'pipe'],
});

let exit = '';
for (const [flux, to] of [
  [child.stdout, process.stdout],
  [child.stderr, process.stderr],
]) {
  flux.on('data', (morceau) => {
    exit += morceau;
    to.write(morceau);
  });
}

child.on('close', (code) => {
  const filter = process.argv.some((arg) => arg.startsWith('--include'));
  if (code !== 0 && filter && exit.includes(None_TEST)) {
    console.log('\nNo spec file matches the filter: nothing to run, no failure.');
    process.exit(0);
  }
  process.exit(code ?? 1);
});
