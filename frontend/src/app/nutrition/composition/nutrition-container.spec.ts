import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { appError } from '@app/shared-state/core';
import { aButton, button, field, link, loadingVisible, messages, panel, textsMessages } from '@app/ui-wrapper/testing';
import { text } from '../../core/i18n/transloco-test';
import { composition, nutrients, open, recipe } from '../screens.testing';
import { NutritionContainer } from './nutrition-container';

const loaded = { statusRecipe: 'success' as const, recipe: recipe(), statusComposition: 'success' as const, composition: composition() };
const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
/** A number as the screen writes it (the thousands space reads as a space once cleaned). */
const fr = (n: number, digits = 1) => clean(new Intl.NumberFormat('fr-FR', { maximumFractionDigits: digits }).format(n));
/** The values shown, as "label: value" lines. */
const values = (root: HTMLElement) =>
  [...root.querySelectorAll('dl.values .value')].map((row) => `${clean(row.querySelector('dt')?.textContent)}: ${clean(row.querySelector('dd')?.textContent)}`);
/** The ingredients shown: their line, the food, the weight. */
const ingredients = (root: HTMLElement) =>
  [...root.querySelectorAll('ul.ingredients li')].map((li) => [
    clean(li.querySelector('.ingredient__line')?.textContent),
    clean(li.querySelector('.ingredient__food')?.textContent),
    clean(li.querySelector('.ingredient__weight')?.textContent),
  ]);
const ingredientButton = (root: HTMLElement, rank: number) => {
  const host = root.querySelectorAll('ul.ingredients li')[rank];
  const element = host?.querySelector('button');
  if (!element) throw new Error(`No ingredient ${rank}`);
  return element;
};
const nutrient = (key: string) => text(`nutrition.nutrients.${key}`);
/** Grams as the screen writes them: always one decimal (S11). */
const g = (value: number) =>
  text('nutrition.units.g', { value: clean(new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value)) });

describe('Nutrition screen', () => {
  // AC-2
  it('opens the recipe of the address: the values of one serving, in the order of the label', async () => {
    const { facade, root } = await open('/nutrition/7', NutritionContainer, loaded);
    expect(facade.callsOf('select')).toEqual([[7]]);
    expect(clean(root.querySelector('h1')?.textContent)).toBe(text('nutrition.title'));
    expect(clean(root.querySelector('.recipe')?.textContent)).toBe(`Crêpes · ${text('common.servings.other', { number: 4 })}`);
    expect(clean(root.querySelector('#nutrition-values')?.textContent)).toBe(
      text('nutrition.valuesFor', { servings: text('common.servings.one', { number: 1 }) }),
    );
    expect(values(root)).toEqual([
      `${nutrient('energyKcal')}: ${text('nutrition.units.kcal', { value: '309' })}`,
      `${nutrient('carbohydrates')}: ${g(200)}`,
      `${nutrient('sugars')}: ${g(12.3)}`,
      `${nutrient('protein')}: ${g(10.1)}`,
      `${nutrient('fat')}: ${g(30.1)}`,
      `${nutrient('saturatedFat')}: ${g(10.2)}`,
      `${nutrient('fibre')}: ${g(2)} ${text('nutrition.incompleteMark')}(${text('nutrition.incompleteValue')})`,
      `${nutrient('salt')}: ${g(2.4)}`,
    ]);
    expect(link(root, text('nutrition.back')).href()).toBe('/recipes/7');
    expect(TestBed.inject(Title).getTitle()).toBe(text('titles.nutritionOf', { title: 'Crêpes' }));
    expect(document.activeElement).toBe(root.querySelector('h1'));
  });

  // AC-2
  it('"Per serving" / "Whole recipe": a toggle that changes the values shown', async () => {
    const { root, router, stable } = await open('/nutrition/7', NutritionContainer, loaded);
    const perServing = button(root, text('nutrition.perServing'));
    const whole = button(root, text('nutrition.whole'));
    expect(perServing.isPressed()).toBe(true);
    expect(whole.isPressed()).toBe(false);
    whole.press();
    await stable();
    expect(button(root, text('nutrition.whole')).isPressed()).toBe(true);
    expect(button(root, text('nutrition.perServing')).isPressed()).toBe(false);
    expect(values(root)[0]).toBe(`${nutrient('energyKcal')}: ${text('nutrition.units.kcal', { value: fr(1234, 0) })}`);
    expect(clean(root.querySelector('#nutrition-values')?.textContent)).toBe(
      text('nutrition.valuesFor', { servings: text('common.servings.other', { number: 4 }) }),
    );
    expect(root.querySelector('.note')).toBeNull(); // the whole recipe's values are all complete
    expect(router.url).toBe('/nutrition/7'); // not in the address
    button(root, text('nutrition.perServing')).press();
    await stable();
    expect(values(root)[0]).toContain('309');
  });

  // AC-3, AC-6
  it('under the values: the incomplete note, estimated and uncounted sentences, the source; then each ingredient', async () => {
    const { root } = await open('/nutrition/7', NutritionContainer, loaded);
    expect(clean(root.querySelector('.note')?.textContent)).toBe(`${text('nutrition.incompleteMark')} ${text('nutrition.incomplete')}`);
    expect(textsMessages(root)).toEqual([`${text('nutrition.estimated')}${text('nutrition.uncounted.other', { number: 2 })}`]);
    expect(clean(root.querySelector('.source')?.textContent)).toBe(text('nutrition.source'));
    expect(text('nutrition.source')).toContain('Anses. 2025. Table de composition nutritionnelle des aliments Ciqual');
    expect(ingredients(root)).toEqual([
      ['250 g farine', 'Farine de blé tendre ou froment T55', ''], // the line already says 250 g (S10)
      ['3 œufs', `Œuf, cru · ${text('nutrition.chosen')}`, clean(text('nutrition.weight.estimated', { grams: '150' }))],
      ['sel', 'Sel blanc alimentaire', text('nutrition.weight.noQuantity')], // a food, no quantity (flow #5)
      ['1 pincée poudre de perlimpinpin', text('nutrition.noFood'), text('nutrition.weight.uncounted')],
    ]);
    expect(text('nutrition.weight.estimated', { grams: '150' })).toBe('≈\u00a0150\u00a0g'); // never broken
    expect(text('nutrition.weight.uncounted')).toBe('non compté');
    expect(text('nutrition.weight.noQuantity')).toContain('quantité manquante');
    expect(g(200)).toBe('200,0 g');
  });

  // AC-3
  it('nothing estimated, one ingredient not counted, all complete: one sentence, no note', async () => {
    const all = composition({ estimated: false, uncounted: 1 });
    const { root } = await open('/nutrition/7', NutritionContainer, { ...loaded, composition: { ...all, perServing: all.total } });
    expect(textsMessages(root)).toEqual([text('nutrition.uncounted.one', { number: 1 })]);
    expect(root.querySelector('.note')).toBeNull();
    expect(root.textContent).not.toContain(text('nutrition.incompleteMark'));
  });

  // AC-4
  it('pressing an ingredient opens its food picker, searched at once with its name, focus in the field', async () => {
    const { facade, root, stable } = await open('/nutrition/7', NutritionContainer, loaded);
    ingredientButton(root, 0).focus();
    ingredientButton(root, 0).click();
    await stable();
    const p = panel(root);
    expect(p.isOpen()).toBe(true);
    expect(p.title()).toBe(text('nutrition.picker.title', { name: 'farine' }));
    expect(p.text()).toContain(text('nutrition.picker.current', { food: 'Farine de blé tendre ou froment T55' }));
    expect(facade.callsOf('search')).toEqual([[''], ['farine']]); // the foods of another ingredient dropped first (S3)
    const search = field(p.element, text('nutrition.picker.search'));
    expect(search.value()).toBe('farine');
    expect(search.kind()).toBe('search');
    await vi.waitFor(() => expect(search.hasFocus()).toBe(true));
    expect(aButton(p.element, text('nutrition.picker.automatic'))).toBe(false); // automatic match: nothing to undo

    search.type('farine de blé');
    await vi.waitFor(() => expect(facade.callsOf('search')).toEqual([[''], ['farine'], ['farine de blé']]));
  });

  // AC-4
  it('choosing a food saves it, closes the panel and gives the focus back to the ingredient', async () => {
    const { facade, root, stable } = await open('/nutrition/7', NutritionContainer, {
      ...loaded,
      statusFoods: 'success',
      foods: [
        { code: '9410', name: 'Farine de blé tendre ou froment T55' },
        { code: '9440', name: 'Farine de blé tendre ou froment T65' },
      ],
    });
    const opener = ingredientButton(root, 0);
    opener.focus();
    opener.click();
    await stable();
    const p = panel(root);
    expect(button(p.element, 'Farine de blé tendre ou froment T55').isPressed()).toBe(true);
    expect(button(p.element, 'Farine de blé tendre ou froment T65').isPressed()).toBe(false);
    button(p.element, 'Farine de blé tendre ou froment T65').press();
    await stable();
    expect(facade.callsOf('save')).toEqual([[{ ingredient: 'farine', foodCode: '9440' }]]);
    await vi.waitFor(() => expect(p.isOpen()).toBe(false));
    await stable();
    expect(document.activeElement).toBe(ingredientButton(root, 0));
  });

  // AC-4
  it('a chosen food offers "Back to the automatic choice": DELETE, then the panel closes', async () => {
    const { facade, root, stable } = await open('/nutrition/7', NutritionContainer, loaded);
    ingredientButton(root, 1).click();
    await stable();
    const p = panel(root);
    expect(p.title()).toBe(text('nutrition.picker.title', { name: 'œufs' }));
    button(p.element, text('nutrition.picker.automatic')).press();
    await stable();
    expect(facade.callsOf('remove')).toEqual([['œufs']]);
    await vi.waitFor(() => expect(p.isOpen()).toBe(false));
  });

  // AC-4
  it('Escape or "Close" shuts the panel without saving; the focus goes back to the ingredient', async () => {
    const { facade, root, stable } = await open('/nutrition/7', NutritionContainer, loaded);
    ingredientButton(root, 2).click();
    await stable();
    const p = panel(root);
    expect(p.close().name).toBe(text('nutrition.picker.close'));
    // Escape in the search field closes at once (a search field would first clear itself)
    field(p.element, text('nutrition.picker.search')).key('Escape');
    await stable();
    expect(p.isOpen()).toBe(false);
    ingredientButton(root, 2).click();
    await stable();
    p.escape();
    await stable();
    expect(p.isOpen()).toBe(false);
    await vi.waitFor(() => expect(document.activeElement).toBe(ingredientButton(root, 2)));
    ingredientButton(root, 2).click();
    await stable();
    p.close().press();
    await stable();
    expect(p.isOpen()).toBe(false);
    expect(facade.callsOf('save')).toEqual([]);
  });

  // AC-5
  it('a failed save keeps the panel open with what was typed, says so, and "Retry" sends it again', async () => {
    const { facade, root, stable } = await open('/nutrition/7', NutritionContainer, {
      ...loaded,
      statusFoods: 'success',
      foods: [{ code: '9440', name: 'Farine T65' }],
      choiceSucceeds: false,
    });
    ingredientButton(root, 0).click();
    await stable();
    const p = panel(root);
    button(p.element, 'Farine T65').press();
    await stable();
    expect(p.isOpen()).toBe(true);
    expect(messages(p.element).map((m) => [m.text(), m.role()])).toEqual([[text('nutrition.picker.saveError'), 'alert']]);
    expect(field(p.element, text('nutrition.picker.search')).value()).toBe('farine');
    facade.choiceSucceeds = true;
    button(p.element, text('common.retry')).press();
    await stable();
    expect(facade.callsOf('save')).toEqual([
      [{ ingredient: 'farine', foodCode: '9440' }],
      [{ ingredient: 'farine', foodCode: '9440' }],
    ]);
    await vi.waitFor(() => expect(p.isOpen()).toBe(false));
  });

  // AC-4, AC-5
  it('the picker says when it searches, finds nothing, fails (with "Retry"), or has nothing to search; it ignores presses while saving', async () => {
    const { facade, root, stable } = await open('/nutrition/7', NutritionContainer, { ...loaded, statusFoods: 'loading' });
    ingredientButton(root, 0).click();
    await stable();
    const p = panel(root);
    await vi.waitFor(() => expect(loadingVisible(p.element)).toBe(true));
    facade.statusFoods.set('success');
    await stable();
    expect(p.text()).toContain(text('nutrition.picker.empty'));
    facade.statusFoods.set('error');
    await stable();
    expect(textsMessages(p.element)).toEqual([text('nutrition.picker.searchError')]);
    button(p.element, text('common.retry')).press();
    expect(facade.callsOf('search').at(-1)).toEqual(['farine']);
    facade.statusFoods.set('idle');
    await stable();
    expect(p.text()).toContain(text('nutrition.picker.blank'));
    facade.foods.set([
      { code: '1', name: 'Farine T80' },
      { code: '2', name: 'Farine T110' },
    ]);
    facade.statusFoods.set('success');
    facade.save = (choice) => {
      facade.calls.push({ intent: 'save', args: [choice] });
      return new Promise<boolean>(() => undefined); // still being saved
    };
    await stable();
    button(p.element, 'Farine T80').press();
    await stable();
    const other = button(p.element, 'Farine T110');
    expect(other.isDisabled()).toBe(true);
    other.press();
    expect(facade.callsOf('save')).toEqual([[{ ingredient: 'farine', foodCode: '1' }]]);
  });

  // AC-5
  it('computing: a loading message; failing: a message and "Retry"; the values shown before stay', async () => {
    const { facade, root, stable } = await open('/nutrition/7', NutritionContainer, {
      ...loaded,
      composition: null,
      statusComposition: 'loading',
    });
    await vi.waitFor(() => expect(loadingVisible(root)).toBe(true));
    facade.statusComposition.set('error');
    facade.errorComposition.set(appError(0));
    await stable();
    expect(messages(root).map((m) => [m.text(), m.role()])).toEqual([[text('nutrition.computeError'), 'alert']]);
    expect(loadingVisible(root)).toBe(false);
    button(root, text('common.retry')).press();
    expect(facade.callsOf('load')).toEqual([[]]);
    facade.composition.set(composition());
    await stable();
    expect(textsMessages(root)[0]).toBe(text('nutrition.computeError'));
    expect(values(root)).toHaveLength(8); // nothing lost
  });

  // AC-5
  it('a recipe without an ingredient: a message, no values, nothing to press', async () => {
    const { root } = await open('/nutrition/7', NutritionContainer, {
      statusRecipe: 'success',
      recipe: recipe({ ingredients: [] }),
    });
    expect(textsMessages(root)).toEqual([text('nutrition.noIngredient')]);
    expect(root.querySelector('dl.values')).toBeNull();
    expect(loadingVisible(root)).toBe(false);
  });

  // AC-5
  it('404, or an id that is not a number: "recipe missing" and a link back to the list', async () => {
    const { facade, root } = await open('/nutrition/abc', NutritionContainer, {
      statusRecipe: 'error',
      errorRecipe: appError(404, 'recipe_not_found'),
    });
    expect(facade.callsOf('select')).toEqual([[Number.NaN]]);
    expect(clean(root.querySelector('h1')?.textContent)).toBe(text('nutrition.missing'));
    expect(link(root, text('nutrition.backToList')).href()).toBe('/recipes');
    expect(TestBed.inject(Title).getTitle()).toBe(text('titles.nutrition'));
  });

  // AC-5
  it('loading, then unreachable or 500: "Could not open the recipe." and "Retry"', async () => {
    const { facade, root, stable } = await open('/nutrition/7', NutritionContainer, { statusRecipe: 'loading' });
    await vi.waitFor(() => expect(loadingVisible(root)).toBe(true));
    expect(link(root, text('nutrition.back')).href()).toBe('/recipes/7');
    facade.statusRecipe.set('error');
    facade.errorRecipe.set(appError(500));
    await stable();
    expect(clean(root.querySelector('h1')?.textContent)).toBe(text('nutrition.error'));
    button(root, text('common.retry')).press();
    expect(facade.callsOf('select')).toEqual([[7], [7]]);
  });

  // S3, S4
  it('the food counted now is first and pressed; results of a search still running cannot be pressed', async () => {
    const { facade, root, stable } = await open('/nutrition/7', NutritionContainer, {
      ...loaded,
      statusFoods: 'success',
      foods: [
        { code: '9440', name: 'Farine T45' },
        { code: '9410', name: 'Farine de blé tendre ou froment T55' },
      ],
    });
    ingredientButton(root, 0).click();
    await stable();
    const p = panel(root);
    const names = () => [...p.element.querySelectorAll('ul.foods ui-button')].map((b) => clean(b.textContent));
    expect(names()).toEqual(['Farine de blé tendre ou froment T55', 'Farine T45']);
    expect(button(p.element, 'Farine de blé tendre ou froment T55').isPressed()).toBe(true);
    facade.foods.set([{ code: '9530', name: 'Farine de seigle' }]);
    facade.statusFoods.set('loading');
    await stable();
    expect(names()).toEqual(['Farine de blé tendre ou froment T55', 'Farine de seigle']);
    expect(p.element.querySelector('ul.foods')?.getAttribute('aria-busy')).toBe('true');
    expect(button(p.element, 'Farine de seigle').isDisabled()).toBe(true);
    button(p.element, 'Farine de seigle').press();
    expect(facade.callsOf('save')).toEqual([]);
    facade.statusFoods.set('error');
    await stable();
    expect(names()).toEqual(['Farine de blé tendre ou froment T55']); // still there after a failed search
    p.close().press();
    await stable();
    expect(facade.callsOf('search').at(-1)).toEqual(['']); // closing drops the foods
  });

  // S6
  it('saving: the tapped food is busy, the others refuse presses, "Saving…" is announced', async () => {
    const { facade, root, stable } = await open('/nutrition/7', NutritionContainer, {
      ...loaded,
      statusFoods: 'success',
      foods: [
        { code: '9440', name: 'Farine T45' },
        { code: '9530', name: 'Farine de seigle' },
      ],
    });
    let finish!: (done: boolean) => void;
    facade.save = (choice) => {
      facade.calls.push({ intent: 'save', args: [choice] });
      facade.statusChoice.set('loading');
      return new Promise<boolean>((ok) => (finish = ok));
    };
    ingredientButton(root, 0).click();
    await stable();
    const p = panel(root);
    const status = () => clean(p.element.querySelector('.picker__saving')?.textContent);
    expect(status()).toBe('');
    button(p.element, 'Farine T45').press();
    await stable();
    expect(button(p.element, 'Farine T45').isBusy()).toBe(true);
    expect(button(p.element, 'Farine de seigle').isDisabled()).toBe(true);
    expect(p.element.querySelector('.picker__saving')?.getAttribute('role')).toBe('status');
    expect(status()).toBe(text('nutrition.picker.saving'));
    facade.statusChoice.set('success');
    finish(true);
    await vi.waitFor(() => expect(p.isOpen()).toBe(false));
  });

  // S12
  it('"Retry" after a failed computation puts the focus on the heading, never on the page', async () => {
    const { facade, root, stable } = await open('/nutrition/7', NutritionContainer, {
      ...loaded,
      statusComposition: 'error',
      errorComposition: appError(500),
    });
    const retry = button(root, text('common.retry'));
    retry.element.focus();
    retry.press();
    facade.statusComposition.set('loading');
    await stable();
    await vi.waitFor(() => expect(document.activeElement).toBe(root.querySelector('h1')));
  });

  // S10
  it('an exact weight is written when the line does not say it in grams', async () => {
    const { root } = await open('/nutrition/7', NutritionContainer, {
      ...loaded,
      recipe: recipe({ ingredients: [{ quantity: 0.25, unit: 'kg', name: 'farine' }] }),
      composition: composition({ ingredients: [composition().ingredients[0]] }),
    });
    expect(ingredients(root)).toEqual([['0,25 kg farine', 'Farine de blé tendre ou froment T55', clean(text('nutrition.weight.exact', { grams: '250' }))]]);
  });

  // nutrition/T04 AC-7 (C-33): the gram units of units.csv — the weight is not written twice
  it('a weight in grams as units.csv writes them (« gr. », « grs ») is not written twice', async () => {
    const flour = composition().ingredients[0];
    const { root } = await open('/nutrition/7', NutritionContainer, {
      ...loaded,
      recipe: recipe({
        ingredients: [
          { quantity: 250, unit: 'gr.', name: 'farine' },
          { quantity: 250, unit: 'grs', name: 'farine' },
          { quantity: 250, unit: 'Grammes', name: 'farine' },
          { quantity: 0.25, unit: 'kg', name: 'farine' },
        ],
      }),
      composition: composition({ ingredients: [flour, flour, flour, flour] }),
    });
    expect(ingredients(root).map(([, , weight]) => weight)).toEqual(['', '', '', clean(text('nutrition.weight.exact', { grams: '250' }))]);
  });

  // nutrition/T04 AC-3: no data at all → « — » (unknown), never « 0 g * »; the note of the asterisk only for a value with one
  it('a value with no data at all is written "—", without the asterisk', async () => {
    const { root } = await open('/nutrition/7', NutritionContainer, {
      ...loaded,
      composition: composition({
        perServing: nutrients({ fibre: { value: 0, complete: false, known: false }, salt: { value: 0, complete: true, known: true } }),
      }),
    });
    const rows = values(root);
    expect(rows[6]).toBe(`${nutrient('fibre')}: ${text('nutrition.unknownValue')}${text('nutrition.unknownValueLabel')}`); // shown | read
    expect(rows[6]).not.toContain(text('nutrition.incompleteMark'));
    expect(rows[7]).toBe(`${nutrient('salt')}: ${g(0)}`); // a known zero stays 0
    expect(root.querySelector('.note')).toBeNull();
    const fibre = root.querySelectorAll('dl.values .value dd')[6];
    expect(fibre.querySelector('[aria-hidden="true"]')?.textContent?.trim()).toBe('—');
    expect(clean(fibre.querySelector('.visuellement-cache')?.textContent)).toBe(text('nutrition.unknownValueLabel'));
  });

  // nutrition/T04 mend N2: « — » follows the API's `known`, not the value 0
  it('a rounded 0 beside a known food is "0,0 g *", not "—"', async () => {
    const { root } = await open('/nutrition/7', NutritionContainer, {
      ...loaded,
      composition: composition({ perServing: nutrients({ fibre: { value: 0, complete: false, known: true } }) }),
    });
    expect(values(root)[6]).toContain(g(0));
    expect(values(root)[6]).toContain(text('nutrition.incompleteMark'));
    expect(root.querySelector('.note')).not.toBeNull();
  });

  it('a recipe with no counted ingredient: every value is "—", no asterisk note', async () => {
    const unknown = { value: 0, complete: true, known: false };
    const keys = ['energyKcal', 'protein', 'carbohydrates', 'sugars', 'fat', 'saturatedFat', 'fibre', 'salt'];
    const none = nutrients(Object.fromEntries(keys.map((key) => [key, unknown])));
    const { root } = await open('/nutrition/7', NutritionContainer, { ...loaded, composition: composition({ perServing: none, total: none }) });
    expect(values(root).every((row) => row.endsWith(`${text('nutrition.unknownValue')}${text('nutrition.unknownValueLabel')}`))).toBe(true);
    expect(root.querySelector('.note')).toBeNull();
  });

  // nutrition/T04 AC-2 (C-31): a name the API's search refuses opens the picker with nothing to search
  it('a name in brackets only opens its picker with an empty search, nothing sent', async () => {
    const lines = [{ quantity: 1, unit: null, name: '(facultatif)' }];
    const { facade, root, stable } = await open('/nutrition/7', NutritionContainer, {
      ...loaded,
      recipe: recipe({ ingredients: lines }),
      composition: composition({ ingredients: [{ name: '(facultatif)', food: null, matchedBy: 'none', grams: null, weight: 'unknown' }] }),
    });
    ingredientButton(root, 0).click();
    await stable();
    const p = panel(root);
    expect(p.isOpen()).toBe(true);
    expect(field(p.element, text('nutrition.picker.search')).value()).toBe('');
    expect(facade.callsOf('search')).toEqual([[''], ['']]);
    expect(p.text()).toContain(text('nutrition.picker.blank'));
  });

  // nutrition/T04 AC-6 (C-32): a save sent from a picker closed since never acts on the picker opened after it
  it('closing a picker while it saves, then opening another: the first save leaves the second alone', async () => {
    const { facade, root, stable } = await open('/nutrition/7', NutritionContainer, {
      ...loaded,
      statusFoods: 'success',
      foods: [{ code: '9440', name: 'Farine T45' }],
      choiceSucceeds: false,
    });
    let finish!: (done: boolean) => void;
    facade.save = (choice) => {
      facade.calls.push({ intent: 'save', args: [choice] });
      facade.statusChoice.set('loading');
      return new Promise<boolean>((ok) => (finish = ok));
    };
    ingredientButton(root, 0).click();
    await stable();
    const p = panel(root);
    button(p.element, 'Farine T45').press();
    await stable();
    p.close().press();
    await stable();
    expect(p.isOpen()).toBe(false);
    ingredientButton(root, 2).click();
    await stable();
    expect(p.title()).toBe(text('nutrition.picker.title', { name: 'sel' }));
    // the first save fails: the second picker shows no failure
    facade.statusChoice.set('error');
    finish(false);
    await stable();
    expect(p.isOpen()).toBe(true);
    expect(p.text()).not.toContain(text('nutrition.picker.saveError'));
    p.close().press();
    await stable();
    // same with a save that succeeds: the second picker stays open
    facade.statusChoice.set('idle');
    ingredientButton(root, 0).click();
    await stable();
    button(p.element, 'Farine T45').press();
    await stable();
    p.close().press();
    await stable();
    ingredientButton(root, 2).click();
    await stable();
    facade.statusChoice.set('success');
    finish(true);
    await stable();
    expect(p.isOpen()).toBe(true);
    expect(p.title()).toBe(text('nutrition.picker.title', { name: 'sel' }));
  });

  // nutrition/T04 mend N4: the second picker is not "Saving…" for the first; a pick in it waits its turn, then is sent
  it('a pick in a second picker while the first one saves: no "Saving…" of the first, sent once the first is done', async () => {
    const { facade, root, stable } = await open('/nutrition/7', NutritionContainer, {
      ...loaded,
      statusFoods: 'success',
      foods: [{ code: '9440', name: 'Farine T45' }],
    });
    const pending: ((done: boolean) => void)[] = [];
    facade.save = (choice) => {
      facade.calls.push({ intent: 'save', args: [choice] });
      facade.statusChoice.set('loading');
      return new Promise<boolean>((ok) => pending.push(ok));
    };
    const status = (p: ReturnType<typeof panel>) => clean(p.element.querySelector('.picker__saving')?.textContent);
    ingredientButton(root, 0).click();
    await stable();
    const p = panel(root);
    button(p.element, 'Farine T45').press();
    await stable();
    expect(status(p)).toBe(text('nutrition.picker.saving'));
    p.close().press();
    await stable();
    ingredientButton(root, 2).click();
    await stable();
    expect(p.title()).toBe(text('nutrition.picker.title', { name: 'sel' }));
    expect(status(p)).toBe('');
    const food = button(p.element, 'Farine T45');
    expect(food.isDisabled()).toBe(false);
    food.press();
    await stable();
    // its own pick is now the one being saved; it waits for the first
    expect(status(p)).toBe(text('nutrition.picker.saving'));
    expect(facade.callsOf('save')).toEqual([[{ ingredient: 'farine', foodCode: '9440' }]]);
    facade.statusChoice.set('success');
    pending[0](true);
    await vi.waitFor(() => expect(facade.callsOf('save')).toHaveLength(2));
    expect(facade.callsOf('save')[1]).toEqual([{ ingredient: 'sel', foodCode: '9440' }]);
    expect(p.isOpen()).toBe(true);
    facade.statusChoice.set('success');
    pending[1](true);
    await vi.waitFor(() => expect(p.isOpen()).toBe(false));
  });

  it('leaving the screen forgets the recipe', async () => {
    const { facade, router } = await open('/nutrition/7', NutritionContainer, loaded);
    await router.navigateByUrl('/recipes/7');
    expect(facade.callsOf('reset')).toEqual([[]]);
  });
});
