import { TestBed } from '@angular/core/testing';
import { DialogHarness, aButton, button, dialogOpen, link, messages, panel } from '@app/ui-wrapper/testing';
import { Announcer } from '../../core/announcements/announcer';
import { text } from '../../core/i18n/transloco-test';
import { open, recipe } from '../screens.testing';
import { PhotoFailure, PhotoRef, RecipesFacadeMock } from '../state/recipes';
import { DetailContainer } from './detail-container';

const photos = (...ids: number[]): PhotoRef[] => ids.map((id) => ({ id }));
const withPhotos = (...ids: number[]) => ({ statusRecipe: 'success' as const, recipe: recipe({ photos: photos(...ids) }) });

/** The names of the thumbnails, in page order. */
const thumbnails = (root: Element) => [...root.querySelectorAll('ul.photos ui-button')].map((b) => b.querySelector('button')!.getAttribute('aria-label'));
const thumbnail = (root: Element, number: number, total: number, cover = number === 1) =>
  button(root, text(cover ? 'detail.photos.openCover' : 'detail.photos.open', { number, total }));
/** Presses a button the way a finger or a key does: it takes the focus first (jsdom's click does not). */
const tap = (b: { element: HTMLElement; press(): void }) => (b.element.focus(), b.press());
const fileInput = (root: Element) => root.querySelector<HTMLInputElement>('input[type="file"]')!;

/** Chooses `file` in the phone's picker (what the browser does once the person picked it). */
function choose(root: Element, file: File): void {
  const input = fileInput(root);
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new Event('change'));
}

/** The photo confirmation, open. */
function confirmation(root: Element): DialogHarness {
  const d = dialogOpen(root);
  if (!d) throw new Error('No confirmation open');
  return d;
}

/** The mock answers a photo change as the API would: the recipe takes `after`, or the change fails. */
function answer(facade: RecipesFacadeMock, after: PhotoRef[] | PhotoFailure) {
  let end!: () => void;
  const settled = new Promise<void>((ok) => (end = ok));
  facade.responsePhoto = async (intent) => {
    facade.photoChange.set(intent === 'savePhoto' ? 'add' : intent === 'selectCover' ? 'cover' : 'remove');
    facade.statusPhoto.set('loading');
    await settled;
    if (typeof after === 'string') {
      facade.statusPhoto.set('error');
      facade.failurePhoto.set(after);
      return false;
    }
    facade.recipe.set({ ...facade.recipe()!, photos: after });
    facade.statusPhoto.set('success');
    facade.failurePhoto.set(null);
    return true;
  };
  return end;
}

describe('Recipe detail — photos', () => {
  // AC-1
  it('shows the cover large under the header, whole, with a text alternative', async () => {
    const { root } = await open('/recipes/7', DetailContainer, withPhotos(5, 2));
    const cover = root.querySelector<HTMLImageElement>('img.cover')!;
    expect(cover.getAttribute('src')).toBe('/api/recipes/7/photos/5?size=full');
    expect(cover.getAttribute('alt')).toBe(text('detail.photos.alt', { title: 'Crêpes' }));
    // under the header, before the tags and ingredients
    expect(root.querySelector('app-header-screen')!.compareDocumentPosition(cover) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(cover.compareDocumentPosition(root.querySelector('ul.ingredients')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('without a photo nothing takes the place of the cover', async () => {
    const { root } = await open('/recipes/7', DetailContainer, withPhotos());
    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('ul.photos')).toBeNull();
  });

  // AC-2
  it('« Photos »: after the steps, before « Nutritional values »; thumbnails in order; « Add a photo » opens the picker', async () => {
    const { root } = await open('/recipes/7', DetailContainer, withPhotos(5, 2, 9));
    const heading = [...root.querySelectorAll('h2')].find((h) => h.textContent?.trim() === text('detail.photos.title'))!;
    const after = (a: Node, b: Node) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING;
    expect(after(root.querySelector('ol.steps')!, heading)).toBeTruthy();
    expect(after(heading, link(root, text('detail.nutrition')).element)).toBeTruthy();
    expect(thumbnails(root)).toEqual([
      text('detail.photos.openCover', { number: 1, total: 3 }),
      text('detail.photos.open', { number: 2, total: 3 }),
      text('detail.photos.open', { number: 3, total: 3 }),
    ]);
    const images = [...root.querySelectorAll('ul.photos img')];
    expect(images.map((i) => i.getAttribute('src'))).toEqual([5, 2, 9].map((id) => `/api/recipes/7/photos/${id}?size=thumbnail`));
    expect(images.every((i) => i.getAttribute('alt') === '' && i.getAttribute('loading') === 'lazy')).toBe(true);

    const input = fileInput(root);
    expect(input.getAttribute('accept')).toBe('image/*');
    const picker = vi.spyOn(input, 'click').mockImplementation(() => undefined);
    button(root, text('detail.photos.add')).press();
    expect(picker).toHaveBeenCalledTimes(1);
  });

  it('a picture chosen: sent; busy and announced while it goes; the thumbnail appears and it is announced', async () => {
    const { facade, root, stable } = await open('/recipes/7', DetailContainer, withPhotos());
    const announcement = vi.spyOn(TestBed.inject(Announcer), 'announce');
    const end = answer(facade, photos(31));
    const add = button(root, text('detail.photos.add'));
    add.element.focus();
    const file = new File(['jpeg'], 'IMG_0001.HEIC', { type: 'image/heic' });
    choose(root, file);
    await stable();
    expect(facade.callsOf('savePhoto')).toEqual([[file]]);
    expect(add.isBusy()).toBe(true);
    expect(messages(root).map((m) => [m.text(), m.role()])).toEqual([[text('detail.photos.sending'), 'status']]);
    expect(fileInput(root).value).toBe('');

    // a second press or choice while it goes: one send only
    const picker = vi.spyOn(fileInput(root), 'click').mockImplementation(() => undefined);
    add.press();
    expect(picker).not.toHaveBeenCalled();

    end();
    await vi.waitFor(() => expect(announcement).toHaveBeenCalledWith('detail.photos.added'));
    await stable();
    expect(thumbnails(root)).toEqual([text('detail.photos.openCover', { number: 1, total: 1 })]);
    expect(root.querySelector('img.cover')?.getAttribute('src')).toBe('/api/recipes/7/photos/31?size=full');
    expect(messages(root)).toHaveLength(0);
    expect(add.isBusy()).toBe(false);
    expect(add.hasFocus()).toBe(true);
  });

  // recipes/T05 AC-3
  it('a picture chosen while another send runs is not sent, and the card says so; « Retry » keeps the first one', async () => {
    const { facade, root, stable } = await open('/recipes/7', DetailContainer, withPhotos(4));
    const end = answer(facade, 'network');
    const first = new File(['a'], 'a.jpg', { type: 'image/jpeg' });
    choose(root, first);
    await stable();
    const second = new File(['b'], 'b.jpg', { type: 'image/jpeg' });
    choose(root, second);
    await stable();
    expect(facade.callsOf('savePhoto')).toEqual([[first]]);
    expect(messages(root).map((m) => [m.text(), m.role(), m.variant()])).toContainEqual([text('detail.photos.busy'), 'status', 'warning']);

    end();
    await vi.waitFor(() => expect(aButton(root, text('common.retry'))).toBe(true));
    // the change that stood in the way ended: « en cours » no longer stands
    expect(messages(root).map((m) => m.text())).not.toContain(text('detail.photos.busy'));
    answer(facade, photos(4, 8))();
    button(root, text('common.retry')).press();
    await vi.waitFor(() => expect(thumbnails(root)).toHaveLength(2));
    // the picture retried is the one being sent, not the one ignored; the message went with the new send
    expect(facade.callsOf('savePhoto')).toEqual([[first], [first]]);
    expect(messages(root).map((m) => m.text())).not.toContain(text('detail.photos.busy'));
  });

  it('a new photo action takes the previous outcome (« Photo ajoutée »…) off the screen', async () => {
    const { facade, root, stable } = await open('/recipes/7', DetailContainer, withPhotos(5, 2));
    const announcer = TestBed.inject(Announcer);
    announcer.announce('detail.photos.added');
    answer(facade, 'server');
    choose(root, new File(['x'], 'a.jpg', { type: 'image/jpeg' }));
    expect(announcer.key()).toBeNull();

    announcer.announce('detail.photos.added');
    tap(thumbnail(root, 2, 2));
    await stable();
    const end = answer(facade, 'server');
    button(panel(root).element, text('detail.photos.cover')).press();
    expect(announcer.key()).toBeNull();
    end();
    await vi.waitFor(() => expect(facade.statusPhoto()).toBe('error'));
    await stable();

    announcer.announce('detail.photos.covered');
    tap(button(panel(root).element, text('detail.photos.delete')));
    await stable();
    confirmation(root).button(text('detail.photos.confirm.confirm')).press();
    expect(announcer.key()).toBeNull();
  });

  it('at 10 photos « Add a photo » gives way to a sentence', async () => {
    const { root } = await open('/recipes/7', DetailContainer, withPhotos(1, 2, 3, 4, 5, 6, 7, 8, 9, 10));
    expect(thumbnails(root)).toHaveLength(10);
    expect(aButton(root, text('detail.photos.add'))).toBe(false);
    expect(fileInput(root)).toBeNull();
    expect(root.querySelector('.photos__full')?.textContent?.trim()).toBe(text('detail.photos.full', { max: 10 }));
  });

  it('the 10th photo added: the focus goes to it, as « Add a photo » leaves', async () => {
    const { facade, root, stable } = await open('/recipes/7', DetailContainer, withPhotos(1, 2, 3, 4, 5, 6, 7, 8, 9));
    const end = answer(facade, photos(1, 2, 3, 4, 5, 6, 7, 8, 9, 10));
    button(root, text('detail.photos.add')).element.focus();
    choose(root, new File(['x'], 'a.jpg', { type: 'image/jpeg' }));
    end();
    await vi.waitFor(() => expect(thumbnails(root)).toHaveLength(10));
    await stable();
    expect(thumbnail(root, 10, 10).hasFocus()).toBe(true);
  });

  // AC-4
  it('each failure has its own message; nothing else is lost; network or server failures offer « Retry » with the same picture', async () => {
    const failures: PhotoFailure[] = ['unreadable', 'format', 'tooLarge', 'full', 'recipeMissing', 'network', 'server'];
    for (const failure of failures) {
      TestBed.resetTestingModule();
      const { facade, root, stable } = await open('/recipes/7', DetailContainer, withPhotos(4));
      const end = answer(facade, failure);
      const file = new File(['x'], 'a.jpg', { type: 'image/jpeg' });
      choose(root, file);
      end();
      await vi.waitFor(() => expect(facade.statusPhoto()).toBe('error'));
      await stable();
      const shown = messages(root);
      const key = failure === 'network' ? 'sendNetwork' : failure === 'server' ? 'sendServer' : failure;
      expect(shown.map((m) => [m.text().replace(text('common.retry'), '').trim(), m.role()])).toEqual([
        [text(`detail.photos.failure.${key}`, { max: 10, size: 5 }), 'alert'],
      ]);
      expect(thumbnails(root)).toHaveLength(1);
      expect(button(root, text('detail.photos.add')).isBusy()).toBe(false);
      const retryable = failure === 'network' || failure === 'server';
      expect(aButton(root, text('common.retry'))).toBe(retryable);
      if (retryable) {
        answer(facade, photos(4, 8))();
        button(root, text('common.retry')).press();
        await vi.waitFor(() => expect(thumbnails(root)).toHaveLength(2));
        expect(facade.callsOf('savePhoto')).toEqual([[file], [file]]);
      }
    }
    const messagesTexts = failures.map((f) => text(`detail.photos.failure.${f}`, { max: 10, size: 5 }));
    // an upload says the photo was not sent; the « too heavy » text quotes 5 MB from LIMITS
    expect(text('detail.photos.failure.sendServer')).toContain('photo');
    expect(text('detail.photos.failure.tooLarge', { size: 5 })).toContain('5 Mo');
    expect(new Set(messagesTexts).size).toBe(failures.length);
  });

  // AC-3
  it('a thumbnail opens the photo large: « Make it the cover » (not for the cover) and « Delete the photo »', async () => {
    const { root, stable } = await open('/recipes/7', DetailContainer, withPhotos(5, 2));
    tap(thumbnail(root, 1, 2));
    await stable();
    const viewer = panel(root);
    expect(viewer.isOpen()).toBe(true);
    expect(viewer.title()).toBe(text('detail.photos.open', { number: 1, total: 2 }));
    const image = viewer.element.querySelector('img')!;
    expect(image.getAttribute('src')).toBe('/api/recipes/7/photos/5?size=full');
    expect(image.getAttribute('alt')).toBe(text('detail.photos.alt', { title: 'Crêpes' }));
    expect(aButton(viewer.element, text('detail.photos.cover'))).toBe(false);
    expect(viewer.text()).toContain(text('detail.photos.isCover'));
    expect(aButton(viewer.element, text('detail.photos.delete'))).toBe(true);
    expect(viewer.close().hasFocus()).toBe(true);

    // Escape closes it; the focus goes back to the thumbnail
    viewer.escape();
    await stable();
    expect(viewer.isOpen()).toBe(false);
    expect(thumbnail(root, 1, 2).hasFocus()).toBe(true);

    thumbnail(root, 2, 2).press();
    await stable();
    expect(panel(root).title()).toBe(text('detail.photos.open', { number: 2, total: 2 }));
    expect(aButton(panel(root).element, text('detail.photos.cover'))).toBe(true);
  });

  it('« Make it the cover »: the card takes the photos answered, it is announced, the focus is on the new cover', async () => {
    const { facade, root, stable } = await open('/recipes/7', DetailContainer, withPhotos(5, 2));
    const announcement = vi.spyOn(TestBed.inject(Announcer), 'announce');
    thumbnail(root, 2, 2).press();
    await stable();
    const end = answer(facade, photos(2, 5));
    const cover = button(panel(root).element, text('detail.photos.cover'));
    cover.press();
    await stable();
    expect(cover.isBusy()).toBe(true);
    cover.press();
    expect(facade.callsOf('selectCover')).toEqual([[2]]);
    end();
    await vi.waitFor(() => expect(panel(root).isOpen()).toBe(false));
    await stable();
    expect(announcement).toHaveBeenCalledWith('detail.photos.covered');
    expect(root.querySelector('img.cover')?.getAttribute('src')).toBe('/api/recipes/7/photos/2?size=full');
    expect(root.querySelector('ul.photos img')?.getAttribute('src')).toBe('/api/recipes/7/photos/2?size=thumbnail');
    expect(thumbnail(root, 1, 2).hasFocus()).toBe(true);
  });

  it('« Make it the cover » failed: the viewer stays open with the message', async () => {
    const { facade, root, stable } = await open('/recipes/7', DetailContainer, withPhotos(5, 2));
    thumbnail(root, 2, 2).press();
    await stable();
    answer(facade, 'network')();
    button(panel(root).element, text('detail.photos.cover')).press();
    await vi.waitFor(() => expect(facade.statusPhoto()).toBe('error'));
    await stable();
    expect(panel(root).isOpen()).toBe(true);
    expect(messages(panel(root).element).map((m) => [m.text(), m.role()])).toEqual([[text('detail.photos.failure.network'), 'alert']]);
    // not repeated under the thumbnails
    expect(messages(root)).toHaveLength(1);
  });

  it('« Delete the photo » asks first; confirmed: deleted, announced, the focus on the photo that took its place', async () => {
    const { facade, root, stable } = await open('/recipes/7', DetailContainer, withPhotos(5, 2, 9));
    const announcement = vi.spyOn(TestBed.inject(Announcer), 'announce');
    thumbnail(root, 2, 3).press();
    await stable();
    const deleting = button(panel(root).element, text('detail.photos.delete'));
    tap(deleting);
    await stable();
    const d = confirmation(root);
    expect(d.title()).toBe(text('detail.photos.confirm.title'));
    expect(d.button(text('detail.photos.confirm.cancel')).hasFocus()).toBe(true);
    d.button(text('detail.photos.confirm.cancel')).press();
    await stable();
    expect(dialogOpen(root)).toBeNull();
    expect(deleting.hasFocus()).toBe(true);
    expect(facade.callsOf('removePhoto')).toEqual([]);

    tap(deleting);
    await stable();
    answer(facade, photos(5, 9))();
    confirmation(root).button(text('detail.photos.confirm.confirm')).press();
    await vi.waitFor(() => expect(panel(root).isOpen()).toBe(false));
    await stable();
    expect(facade.callsOf('removePhoto')).toEqual([[2]]);
    expect(dialogOpen(root)).toBeNull();
    expect(announcement).toHaveBeenCalledWith('detail.photos.deleted');
    expect(thumbnails(root)).toHaveLength(2);
    expect(thumbnail(root, 2, 2).hasFocus()).toBe(true);
  });

  it('the last photo deleted: no cover any more, the focus on « Add a photo »', async () => {
    const { facade, root, stable } = await open('/recipes/7', DetailContainer, withPhotos(5));
    thumbnail(root, 1, 1).press();
    await stable();
    button(panel(root).element, text('detail.photos.delete')).press();
    await stable();
    answer(facade, [])();
    confirmation(root).button(text('detail.photos.confirm.confirm')).press();
    await vi.waitFor(() => expect(thumbnails(root)).toHaveLength(0));
    await stable();
    expect(root.querySelector('img.cover')).toBeNull();
    expect(button(root, text('detail.photos.add')).hasFocus()).toBe(true);
  });

  it('delete failed: the confirmation closes, the viewer stays with the message, the focus back on « Delete the photo »', async () => {
    const { facade, root, stable } = await open('/recipes/7', DetailContainer, withPhotos(5, 2));
    thumbnail(root, 2, 2).press();
    await stable();
    const deleting = button(panel(root).element, text('detail.photos.delete'));
    tap(deleting);
    await stable();
    answer(facade, 'server')();
    confirmation(root).button(text('detail.photos.confirm.confirm')).press();
    await vi.waitFor(() => expect(dialogOpen(root)).toBeNull());
    await stable();
    expect(panel(root).isOpen()).toBe(true);
    expect(messages(panel(root).element).map((m) => m.text())).toEqual([text('detail.photos.failure.server')]);
    expect(deleting.hasFocus()).toBe(true);
    expect(thumbnails(root)).toHaveLength(2);
  });

  it('a photo deleted elsewhere: making it the cover closes the viewer, says so on the card, the focus stays near', async () => {
    const { facade, root, stable } = await open('/recipes/7', DetailContainer, withPhotos(5, 2));
    thumbnail(root, 2, 2).press();
    await stable();
    facade.responsePhoto = async () => {
      facade.photoChange.set('cover');
      facade.recipe.set({ ...facade.recipe()!, photos: photos(5) });
      facade.statusPhoto.set('error');
      facade.failurePhoto.set('photoMissing');
      return false;
    };
    button(panel(root).element, text('detail.photos.cover')).press();
    await vi.waitFor(() => expect(panel(root).isOpen()).toBe(false));
    await stable();
    expect(messages(root).map((m) => m.text())).toEqual([text('detail.photos.failure.photoMissing')]);
    expect(thumbnail(root, 1, 1).hasFocus()).toBe(true);
  });
});
