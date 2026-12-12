import { appError } from '@app/shared-state/core';
import { DraftRecipe, ReadingFailure } from '../state/recipes';
import { aButton, button, chipsField, field, fields, dialogOpen, messages, selectField } from '@app/ui-wrapper/testing';
import { text } from '../../core/i18n/transloco-test';
import { open, recipe } from '../screens.testing';
import { NewContainer } from './new-container';

const T = {
  title: text('form.title'),
  servings: text('form.servings'),
  quantity: text('form.quantity'),
  unit: text('form.unit'),
  name: text('form.name'),
  step: (n: number) => text('form.step', { number: n }),
  save: text('form.save'),
  cancel: text('form.cancel'),
};

async function openNew() {
  const opened = await open('/recipes/new', NewContainer);
  const { root, stable } = opened;
  const fill = async (title = 'Crêpes', name = 'farine', step = 'Mélanger.') => {
    field(root, T.title).type(title);
    field(root, T.name).type(name);
    field(root, T.step(1)).type(step);
    await stable();
  };
  const save = async () => {
    button(root, T.save).press();
    await stable();
  };
  return { ...opened, fill, save };
}

describe('New recipe (form)', () => {
  it('opens with one empty ingredient row, one empty step row, 4 servings, the focus on the title', async () => {
    const { root } = await openNew();
    expect(root.querySelector('h1')?.textContent).toContain(text('form.titleNew'));
    expect(field(root, T.title).hasFocus()).toBe(true);
    expect(field(root, T.servings).value()).toBe('4');
    expect(field(root, T.servings).inputMode()).toBe('numeric');
    expect(fields(root, T.quantity)).toHaveLength(1);
    expect(field(root, T.quantity).inputMode()).toBe('decimal');
    expect(fields(root, T.name).map((c) => c.value())).toEqual(['']);
    expect(field(root, T.step(1)).isMultiline()).toBe(true);
    const category = selectField(root, text('form.category'));
    expect(category.value()).toBe('main');
    expect(category.options()).toEqual(
      ['starter', 'main', 'side', 'dessert', 'breakfast', 'drink', 'other'].map((c) => text(`categories.${c}`)),
    );
    expect(chipsField(root, text('form.tags')).chips()).toEqual([]);
    expect(chipsField(root, text('form.tags')).hint()).toBe(text('form.tagsHint'));
  });

  // AC-1
  it('tags as chips: existing ones suggested, a new one added with Enter or a comma, sent cleaned', async () => {
    const { root, facade, fill, save, stable } = await openNew();
    expect(facade.callsOf('suggestTags')).toEqual([['']]);
    await fill();
    selectField(root, text('form.category')).choose('dessert');
    let tags = chipsField(root, text('form.tags'));
    tags.control.focus();
    tags.type('ra');
    expect(facade.callsOf('suggestTags').at(-1)).toEqual(['ra']);
    facade.tagSuggestions.set([{ name: 'rapide', recipes: 4 }]);
    await stable();
    tags = chipsField(root, text('form.tags'));
    expect(tags.options()).toEqual([text('form.newTag', { tag: 'ra' }), 'rapide']);
    tags.pick('rapide');
    await stable();
    tags.type('  Été ');
    tags.key('Enter');
    await stable();
    tags.type('fait maison,');
    await stable();
    tags = chipsField(root, text('form.tags'));
    expect(tags.chips()).toEqual(['rapide', 'été', 'fait maison']);
    expect(tags.removeLabel('été')).toBe(text('form.removeTag', { tag: 'été' }));
    await save();
    expect(facade.callsOf('save')[0][0]).toMatchObject({ category: 'dessert', tags: ['rapide', 'été', 'fait maison'] });
  });

  // AC-2
  it('too many tags: the message under the field, focus in it, nothing sent', async () => {
    const { root, facade, fill, save, stable } = await openNew();
    await fill();
    const tags = chipsField(root, text('form.tags'));
    tags.type(Array.from({ length: 11 }, (_, i) => `t${i}`).join(',') + ',');
    await stable();
    await save();
    expect(facade.callsOf('save')).toEqual([]);
    const after = chipsField(root, text('form.tags'));
    expect(after.error()).toContain(text('errors.tags.list_too_long', { max: 10 }));
    expect(after.hasFocus()).toBe(true);
  });

  it('adding a row puts the focus in it; "Remove" names its row; removing moves the focus back', async () => {
    const { root, stable } = await openNew();
    button(root, text('form.addIngredient')).press();
    await stable();
    button(root, text('form.addIngredient')).press();
    await stable();
    expect(fields(root, T.quantity)).toHaveLength(3);
    expect(field(root, T.quantity, 2).hasFocus()).toBe(true);
    button(root, text('form.removeIngredient', { number: 3 })).press();
    await stable();
    expect(fields(root, T.quantity)).toHaveLength(2);
    expect(field(root, T.quantity, 1).hasFocus()).toBe(true);
    button(root, text('form.removeIngredient', { number: 1 })).press();
    await stable();
    expect(field(root, T.quantity, 0).hasFocus()).toBe(true);
    button(root, text('form.removeIngredient', { number: 1 })).press();
    await stable();
    expect(fields(root, T.quantity)).toHaveLength(0);
    expect(button(root, text('form.addIngredient')).hasFocus()).toBe(true);

    button(root, text('form.addStep')).press();
    await stable();
    expect(field(root, T.step(2)).hasFocus()).toBe(true);
    button(root, text('form.removeStep', { number: 2 })).press();
    await stable();
    expect(field(root, T.step(1)).hasFocus()).toBe(true);
  });

  it('Enter in a field does not save', async () => {
    const { root, facade, fill } = await openNew();
    await fill();
    field(root, T.name).key('Enter');
    expect(facade.callsOf('save')).toEqual([]);
  });

  it('a refused save shows each message under its field, tied to it, focus on the first', async () => {
    const { root, facade, save, stable } = await openNew();
    field(root, T.title).type('x'.repeat(121));
    field(root, T.servings).type('0');
    field(root, T.quantity).type('abc');
    await stable();
    await save();
    expect(facade.callsOf('save')).toEqual([]);
    const title = field(root, T.title);
    expect(title.error()).toContain(text('errors.too_long', { max: 120 }));
    expect(title.isInvalid()).toBe(true);
    expect(title.linkedError()).toBe(true);
    expect(title.hasFocus()).toBe(true);
    expect(field(root, T.servings).error()).toContain(text('errors.out_of_range', { min: 1, max: 100 }));
    expect(field(root, T.quantity).error()).toContain(text('errors.format', { example: '0,5' }));
    expect(field(root, T.name).error()).toContain(text('errors.required'));
    expect(root.textContent).toContain(text('errors.list_empty', { what: text('form.atLeast.step') }));
  });

  it('an empty form asks for one ingredient and one step under their lists', async () => {
    const { root, save, stable } = await openNew();
    field(root, T.title).type('Crêpes');
    await stable();
    await save();
    const lists = [...root.querySelectorAll('.error-list')].map((p) => p.textContent?.trim());
    expect(lists).toEqual([
      text('errors.list_empty', { what: text('form.atLeast.ingredient') }),
      text('errors.list_empty', { what: text('form.atLeast.step') }),
    ]);
    expect(document.activeElement).toBe(root.querySelector('.error-list'));
  });

  it('sends the trimmed recipe, "0,5" read as 0.5, empty rows ignored; then opens the card', async () => {
    const { root, facade, router, fill, save, stable } = await openNew();
    facade.responseSave = async () => recipe({ id: 12 });
    button(root, text('form.addIngredient')).press();
    await stable();
    await fill('  Crêpes  ', ' farine ');
    field(root, T.quantity).type('0,5');
    field(root, T.unit).type(' kg ');
    button(root, text('form.addStep')).press();
    await stable();
    await save();
    expect(facade.callsOf('save')).toEqual([
      [
        {
          title: 'Crêpes',
          servings: 4,
          category: 'main',
          ingredients: [{ quantity: 0.5, unit: 'kg', name: 'farine' }],
          steps: [{ text: 'Mélanger.' }],
          tags: [],
        },
      ],
    ]);
    await vi.waitFor(() => expect(router.url).toBe('/recipes/12'));
  });

  it('a 400 shows under the row the person sees, even after an ignored empty row', async () => {
    const { root, facade, fill, save, stable } = await openNew();
    facade.responseSave = async () => {
      facade.errorSave.set(appError(400, 'invalid_input', [{ field: 'ingredients[0].name', code: 'too_long' }]));
      return null;
    };
    // row 1 left empty, row 2 filled: the server's index 0 is the displayed row 2
    await fill();
    field(root, T.name).type('');
    button(root, text('form.addIngredient')).press();
    await stable();
    field(root, T.name, 1).type('farine');
    await stable();
    await save();
    await vi.waitFor(() => expect(field(root, T.name, 1).error()).toContain(text('errors.too_long', { max: 120 })));
    expect(field(root, T.name, 0).error()).toBeNull();
    expect(field(root, T.name, 1).hasFocus()).toBe(true);
    expect(messages(root)).toHaveLength(0);
  });

  it.each([
    ['the network', appError(0)],
    ['a 500', appError(500, 'internal_error')],
    ['a 502 in plain text from the proxy', appError(502)],
  ])('a save failing on %s keeps the form filled and says so; Save works again', async (_, error) => {
    const { root, facade, fill, save, stable } = await openNew();
    facade.responseSave = async () => {
      facade.errorSave.set(error);
      return null;
    };
    await fill();
    await save();
    await vi.waitFor(() => expect(messages(root).map((m) => m.text())).toEqual([text('errors.internal_error')]));
    expect(messages(root)[0].role()).toBe('alert');
    expect(field(root, T.title).value()).toBe('Crêpes');
    await save();
    expect(facade.callsOf('save')).toHaveLength(2);
    await stable();
  });

  it('while sending: "Saving…", and a second press sends nothing', async () => {
    const { root, facade, fill, save } = await openNew();
    facade.responseSave = () => {
      facade.statusSave.set('loading');
      return new Promise(() => undefined);
    };
    await fill();
    await save();
    const busy = button(root, text('form.saving'));
    expect(busy.isBusy()).toBe(true);
    busy.press();
    expect(facade.callsOf('save')).toHaveLength(1);
  });

  // recipes/T04 AC-4: nothing typed while a save runs can be lost by its answer
  it('while sending, the fields are locked; a refused save unlocks them, a saved one keeps them locked until the card opens', async () => {
    const { root, facade, router, fill, save, stable } = await openNew();
    const form = () => root.querySelector('form')!;
    expect(form().hasAttribute('inert')).toBe(false);
    let end!: (r: ReturnType<typeof recipe> | null) => void;
    facade.responseSave = () => {
      facade.statusSave.set('loading');
      return new Promise((ok) => (end = ok));
    };
    await fill();
    await save();
    expect(form().hasAttribute('inert')).toBe(true);

    // refused: the form is editable again, with what was typed
    facade.errorSave.set(appError(500, 'internal_error'));
    facade.statusSave.set('error');
    end(null);
    await stable();
    expect(form().hasAttribute('inert')).toBe(false);
    expect(field(root, T.title).value()).toBe('Crêpes');

    // saved: still locked while the card is being opened, and leaving no longer asks
    const opening = vi.spyOn(router, 'navigate').mockReturnValue(new Promise(() => undefined));
    await save();
    facade.statusSave.set('success');
    end(recipe({ id: 12 }));
    await vi.waitFor(() => expect(opening).toHaveBeenCalledWith(['/recipes', 12], { replaceUrl: true }));
    await stable();
    expect(form().hasAttribute('inert')).toBe(true);
  });

  it('leaving with changes asks first (focus on "Stay"); Stay and Escape stay, Leave leaves', async () => {
    const { root, router, screen, stable } = await openNew();
    expect(screen.hasChanges()).toBe(false);
    field(root, T.title).type('Crêpes');
    await stable();
    expect(screen.hasChanges()).toBe(true);

    let navigation = router.navigateByUrl('/elsewhere');
    await vi.waitFor(() => expect(dialogOpen(root)).not.toBeNull());
    const d = dialogOpen(root)!;
    expect(d.title()).toBe(text('form.exit.title'));
    expect(d.text()).toBe(text('form.exit.text'));
    expect(d.button(text('form.exit.stay')).hasFocus()).toBe(true);
    d.button(text('form.exit.stay')).press();
    expect(await navigation).toBe(false);
    await stable();

    navigation = router.navigateByUrl('/elsewhere');
    await vi.waitFor(() => expect(dialogOpen(root)).not.toBeNull());
    dialogOpen(root)!.escape();
    expect(await navigation).toBe(false);
    expect(field(root, T.title).value()).toBe('Crêpes');
    await stable();

    button(root, text('form.cancel')).press();
    await vi.waitFor(() => expect(dialogOpen(root)).not.toBeNull());
    dialogOpen(root)!.button(text('form.exit.leave')).press();
    await vi.waitFor(() => expect(router.url).toBe('/recipes'));
  });

  it('closing or reloading the tab with changes raises the browser alert', async () => {
    const { root, stable } = await openNew();
    const before = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(before);
    expect(before.defaultPrevented).toBe(false);
    field(root, T.title).type('Crêpes');
    await stable();
    const after = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(after);
    expect(after.defaultPrevented).toBe(true);
  });

  it('opening the form abandons an earlier save (reset)', async () => {
    const { facade } = await openNew();
    expect(facade.callsOf('reset')).toHaveLength(1);
  });

  // recipes/T05 AC-4: leaving while a save runs never leaves a recipe created without a word
  it('while a save runs « Annuler » is unavailable; leaving waits for the save, then opens the recipe created', async () => {
    const { root, facade, router, fill, save } = await openNew();
    let end!: (r: ReturnType<typeof recipe> | null) => void;
    facade.responseSave = () => {
      facade.statusSave.set('loading');
      return new Promise((ok) => (end = ok));
    };
    await fill();
    await save();
    expect(button(root, T.cancel).isDisabled()).toBe(true);

    // back button or a link while it runs: no question yet, the save is waited for
    const exit = router.navigateByUrl('/elsewhere');
    // one turn of the event loop: the guard has run (a navigation waits, so the fixture is never stable)
    await new Promise((turn) => setTimeout(turn));
    expect(dialogOpen(root)).toBeNull();
    facade.statusSave.set('success');
    end(recipe({ id: 12 }));
    expect(await exit).toBe(false);
    await vi.waitFor(() => expect(router.url).toBe('/recipes/12'));
  });

  it('leaving while a save runs that then is refused (4xx) asks « Quitter sans enregistrer ? » as usual', async () => {
    const { root, facade, router, fill, save } = await openNew();
    let end!: (r: ReturnType<typeof recipe> | null) => void;
    facade.responseSave = () => {
      facade.statusSave.set('loading');
      return new Promise((ok) => (end = ok));
    };
    await fill();
    await save();
    const exit = router.navigateByUrl('/elsewhere');
    // one turn of the event loop: the guard has run (a navigation waits, so the fixture is never stable)
    await new Promise((turn) => setTimeout(turn));
    expect(dialogOpen(root)).toBeNull();
    facade.errorSave.set(appError(400, 'invalid_input'));
    facade.statusSave.set('error');
    end(null);
    await vi.waitFor(() => expect(dialogOpen(root)).not.toBeNull());
    expect(dialogOpen(root)!.title()).toBe(text('form.exit.title'));
    expect(dialogOpen(root)!.text()).toBe(text('form.exit.text'));
    expect(button(root, T.cancel).isDisabled()).toBe(false);
    dialogOpen(root)!.button(text('form.exit.leave')).press();
    expect(await exit).toBe(true);
    expect(router.url).toBe('/elsewhere');
  });

  // recipes/T05 mend R2: an outcome nobody knows (no answer, a timeout, a server error) is said when leaving
  it.each([
    ['no answer or a timeout', appError(0)],
    ['a server error', appError(504)],
    ['an answer the app could not read', appError(500, 'malformed_answer')],
  ])('leaving after a save whose outcome is unknown (%s) says the recipe may already be saved', async (_, error) => {
    const { root, facade, router, fill, save, stable } = await openNew();
    let end!: (r: ReturnType<typeof recipe> | null) => void;
    facade.responseSave = () => {
      facade.statusSave.set('loading');
      return new Promise((ok) => (end = ok));
    };
    await fill();
    await save();
    // back while it runs: the save is waited for, then the question says what may have happened
    const exit = router.navigateByUrl('/elsewhere');
    await new Promise((turn) => setTimeout(turn));
    facade.errorSave.set(error);
    facade.statusSave.set('error');
    end(null);
    await vi.waitFor(() => expect(dialogOpen(root)).not.toBeNull());
    expect(dialogOpen(root)!.title()).toBe(text('form.exit.maybeSaved.title'));
    expect(dialogOpen(root)!.text()).toBe(text('form.exit.maybeSaved.text'));
    dialogOpen(root)!.button(text('form.exit.stay')).press();
    expect(await exit).toBe(false);
    await stable();
    expect(dialogOpen(root)).toBeNull();

    // « Annuler » afterwards says it too
    button(root, T.cancel).press();
    await vi.waitFor(() => expect(dialogOpen(root)?.title()).toBe(text('form.exit.maybeSaved.title')));
    dialogOpen(root)!.button(text('form.exit.leave')).press();
    await vi.waitFor(() => expect(router.url).toBe('/recipes'));
  });

  // recipes/T05 AC-2
  it('a field error goes as soon as that field is changed; the others stay until the next save', async () => {
    const { root, save, stable } = await openNew();
    field(root, T.title).type('x'.repeat(121));
    field(root, T.servings).type('0');
    field(root, T.quantity).type('abc');
    await stable();
    await save();
    expect(field(root, T.title).error()).toContain(text('errors.too_long', { max: 120 }));
    field(root, T.title).type('Crêpes');
    await stable();
    expect(field(root, T.title).error()).toBeNull();
    expect(field(root, T.title).isInvalid()).toBe(false);
    expect(field(root, T.servings).error()).toContain(text('errors.out_of_range', { min: 1, max: 100 }));
    expect(field(root, T.name).error()).toContain(text('errors.required'));
    expect(root.textContent).toContain(text('errors.list_empty', { what: text('form.atLeast.step') }));

    // a row's field, and a list error: each goes with its own change
    field(root, T.name).type('farine');
    await stable();
    expect(field(root, T.name).error()).toBeNull();
    expect(field(root, T.quantity).error()).toContain(text('errors.format', { example: '0,5' }));
    field(root, T.step(1)).type('Mélanger.');
    await stable();
    expect(root.textContent).not.toContain(text('errors.list_empty', { what: text('form.atLeast.step') }));
    expect(field(root, T.servings).error()).not.toBeNull();
  });

  // recipes/T05 AC-10 (and AC-2 for a server error)
  it('server errors on a tag, the tags and the category show on their field, and go when it changes', async () => {
    const { root, facade, fill, save, stable } = await openNew();
    facade.responseSave = async () => {
      facade.errorSave.set(
        appError(400, 'invalid_input', [
          { field: 'tags[1]', code: 'too_long' },
          { field: 'category', code: 'format' },
        ]),
      );
      return null;
    };
    await fill();
    chipsField(root, text('form.tags')).type('court,각각각,');
    await stable();
    await save();
    await vi.waitFor(() => expect(chipsField(root, text('form.tags')).error()).toContain(text('errors.tags.entry_too_long')));
    expect(chipsField(root, text('form.tags')).error()).not.toContain('30');
    expect(selectField(root, text('form.category')).error()).toContain(text('errors.category.format'));
    expect(messages(root)).toHaveLength(0);

    chipsField(root, text('form.tags')).remove('각각각');
    await stable();
    expect(chipsField(root, text('form.tags')).error()).toBeNull();
    expect(selectField(root, text('form.category')).error()).toContain(text('errors.category.format'));
  });

  // recipes/T05 AC-7
  it('a name or a unit holding a control character (pasted) is refused before sending, with its own text', async () => {
    const { root, facade, fill, save, stable } = await openNew();
    await fill('Crêpes', 'sel\u0007');
    field(root, T.unit).type('g\u0000');
    await stable();
    await save();
    expect(facade.callsOf('save')).toEqual([]);
    expect(field(root, T.name).error()).toContain(text('errors.text.format'));
    expect(field(root, T.unit).error()).toContain(text('errors.text.format'));
    expect(field(root, T.name).hasFocus()).toBe(false);
    expect(field(root, T.unit).hasFocus()).toBe(true);
  });
});

const fileInput = (root: Element) => root.querySelector<HTMLInputElement>('app-import-photo-view input[type="file"]')!;

/** Chooses `file` in the phone's picker (what the browser does once the person picked it). */
function choose(root: Element, file: File): void {
  const input = fileInput(root);
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new Event('change'));
}

/** A draft as the facade gives it after a reading. */
const readDraft: DraftRecipe = {
  title: 'Tarte aux pommes',
  servings: '6',
  category: 'dessert',
  ingredients: [
    { quantity: '0,5', unit: 'kg', name: 'pommes' },
    { quantity: '', unit: '', name: 'sel' },
  ],
  steps: ['Éplucher.', 'Cuire.'],
  tags: ['automne'],
};

describe('New recipe: import from a photo', () => {
  const IMPORT = text('form.import.action');
  const photo = new File(['jpeg'], 'IMG_0001.jpg', { type: 'image/jpeg' });

  /** A reading the test ends by hand; the mock's status follows it as the real facade's does. */
  function pendingReading(facade: Awaited<ReturnType<typeof openNew>>['facade']) {
    let end!: (draft: DraftRecipe | null, failure?: ReadingFailure) => void;
    facade.responseReading = () => {
      facade.statusReading.set('loading');
      facade.failureReading.set(null);
      return new Promise((ok) => {
        end = (draft, failure) => {
          facade.statusReading.set(draft ? 'success' : failure ? 'error' : 'idle');
          facade.failureReading.set(failure ?? null);
          ok(draft);
        };
      });
    };
    return { end: (draft: DraftRecipe | null, failure?: ReadingFailure) => end(draft, failure) };
  }

  // AC-1
  it('« Importer depuis une photo » opens the phone picker: camera or gallery, any image', async () => {
    const { root } = await openNew();
    const input = fileInput(root);
    expect(input.accept).toBe('image/*');
    expect(input.hasAttribute('capture')).toBe(false);
    expect(input.hidden).toBe(true);
    const picker = vi.spyOn(input, 'click').mockImplementation(() => undefined);
    button(root, IMPORT).press();
    expect(picker).toHaveBeenCalledTimes(1);
    expect(root.textContent).toContain(text('form.import.hint'));
  });

  // AC-2, AC-3
  it('reading: announced, action busy, form inert; then filled, « vérifiez » said, focus on the title', async () => {
    const { root, facade, stable } = await openNew();
    const reading = pendingReading(facade);
    choose(root, photo);
    await stable();
    expect(facade.callsOf('readPhoto')).toEqual([[photo]]);
    const waiting = messages(root);
    expect(waiting.map((m) => m.text())).toEqual([expect.stringContaining(text('form.import.reading'))]);
    expect(waiting[0].role()).toBe('status');
    expect(button(root, IMPORT).isBusy()).toBe(true);
    expect(root.querySelector('form')!.hasAttribute('inert')).toBe(true);
    // review F1f: the bar is seen and announced unavailable — never a live-looking « Enregistrer »
    expect(root.querySelector('ui-bar-actions')!.hasAttribute('inert')).toBe(false);
    expect(button(root, T.save).isDisabled()).toBe(true);
    expect(button(root, T.cancel).isDisabled()).toBe(true);

    reading.end(readDraft);
    await stable();
    await vi.waitFor(() => expect(field(root, T.title).value()).toBe('Tarte aux pommes'));
    expect(root.querySelector('form')!.hasAttribute('inert')).toBe(false);
    expect(button(root, T.save).isDisabled()).toBe(false);
    expect(button(root, T.cancel).isDisabled()).toBe(false);
    expect(field(root, T.servings).value()).toBe('6');
    expect(selectField(root, text('form.category')).value()).toBe('dessert');
    expect(fields(root, T.quantity).map((f) => f.value())).toEqual(['0,5', '']);
    expect(fields(root, T.unit).map((f) => f.value())).toEqual(['kg', '']);
    expect(fields(root, T.name).map((f) => f.value())).toEqual(['pommes', 'sel']);
    expect([field(root, T.step(1)).value(), field(root, T.step(2)).value()]).toEqual(['Éplucher.', 'Cuire.']);
    expect(chipsField(root, text('form.tags')).chips()).toEqual(['automne']);
    const done = messages(root);
    expect(done.map((m) => m.text())).toEqual([text('form.import.read')]);
    expect(done[0].role()).toBe('status');
    await vi.waitFor(() => expect(field(root, T.title).hasFocus()).toBe(true));
  });

  // AC-3 (end of the journey): the form read is saved as any typed one
  it('a form filled by a photo is saved as typed: Enregistrer sends it', async () => {
    const { root, facade, router, stable } = await openNew();
    facade.responseReading = async () => readDraft;
    facade.responseSave = async () => recipe({ id: 21 });
    choose(root, photo);
    await vi.waitFor(() => expect(field(root, T.title).value()).toBe('Tarte aux pommes'));
    await stable();
    button(root, T.save).press();
    await stable();
    expect(facade.callsOf('save')[0][0]).toEqual({
      title: 'Tarte aux pommes', servings: 6, category: 'dessert',
      ingredients: [{ quantity: 0.5, unit: 'kg', name: 'pommes' }, { quantity: null, unit: null, name: 'sel' }],
      steps: [{ text: 'Éplucher.' }, { text: 'Cuire.' }], tags: ['automne'],
    });
    await vi.waitFor(() => expect(router.url).toBe('/recipes/21'));
  });

  // AC-2
  it('« Annuler la lecture » stops the wait: the form stays as it was, the focus goes back to the action', async () => {
    const { root, facade, router, stable } = await openNew();
    const reading = pendingReading(facade);
    choose(root, photo);
    await stable();
    const cancel = button(root, text('form.import.cancelName'));
    // review F1f: the reading's cancel is not the bar's « Annuler » (which leaves the screen)
    expect(cancel.text()).toBe('Annuler la lecture');
    expect(cancel.text()).not.toBe(text('form.cancel'));
    // the bar's actions are ignored while reading: nothing saved, the screen not left
    button(root, T.save).press();
    button(root, T.cancel).press();
    await stable();
    expect(facade.callsOf('save')).toHaveLength(0);
    expect(router.url).toBe('/recipes/new');
    cancel.press();
    expect(facade.callsOf('cancelReading')).toHaveLength(1);
    // the real facade resolves null and goes back to idle
    reading.end(null);
    await stable();
    expect(messages(root)).toHaveLength(0);
    expect(aButton(root, text('form.import.cancelName'))).toBe(false);
    expect(field(root, T.title).value()).toBe('');
    expect(root.querySelector('form')!.hasAttribute('inert')).toBe(false);
    expect(button(root, IMPORT).hasFocus()).toBe(true);
  });

  // AC-4
  it('a form filled by a photo counts as modified: leaving asks « Quitter sans enregistrer ? »', async () => {
    const { root, facade, router, screen, stable } = await openNew();
    facade.responseReading = async () => readDraft;
    choose(root, photo);
    await vi.waitFor(() => expect(field(root, T.title).value()).toBe('Tarte aux pommes'));
    await stable();
    expect(screen.hasChanges()).toBe(true);
    const navigation = router.navigateByUrl('/elsewhere');
    await vi.waitFor(() => expect(dialogOpen(root)?.title()).toBe(text('form.exit.title')));
    dialogOpen(root)!.button(text('form.exit.stay')).press();
    expect(await navigation).toBe(false);
  });

  // AC-5
  it('with a typing already there: asks to replace it before the picker; « Garder ma saisie » keeps it', async () => {
    const { root, facade, stable } = await openNew();
    field(root, T.title).type('Ma tarte');
    await stable();
    const picker = vi.spyOn(fileInput(root), 'click').mockImplementation(() => undefined);
    button(root, IMPORT).press();
    await stable();
    let d = dialogOpen(root)!;
    expect(d.title()).toBe(text('form.import.replace.title'));
    expect(d.text()).toBe(text('form.import.replace.text'));
    expect(d.button(text('form.import.replace.keep')).hasFocus()).toBe(true);
    expect(picker).not.toHaveBeenCalled();
    d.button(text('form.import.replace.keep')).press();
    await stable();
    expect(dialogOpen(root)).toBeNull();
    expect(picker).not.toHaveBeenCalled();
    expect(field(root, T.title).value()).toBe('Ma tarte');

    button(root, IMPORT).press();
    await stable();
    d = dialogOpen(root)!;
    d.button(text('form.import.replace.confirm')).press();
    expect(picker).toHaveBeenCalledTimes(1);
    await stable();
    expect(dialogOpen(root)).toBeNull();
    // nothing replaced until a photo is read
    expect(field(root, T.title).value()).toBe('Ma tarte');
    facade.responseReading = async () => readDraft;
    choose(root, photo);
    await vi.waitFor(() => expect(field(root, T.title).value()).toBe('Tarte aux pommes'));
  });

  // AC-6
  it.each([
    ['unreadable', text('form.import.failure.unreadable')],
    ['format', text('form.import.failure.format')],
    ['tooLarge', text('form.import.failure.tooLarge', { size: 5 })],
    ['noRecipe', text('form.import.failure.noRecipe')],
    ['unavailable', text('form.import.failure.unavailable')],
    ['failed', text('form.import.failure.failed')],
  ] as const)('a failure « %s » says its text as an alert; the form is intact; the action is focused', async (failure, said) => {
    const { root, facade, stable } = await openNew();
    field(root, T.title).type('Ma tarte');
    await stable();
    const reading = pendingReading(facade);
    choose(root, photo);
    await stable();
    reading.end(null, failure);
    await stable();
    const shown = messages(root);
    expect(shown.map((m) => m.text())).toEqual([said]);
    expect(shown[0].role()).toBe('alert');
    expect(field(root, T.title).value()).toBe('Ma tarte');
    expect(button(root, IMPORT).hasFocus()).toBe(true);
  });

  // import-photo/T03 AC-8: Ollama failed → « Lire avec Claude à la place ? »
  describe('Ollama failed: Claude is offered', () => {
    const ACCEPT = text('form.import.claude.accept');
    const DECLINE = text('form.import.claude.declineName');

    async function ollamaFailed(failure: ReadingFailure = 'failed') {
      const opened = await openNew();
      const { root, facade, stable } = opened;
      field(root, T.title).type('Ma tarte');
      await stable();
      const reading = pendingReading(facade);
      choose(root, photo);
      await stable();
      facade.offerClaude.set(true);
      reading.end(null, failure);
      await stable();
      return opened;
    }

    it.each(['noRecipe', 'unavailable', 'failed'] as const)(
      'after « %s »: the failure, then the question and where the photo goes, as one alert; the form intact',
      async (failure) => {
        const { root } = await ollamaFailed(failure);
        const shown = messages(root);
        expect(shown).toHaveLength(1);
        expect(shown[0].role()).toBe('alert');
        // Ollama « not configured » is said as the reading on the PC: the import itself still works with Claude
        expect(shown[0].text()).toContain(text('form.import.failure.' + (failure === 'unavailable' ? 'ollamaUnavailable' : failure)));
        expect(shown[0].text()).toContain(text('form.import.claude.question'));
        expect(shown[0].text()).toContain(text('form.import.claude.notice'));
        expect(button(root, ACCEPT).text()).toBe(ACCEPT);
        expect(button(root, DECLINE).text()).toBe(text('form.import.claude.decline'));
        expect(field(root, T.title).value()).toBe('Ma tarte');
        expect(button(root, IMPORT).hasFocus()).toBe(true);
      },
    );

    it('the texts say what the owner asked: the question, Anthropic', () => {
      expect(text('form.import.claude.question')).toBe('Lire avec Claude à la place ?');
      expect(text('form.import.claude.notice')).toContain('Anthropic');
    });

    it('« Lire avec Claude »: read again, announced as a reading, then the form is filled as after any reading', async () => {
      const { root, facade, stable } = await ollamaFailed();
      let end!: (draft: DraftRecipe | null) => void;
      facade.responseClaude = () => {
        facade.statusReading.set('loading');
        facade.failureReading.set(null);
        facade.offerClaude.set(false);
        return new Promise((ok) => {
          end = (draft) => {
            facade.statusReading.set('success');
            ok(draft);
          };
        });
      };
      button(root, ACCEPT).press();
      await stable();
      expect(facade.callsOf('readWithClaude')).toHaveLength(1);
      expect(facade.callsOf('readPhoto')).toHaveLength(1);
      expect(messages(root).map((m) => m.text())).toEqual([expect.stringContaining(text('form.import.reading'))]);
      expect(aButton(root, ACCEPT)).toBe(false);
      expect(button(root, IMPORT).hasFocus()).toBe(true);
      end(readDraft);
      await vi.waitFor(() => expect(field(root, T.title).value()).toBe('Tarte aux pommes'));
      await stable();
      expect(field(root, T.title).hasFocus()).toBe(true);
      expect(messages(root).map((m) => m.text())).toEqual([text('form.import.read')]);
    });

    it('a failure of Claude shows the usual text and asks nothing more', async () => {
      const { root, facade, stable } = await ollamaFailed('noRecipe');
      facade.responseClaude = async () => {
        facade.offerClaude.set(false);
        facade.statusReading.set('error');
        facade.failureReading.set('unavailable');
        return null;
      };
      button(root, ACCEPT).press();
      await stable();
      expect(messages(root).map((m) => m.text())).toEqual([text('form.import.failure.unavailable')]);
      expect(aButton(root, ACCEPT)).toBe(false);
      expect(field(root, T.title).value()).toBe('Ma tarte');
      expect(button(root, IMPORT).hasFocus()).toBe(true);
    });

    it('« Non »: nothing sent, the question goes, the failure stays, the form intact, focus on the action', async () => {
      const { root, facade, stable } = await ollamaFailed();
      button(root, DECLINE).press();
      await stable();
      expect(facade.callsOf('declineClaude')).toHaveLength(1);
      expect(facade.callsOf('readWithClaude')).toHaveLength(0);
      expect(messages(root).map((m) => m.text())).toEqual([text('form.import.failure.failed')]);
      expect(aButton(root, ACCEPT)).toBe(false);
      expect(field(root, T.title).value()).toBe('Ma tarte');
      expect(button(root, IMPORT).hasFocus()).toBe(true);
    });

    // review F1w: « not configured » then « Lire avec Claude à la place ? » no longer contradict each other
    it('Ollama not configured (503): said as the reading on the PC, never as the whole import; kept after « Non »', async () => {
      const { root, facade, stable } = await ollamaFailed('unavailable');
      const said = messages(root)[0].text();
      expect(said).toContain("La lecture sur votre PC n'est pas configurée.");
      expect(said).not.toContain(text('form.import.failure.unavailable'));
      button(root, DECLINE).press();
      facade.offerClaude.set(false);
      await stable();
      expect(messages(root).map((m) => m.text())).toEqual([text('form.import.failure.ollamaUnavailable')]);
    });

  });

  it('the texts of the failures say what the contract asks', () => {
    expect(text('form.import.failure.unavailable')).toContain("L'import par photo n'est pas configuré");
    expect(text('form.import.failure.noRecipe')).toContain('Aucune recette lue sur cette photo');
    expect(text('form.import.failure.failed')).toContain('La lecture a échoué, réessayez');
  });

  it('while a save runs, the import is not offered (busy save, action disabled)', async () => {
    const { root, facade, stable } = await openNew();
    facade.statusSave.set('loading');
    await stable();
    expect(button(root, IMPORT).isDisabled()).toBe(true);
  });

  // AC-1 (from the list): the picture held by the facade is read as soon as the screen opens
  it('a picture chosen on the list is read when the screen opens, after the reset', async () => {
    const { facade } = await openNewWithHeld(photo);
    expect(facade.callsOf('readPhoto')).toEqual([[photo]]);
    const order = facade.calls.map((c) => c.intent).filter((i) => ['takePhotoToRead', 'reset', 'readPhoto'].includes(i));
    expect(order).toEqual(['takePhotoToRead', 'reset', 'readPhoto']);
  });

  it('leaving while reading stops the wait; its late answer fills nothing', async () => {
    const { root, facade, router, stable } = await openNew();
    const reading = pendingReading(facade);
    choose(root, photo);
    await stable();
    await router.navigateByUrl('/elsewhere');
    expect(facade.callsOf('cancelReading')).toHaveLength(1);
    reading.end(readDraft);
    await stable();
    expect(router.url).toBe('/elsewhere');
  });
});

/** Opens « New recipe » with a picture held by the facade (chosen on the list). */
function openNewWithHeld(file: File) {
  return open('/recipes/new', NewContainer, {}, (facade) => facade.holdPhotoToRead(file));
}
