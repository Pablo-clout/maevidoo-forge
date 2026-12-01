// Local ESLint rules of the Maevidoo frontend, registered as plugin `maevidoo` in eslint.config.mjs.
//
// - `maevidoo/frontieres-zones`: an area imports only itself and the shared code; the shared code
//   imports no area (areas.json at the repository root, same functions as tools/areas-check.mjs).
// - `maevidoo/texte-en-dur`: no user-visible literal text in a template; every text comes from
//   public/i18n/fr.json through a Transloco key.
import { posix, relative, sep } from 'node:path';
import { estExcuse, estMontage, infraction, lireCarte, RACINE } from '../../tools/areas-check.mjs';


const carte = lireCarte(RACINE);
const versRacine = (absolu) => relative(RACINE, absolu).split(sep).join('/');

/** Aliases point into frontend/libs (shared code); only relative imports can reach an area. */
function cibleDe(fichier, specifiant) {
  if (specifiant.startsWith('@app/')) return 'frontend/libs/';
  if (!specifiant.startsWith('.')) return null;
  return posix.normalize(posix.join(posix.dirname(fichier), specifiant));
}

const frontieresZones = {
  meta: {
    type: 'problem',
    docs: { description: 'Une zone n’importe que son code et le partagé ; le partagé n’importe aucune zone.' },
    schema: [],
    messages: {
      frontiere:
        '{{raison}} : « {{importe}} ». Une zone n’importe jamais une autre zone : déplacez ce qui est commun dans le partagé (frontend/libs ou src/app/core), ou inscrivez l’exception dans areas.json → exceptions avec sa raison.',
    },
  },
  create(context) {
    const fichier = versRacine(context.filename);
    const verifier = (node) => {
      const importe = node.source?.value;
      if (typeof importe !== 'string') return;
      const cible = cibleDe(fichier, importe);
      if (!cible || estMontage(fichier, node.type === 'ImportExpression', importe, carte)) return;
      const raison = infraction(fichier, cible, carte);
      if (raison && !estExcuse(fichier, importe, carte)) {
        context.report({ node: node.source, messageId: 'frontiere', data: { raison, importe } });
      }
    };
    return {
      ImportDeclaration: verifier,
      ExportNamedDeclaration: verifier,
      ExportAllDeclaration: verifier,
      ImportExpression: verifier,
    };
  },
};

const LETTRE = /\p{L}/u;
/** Attributes whose value is read or heard by a person — native ones, and the text inputs of libs/ui-wrapper. */
const ATTRIBUTS_LUS = new Set([
  'aria-label', 'aria-description', 'aria-placeholder', 'aria-roledescription', 'aria-valuetext',
  'title', 'alt', 'placeholder', 'label', 'value',
  'libelle', 'titre', 'texte', 'libelleAnnuler', 'libelleConfirmer', 'nomAccessible',
]);

const texteEnDur = {
  meta: {
    type: 'problem',
    docs: { description: 'Aucun texte visible écrit dans un gabarit : une clé Transloco de public/i18n/fr.json.' },
    schema: [],
    messages: {
      texte:
        'Texte en dur dans le gabarit : « {{texte}} ». Ajoutez-le à public/i18n/fr.json et affichez-le par sa clé ({{ \'cle\' | transloco }}).',
    },
  },
  create(context) {
    const signaler = (node, texte) =>
      context.report({ loc: node.sourceSpan ? spanVersLoc(context, node.sourceSpan) : node.loc, messageId: 'texte', data: { texte: texte.trim().slice(0, 40) } });
    return {
      Text(node) {
        if (LETTRE.test(node.value)) signaler(node, node.value);
      },
      BoundText(node) {
        const chaines = node.value?.ast?.strings ?? [];
        const texte = chaines.join(' ');
        if (LETTRE.test(texte)) signaler(node, texte);
      },
      'Element > TextAttribute'(node) {
        if (ATTRIBUTS_LUS.has(node.name) && LETTRE.test(node.value)) signaler(node, node.value);
      },
    };
  },
};

function spanVersLoc(context, span) {
  const source = context.sourceCode;
  return { start: source.getLocFromIndex(span.start.offset), end: source.getLocFromIndex(span.end.offset) };
}

export const maevidoo = {
  meta: { name: 'maevidoo' },
  rules: { 'frontieres-zones': frontieresZones, 'texte-en-dur': texteEnDur },
};

