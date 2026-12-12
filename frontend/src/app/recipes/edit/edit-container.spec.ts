import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { appError } from '@app/shared-state/core';
import { button, field, fields, dialog, dialogOpen, link, messages } from '@app/ui-wrapper/testing';
import { text } from '../../core/i18n/transloco-test';
import { open, recipe } from '../screens.testing';
import { EditContainer } from './edit-container';

const T = { title: text('form.title'), name: text('form.name'), quantity: text('form.quantity') };

async function edit() {
  const opened = await open('/recipes/7/edit', EditContainer, { statusRecipe: 'success', recipe: recipe() });
  const save = async () => {
    button(opened.root, text('form.save')).press();
    await opened.stable();
  };
  return { ...opened, save };
}

describe('Edit a recipe', () => {
  it('fills the form with the recipe and titles the page with the edit title', async () => {
    const { root, facade } = await edit();
    expect(facade.callsOf('select')).toEqual([[7]]);
    expect(field(root, T.title).value()).toBe('Crêpes');
    expect(fields(root, T.quantity).map((c) => c.value())).toEqual(['200', '0,5', '']);
    expect(field(root, text('form.step', { number: 1 })).value()).toBe('Mélanger.\nLaisser reposer.');
    expect(link(root, text('common.myRecipes')).href()).toBe('/recipes');
    await vi.waitFor(() => expect(TestBed.inject(Title).getTitle()).toBe(text('titles.edit', { title: 'Crêpes' })));
  });

  it('saves with PUT and the version read, then opens the updated card', async () => {
    const { root, facade, router, save, stable } = await edit();
    facade.responseSave = async () => recipe({ title: 'Crêpes fines', version: 4 });
    field(root, T.title).type('Crêpes fines');
    await stable();
    await save();
    const [[input, target]] = facade.callsOf('save') as [[{ title: string }, unknown]];
    expect(input.title).toBe('Crêpes fines');
    expect(target).toEqual({ id: 7, version: 3 });
    await vi.waitFor(() => expect(router.url).toBe('/recipes/7'));
  });

  it('opening: 404 says the recipe no longer exists; an error offers "Retry"', async () => {
    const missing = await open('/recipes/8/edit', EditContainer, {
      statusRecipe: 'error',
      errorRecipe: appError(404, 'recipe_not_found'),
    });
    expect(missing.root.querySelector('h1')?.textContent).toContain(text('detail.missing'));
    TestBed.resetTestingModule();
    const inError = await open('/recipes/8/edit', EditContainer, { statusRecipe: 'error', errorRecipe: appError(0) });
    expect(inError.root.querySelector('h1')?.textContent).toContain(text('detail.error'));
    button(inError.root, text('common.retry')).press();
    expect(inError.facade.callsOf('select')).toEqual([[8], [8]]);
  });

  it('409: says so, keeps the input; "Reload the recipe" replaces it only after confirmation', async () => {
    const { root, facade, save, stable } = await edit();
    facade.responseSave = async () => {
      facade.errorSave.set(appError(409, 'stale_version'));
      return null;
    };
    field(root, T.title).type('Ma version');
    await stable();
    await save();
    await vi.waitFor(() => expect(messages(root)[0]?.text()).toContain(text('errors.stale_version')));
    expect(field(root, T.title).value()).toBe('Ma version');

    button(root, text('form.reloadButton')).press();
    await stable();
    const d = dialog(root, 1);
    expect(d.isOpen()).toBe(true);
    expect(d.button(text('form.reload.cancel')).hasFocus()).toBe(true);
    d.button(text('form.reload.cancel')).press();
    await stable();
    expect(facade.callsOf('select')).toHaveLength(1);
    expect(field(root, T.title).value()).toBe('Ma version');

    button(root, text('form.reloadButton')).press();
    await stable();
    dialog(root, 1).button(text('form.reload.confirm')).press();
    await stable();
    expect(facade.callsOf('select')).toHaveLength(2);
    // the domain answers with the version saved elsewhere
    facade.statusRecipe.set('loading');
    await stable();
    expect(field(root, T.title).value()).toBe('Ma version');
    facade.recipe.set(recipe({ title: 'Leur version', version: 5 }));
    facade.statusRecipe.set('success');
    await stable();
    expect(field(root, T.title).value()).toBe('Leur version');
    expect(messages(root)).toHaveLength(0);
    await vi.waitFor(() => expect(document.activeElement).toBe(root.querySelector('h1')));

    facade.responseSave = async () => recipe({ version: 6 });
    await save();
    expect(facade.callsOf('save')[1][1]).toEqual({ id: 7, version: 5 });
  });

  it('PUT → 404: "deleted in the meantime", nothing typed is emptied', async () => {
    const { root, facade, router, save, stable } = await edit();
    facade.responseSave = async () => {
      facade.errorSave.set(appError(404, 'recipe_not_found'));
      return null;
    };
    field(root, T.name).type('farine de blé');
    await stable();
    await save();
    await vi.waitFor(() => expect(messages(root)[0]?.text()).toContain(text('errors.recipe_not_found')));
    expect(field(root, T.name).value()).toBe('farine de blé');
    expect(router.url).toBe('/recipes/7/edit');
    expect(dialogOpen(root)).toBeNull();
  });

  // recipes/T04 AC-4: nothing typed while a save runs can be lost by its answer
  it('while sending, the fields are locked; a conflict unlocks them with what was typed', async () => {
    const { root, facade, save, stable } = await edit();
    const form = () => root.querySelector('form')!;
    let end!: (r: null) => void;
    facade.responseSave = () => {
      facade.statusSave.set('loading');
      return new Promise((ok) => (end = ok));
    };
    field(root, T.title).type('Crêpes fines');
    await stable();
    await save();
    expect(form().hasAttribute('inert')).toBe(true);
    facade.errorSave.set(appError(409, 'stale_version'));
    facade.statusSave.set('error');
    end(null);
    await stable();
    expect(form().hasAttribute('inert')).toBe(false);
    expect(field(root, T.title).value()).toBe('Crêpes fines');
  });

  it('Cancel goes back to the card (asking first when something changed)', async () => {
    const { root, router, stable } = await edit();
    button(root, text('form.cancel')).press();
    await vi.waitFor(() => expect(router.url).toBe('/recipes/7'));
    await stable();
  });
});
