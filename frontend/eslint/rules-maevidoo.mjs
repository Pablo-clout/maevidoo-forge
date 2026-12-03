// Local ESLint rules of the Maevidoo frontend, registered as plugin `maevidoo` in eslint.config.mjs.
//
// - `maevidoo/borders-zones`: an area imports only itself and the shared code; the shared code
//   imports no area (areas.json at the repository root, same functions as tools/areas-check.mjs).
// - `maevidoo/no-hardcoded-text`: no user-visible literal text in a template; every text comes from
//   public/i18n/fr.json through a Transloco key.
import { posix, relative, sep } from 'node:path';
import { isExcused, isMount, breach, readCard, Root } from '../../tools/areas-check.mjs';


const card = readCard(Root);
const versRoot = (absolute) => relative(Root, absolute).split(sep).join('/');

/** Aliases point into frontend/libs (shared code); only relative imports can reach an area. */
function targetOf(file, specifier) {
  if (specifier.startsWith('@app/')) return 'frontend/libs/';
  if (!specifier.startsWith('.')) return null;
  return posix.normalize(posix.join(posix.dirname(file), specifier));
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
      const target = targetOf(file, imports);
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

const LETTER = /\p{L}/u;
/** Attributes whose value is read or heard by a person — native ones, and the text inputs of libs/ui-wrapper. */
const READ_ATTRIBUTES = new Set([
  'aria-label', 'aria-description', 'aria-placeholder', 'aria-roledescription', 'aria-valuetext',
  'title', 'alt', 'placeholder', 'label', 'value',
  'label', 'title', 'text', 'labelCancel', 'labelConfirm', 'labelClose', 'accessibleName',
  'valueText', 'decreaseLabel', 'increaseLabel',
]);

const noHardcodedText = {
  meta: {
    type: 'problem',
    docs: { description: 'No visible text written in a template: a Transloco key from public/i18n/fr.json.' },
    schema: [],
    messages: {
      text:
        'Hardcoded text in the template: « {{text}} ». Add it to public/i18n/fr.json and show it by its key ({{ \'key\' | transloco }}).',
    },
  },
  create(context) {
    const report = (node, text) =>
      context.report({ loc: node.sourceSpan ? spanVersLoc(context, node.sourceSpan) : node.loc, messageId: 'text', data: { text: text.trim().slice(0, 40) } });
    return {
      Text(node) {
        if (LETTER.test(node.value)) report(node, node.value);
      },
      BoundText(node) {
        const parts = node.value?.ast?.strings ?? [];
        const text = parts.join(' ');
        if (LETTER.test(text)) report(node, text);
      },
      'Element > TextAttribute'(node) {
        if (READ_ATTRIBUTES.has(node.name) && LETTER.test(node.value)) report(node, node.value);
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

