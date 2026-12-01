import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  model,
  viewChild,
} from '@angular/core';

/** Which keyboard a phone opens: plain text, digits only, or digits with a decimal separator. */
export type ModeSaisie = 'text' | 'numeric' | 'decimal';

let suivant = 0;

/**
 * Text field wrapper: a label, a native `<input>` (or `<textarea>` when `multiligne`), and its
 * error message under it, tied to the control (`aria-describedby`, `aria-invalid`).
 * The value is two-way (`[(valeur)]`). No `maxlength`: limits are checked by the form, which says
 * what is wrong instead of silently cutting the text.
 */
@Component({
  selector: 'ui-champ-texte',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="libelle" [for]="id">{{ libelle() }}</label>
    @if (multiligne()) {
      <textarea
        #controle
        class="controle controle--multiligne"
        [id]="id"
        [rows]="lignes()"
        [value]="valeur()"
        [attr.aria-invalid]="erreur() ? 'true' : null"
        [attr.aria-describedby]="erreur() ? idErreur : null"
        (input)="saisir($event)"
        (focus)="montrerEnEntier($event)"
      ></textarea>
    } @else {
      <input
        #controle
        class="controle"
        type="text"
        [id]="id"
        [value]="valeur()"
        [attr.inputmode]="modeSaisie()"
        [attr.autocomplete]="'off'"
        [attr.enterkeyhint]="'next'"
        [attr.aria-invalid]="erreur() ? 'true' : null"
        [attr.aria-describedby]="erreur() ? idErreur : null"
        (input)="saisir($event)"
      />
    }
    @if (erreur(); as texte) {
      <p class="erreur" [id]="idErreur">
        <span class="erreur__icone" aria-hidden="true">!</span><span>{{ texte }}</span>
      </p>
    }
  `,
  host: { '[class.compact]': 'compact()' },
  styleUrl: './champ-texte.css',
})
export class UiChampTexte {
  readonly libelle = input.required<string>();
  readonly valeur = model('');
  /** The message shown under the field, already translated; null = valid. */
  readonly erreur = input<string | null>(null);
  readonly multiligne = input(false);
  readonly lignes = input(3);
  readonly modeSaisie = input<ModeSaisie>('text');
  /** A narrow field (a quantity, a unit) that sits beside another one. */
  readonly compact = input(false);

  protected readonly id = `ui-champ-${++suivant}`;
  protected readonly idErreur = `${this.id}-erreur`;

  private readonly controle = viewChild.required<ElementRef<HTMLInputElement | HTMLTextAreaElement>>('controle');

  /** Moves the keyboard focus into the field. */
  focus(): void {
    this.controle().nativeElement.focus();
  }

  /**
   * A tall field (a step) whose top is visible is not scrolled by the browser: bring all of it above
   * the action bar (`scroll-padding-bottom`), without moving when it is already in view.
   */
  protected montrerEnEntier(evenement: FocusEvent): void {
    const controle = evenement.target as HTMLElement;
    if (typeof controle.scrollIntoView === 'function') controle.scrollIntoView({ block: 'nearest' });
  }

  protected saisir(evenement: Event): void {
    this.valeur.set((evenement.target as HTMLInputElement | HTMLTextAreaElement).value);
  }
}
