import { appError } from '@app/shared-state/core';
import { button, chipsField, field, fields, dialog, dialogOpen, messages, selectField } from '@app/ui-wrapper/testing';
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
    const d = dialog(root);
    expect(d.title()).toBe(text('form.exit.title'));
    expect(d.text()).toBe(text('form.exit.text'));
    expect(d.button(text('form.exit.stay')).hasFocus()).toBe(true);
    d.button(text('form.exit.stay')).press();
    expect(await navigation).toBe(false);
    await stable();

    navigation = router.navigateByUrl('/elsewhere');
    await vi.waitFor(() => expect(dialogOpen(root)).not.toBeNull());
    dialog(root).escape();
    expect(await navigation).toBe(false);
    expect(field(root, T.title).value()).toBe('Crêpes');
    await stable();

    button(root, text('form.cancel')).press();
    await vi.waitFor(() => expect(dialogOpen(root)).not.toBeNull());
    dialog(root).button(text('form.exit.leave')).press();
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

  it('opening the form abandons an earlier save (reset), and a save finishing after leaving does nothing', async () => {
    const { root, facade, router, fill, save, stable } = await openNew();
    expect(facade.callsOf('reset')).toHaveLength(1);
    let end!: (r: ReturnType<typeof recipe>) => void;
    facade.responseSave = () => new Promise((ok) => (end = ok));
    await fill();
    await save();
    // the person leaves while the save runs ("Leave")
    const exit = router.navigateByUrl('/elsewhere');
    await vi.waitFor(() => expect(dialogOpen(root)).not.toBeNull());
    dialog(root).button(text('form.exit.leave')).press();
    expect(await exit).toBe(true);
    const navigation = vi.spyOn(router, 'navigate');
    end(recipe({ id: 12 }));
    await vi.waitFor(() => expect(facade.callsOf('save')).toHaveLength(1));
    await stable();
    expect(navigation).not.toHaveBeenCalled();
    expect(router.url).toBe('/elsewhere');
  });
});
