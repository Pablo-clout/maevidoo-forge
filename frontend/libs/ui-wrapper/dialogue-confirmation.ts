import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  input,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import { UiBouton, VarianteBouton } from './bouton';

let suivant = 0;

/**
 * Confirmation dialog over a native modal `<dialog>`: the rest of the page is inert while it is
 * open, so focus stays inside. It opens with the focus on the cancel button; Escape cancels;
 * on close the focus goes back to the element that had it before (the opener).
 * Open and close it with `ouvert`; it never closes itself — the parent sets `ouvert` to false.
 */
@Component({
  selector: 'ui-dialogue-confirmation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiBouton],
  template: `
    <dialog
      #dialogue
      class="dialogue"
      [attr.aria-labelledby]="id + '-titre'"
      [attr.aria-describedby]="texte() ? id + '-texte' : null"
      (cancel)="echap($event)"
    >
      <h2 class="titre" [id]="id + '-titre'">{{ titre() }}</h2>
      @if (texte()) {
        <p class="texte" [id]="id + '-texte'">{{ texte() }}</p>
      }
      <div class="actions">
        <ui-bouton #annulation [pleineLargeur]="true" (appui)="annuler.emit()">{{ libelleAnnuler() }}</ui-bouton>
        <ui-bouton
          [pleineLargeur]="true"
          [variante]="variante()"
          [occupe]="occupe()"
          (appui)="confirmer.emit()"
          >{{ libelleConfirmer() }}</ui-bouton
        >
      </div>
    </dialog>
  `,
  styleUrl: './dialogue-confirmation.css',
})
export class UiDialogueConfirmation {
  readonly ouvert = input(false);
  readonly titre = input.required<string>();
  readonly texte = input<string>();
  readonly libelleAnnuler = input.required<string>();
  readonly libelleConfirmer = input.required<string>();
  readonly variante = input<VarianteBouton>('principal');
  /** While the confirmed action runs: a second press does nothing. */
  readonly occupe = input(false);
  readonly annuler = output<void>();
  readonly confirmer = output<void>();

  protected readonly id = `ui-dialogue-${++suivant}`;
  private readonly dialogue = viewChild.required<ElementRef<HTMLDialogElement>>('dialogue');
  private readonly annulation = viewChild.required<UiBouton>('annulation');
  private ouvreur: HTMLElement | null = null;

  constructor() {
    // effect: keeps the native <dialog> (a DOM state Angular does not bind) in step with `ouvert`.
    effect(() => {
      const ouvert = this.ouvert();
      untracked(() => (ouvert ? this.ouvrir() : this.fermer()));
    });
  }

  private ouvrir(): void {
    const dialogue = this.dialogue().nativeElement;
    if (dialogue.open) return;
    this.ouvreur = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (typeof dialogue.showModal === 'function') dialogue.showModal();
    else dialogue.setAttribute('open', '');
    this.annulation().focus();
  }

  private fermer(): void {
    const dialogue = this.dialogue().nativeElement;
    if (!dialogue.open) return;
    if (typeof dialogue.close === 'function') dialogue.close();
    else dialogue.removeAttribute('open');
    if (this.ouvreur?.isConnected) this.ouvreur.focus();
    this.ouvreur = null;
  }

  protected echap(evenement: Event): void {
    // The parent decides: Escape means "cancel", the dialog stays open until `ouvert` is false.
    evenement.preventDefault();
    this.annuler.emit();
  }
}
