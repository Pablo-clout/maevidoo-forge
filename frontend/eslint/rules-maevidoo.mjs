// Local ESLint rules of the Maevidoo frontend, registered as plugin `maevidoo` in eslint.config.mjs.
//
// - `maevidoo/borders-zones`: an area imports only itself and the shared code; the shared code
//   imports no area (areas.json at the repository root, same functions as tools/areas-check.mjs).
// - `maevidoo/no-hardcoded-text`: no user-visible literal text in a template; every text comes from
//   public/i18n/en.json through a Transloco key.
import { posix, relative, sep } from 'node:path';
import { isExcused, isMount, breach, readCard, Root } from '../../tools/areas-check.mjs';


const card = readCard(Root);
const versRoot = (absolu) => relative(Root, absolu).split(sep).join('/');

/** Aliases point into frontend/libs (shared code); only relative imports can reach an area. */
function cibleDe(file, specifiant) {
  if (specifiant.startsWith('@app/')) return 'frontend/libs/';
  if (!specifiant.startsWith('.')) return null;
  return posix.normalize(posix.join(posix.dirname(file), specifiant));
}

const bordersZones = {
  meta: {
    type: 'problem',
    docs: { description: 'A zone imports only its own code and the shared code; the shared code imports no zone.' },
    schema: [],
    messages: {
      border:
        '{{reason}}: « {{imports}} ». A zone never imports another zone: move what is common into the shared code (frontend/libs or src/app/core), or list the exception in areas.json → exceptions with its reason.',
    },
  },
  create(context) {
    const file = versRoot(context.filename);
    const check = (node) => {
      const imports = node.source?.value;
      if (typeof imports !== 'string') return;
      const target = cibleDe(file, imports);
      if (!target || isMount(file, node.type === 'ImportExpression', imports, card)) return;
      const reason = breach(file, target, card);
      if (reason && !isExcused(file, imports, card)) {
        context.report({ node: node.source, messageId: 'border', data: { reason, imports } });
      }
    };
    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
    };
  },
};

const Letter = /\p{L}/u;
/** Attributes whose value is read or heard by a person — native ones, and the text inputs of libs/ui-wrapper. */
const ATTRIBUTS_LUS = new Set([
  'aria-label', 'aria-description', 'aria-placeholder', 'aria-roledescription', 'aria-valuetext',
  'title', 'alt', 'placeholder', 'label', 'value',
  'label', 'title', 'text', 'labelCancel', 'labelConfirm', 'accessibleName',
]);

const noHardcodedText = {
  meta: {
    type: 'problem',
    docs: { description: 'No visible text written in a template: a Transloco key from public/i18n/en.json.' },
    schema: [],
    messages: {
      text:
        'Hardcoded text in the template: « {{text}} ». Add it to public/i18n/en.json and show it by its key ({{ \'key\' | transloco }}).',
    },
  },
  create(context) {
    const signaler = (node, text) =>
      context.report({ loc: node.sourceSpan ? spanVersLoc(context, node.sourceSpan) : node.loc, messageId: 'text', data: { text: text.trim().slice(0, 40) } });
    return {
      Text(node) {
        if (Letter.test(node.value)) signaler(node, node.value);
      },
      BoundText(node) {
        const chaines = node.value?.ast?.strings ?? [];
        const text = chaines.join(' ');
        if (Letter.test(text)) signaler(node, text);
      },
      'Element > TextAttribute'(node) {
        if (ATTRIBUTS_LUS.has(node.name) && Letter.test(node.value)) signaler(node, node.value);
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
  rules: { 'borders-zones': bordersZones, 'no-hardcoded-text': noHardcodedText },
};

