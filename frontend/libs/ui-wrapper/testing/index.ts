// @app/ui-wrapper/testing — the wrappers' test harness. Feature specs drive wrappers through these
// functions and never query a wrapper's inner DOM, so changing the wrappers' markup (or adopting a
// component framework) touches this file only. Specs only.

const texte = (e: Element | null | undefined): string => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** A text field (`ui-champ-texte`). */
export interface HarnaisChamp {
  readonly libelle: string;
  /** The native control, to compare with `document.activeElement`. */
  readonly controle: HTMLInputElement | HTMLTextAreaElement;
  saisir(valeur: string): void;
  valeur(): string;
  /** The message under the field, or null. */
  erreur(): string | null;
  estInvalide(): boolean;
  /** Whether the error is tied to the control (`aria-describedby` points at it). */
  erreurLiee(): boolean;
  aLeFocus(): boolean;
  modeSaisie(): string | null;
  estMultiligne(): boolean;
  /** Presses a key in the field (keydown, then keyup). */
  touche(cle: string): void;
}

function harnaisChamp(hote: Element): HarnaisChamp {
  const controle = hote.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
  if (!controle) throw new Error('ui-champ-texte sans contrôle');
  const elementErreur = () => {
    const id = controle.getAttribute('aria-describedby');
    return id ? hote.querySelector(`[id="${id}"]`) : null;
  };
  return {
    libelle: texte(hote.querySelector('label')),
    controle,
    saisir(valeur) {
      controle.value = valeur;
      controle.dispatchEvent(new Event('input', { bubbles: true }));
    },
    valeur: () => controle.value,
    erreur: () => (hote.querySelector('.erreur') ? texte(hote.querySelector('.erreur')) : null),
    estInvalide: () => controle.getAttribute('aria-invalid') === 'true',
    erreurLiee: () => !!elementErreur() && texte(elementErreur()) !== '',
    aLeFocus: () => controle.ownerDocument.activeElement === controle,
    modeSaisie: () => controle.getAttribute('inputmode'),
    estMultiligne: () => controle instanceof HTMLTextAreaElement,
    touche(cle) {
      controle.dispatchEvent(new KeyboardEvent('keydown', { key: cle, bubbles: true, cancelable: true }));
      controle.dispatchEvent(new KeyboardEvent('keyup', { key: cle, bubbles: true }));
    },
  };
}

/** Every text field under `racine`, in page order; only those labelled `libelle` when given. */
export function champs(racine: Element, libelle?: string): HarnaisChamp[] {
  return [...racine.querySelectorAll('ui-champ-texte')]
    .map(harnaisChamp)
    .filter((c) => libelle === undefined || c.libelle === libelle);
}

/** The text field labelled `libelle` (the `rang`-th one when several share the label). */
export function champ(racine: Element, libelle: string, rang = 0): HarnaisChamp {
  const trouve = champs(racine, libelle)[rang];
  if (!trouve) throw new Error(`Aucun champ « ${libelle} » (rang ${rang})`);
  return trouve;
}

/** A button (`ui-bouton`). */
export interface HarnaisBouton {
  /** Accessible name: `aria-label`, else the visible text. */
  readonly nom: string;
  readonly element: HTMLButtonElement;
  appuyer(): void;
  texte(): string;
  estDesactive(): boolean;
  estOccupe(): boolean;
  aLeFocus(): boolean;
}

function harnaisBouton(hote: Element): HarnaisBouton {
  const element = hote.querySelector('button');
  if (!element) throw new Error('ui-bouton sans bouton');
  return {
    nom: element.getAttribute('aria-label') ?? texte(element),
    element,
    appuyer: () => element.click(),
    texte: () => texte(element),
    estDesactive: () => element.getAttribute('aria-disabled') === 'true',
    estOccupe: () => element.getAttribute('aria-busy') === 'true',
    aLeFocus: () => element.ownerDocument.activeElement === element,
  };
}

/** Every button under `racine` (dialogs included), in page order. */
export function boutons(racine: Element): HarnaisBouton[] {
  return [...racine.querySelectorAll('ui-bouton')].map(harnaisBouton);
}

/** The button whose accessible name is `nom`, outside open or closed dialogs unless `racine` is one. */
export function bouton(racine: Element, nom: string): HarnaisBouton {
  const trouve = [...racine.querySelectorAll('ui-bouton')]
    .filter((b) => racine.tagName === 'DIALOG' || !b.closest('dialog'))
    .map(harnaisBouton)
    .find((b) => b.nom === nom);
  if (!trouve) throw new Error(`Aucun bouton « ${nom} »`);
  return trouve;
}

/** Whether a button named `nom` is shown (outside dialogs). */
export function aBouton(racine: Element, nom: string): boolean {
  try {
    bouton(racine, nom);
    return true;
  } catch {
    return false;
  }
}

/** A link (`ui-lien`). */
export interface HarnaisLien {
  readonly nom: string;
  readonly element: HTMLAnchorElement;
  href(): string | null;
  cliquer(): void;
  aLeFocus(): boolean;
}

/** The link whose visible text is `nom`. */
export function lien(racine: Element, nom: string): HarnaisLien {
  const element = [...racine.querySelectorAll<HTMLAnchorElement>('ui-lien a')].find((a) => texte(a).replace(/^←\s*/, '') === nom);
  if (!element) throw new Error(`Aucun lien « ${nom} »`);
  return {
    nom,
    element,
    href: () => element.getAttribute('href'),
    cliquer: () => element.click(),
    aLeFocus: () => element.ownerDocument.activeElement === element,
  };
}

/** The confirmation dialog (`ui-dialogue-confirmation`) under `racine`. */
export interface HarnaisDialogue {
  estOuvert(): boolean;
  titre(): string;
  texte(): string;
  bouton(nom: string): HarnaisBouton;
  /** Presses Escape (the dialog's `cancel` event). */
  echap(): void;
}

export function dialogue(racine: Element, rang = 0): HarnaisDialogue {
  const element = racine.querySelectorAll('ui-dialogue-confirmation dialog')[rang] as HTMLDialogElement | undefined;
  if (!element) throw new Error('Aucun dialogue');
  return {
    estOuvert: () => element.hasAttribute('open'),
    titre: () => texte(element.querySelector('h2')),
    texte: () => texte(element.querySelector('p')),
    bouton: (nom) => bouton(element, nom),
    echap: () => element.dispatchEvent(new Event('cancel', { cancelable: true })),
  };
}

/** The open confirmation dialog, or null. */
export function dialogueOuvert(racine: Element): HarnaisDialogue | null {
  const tous = racine.querySelectorAll('ui-dialogue-confirmation dialog');
  for (let i = 0; i < tous.length; i++) {
    if (tous[i].hasAttribute('open')) return dialogue(racine, i);
  }
  return null;
}

/** A feedback message (`ui-message`). */
export interface HarnaisMessage {
  texte(): string;
  /** `alert`, `status` or null. */
  role(): string | null;
  variante(): string;
}

/** Every feedback message under `racine`, in page order. */
export function messages(racine: Element): HarnaisMessage[] {
  return [...racine.querySelectorAll('ui-message')].map((hote) => {
    const boite = hote.firstElementChild as HTMLElement;
    return {
      texte: () => texte(boite.querySelector('.contenu')),
      role: () => boite.getAttribute('role'),
      variante: () => (boite.className.match(/message--(\w+)/)?.[1] ?? ''),
    };
  });
}

/** The texts of every feedback message under `racine`. */
export function textesMessages(racine: Element): string[] {
  return messages(racine).map((m) => m.texte());
}

/** Whether a loading indicator is visible (it shows only after its delay). */
export function chargementVisible(racine: Element): boolean {
  return [...racine.querySelectorAll('ui-chargement')].some((c) => texte(c) !== '');
}
