import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { EnteteEcran } from '../entete/entete-ecran';
import { FormulaireRecette } from '../formulaire/formulaire-recette';
import { EcranAvecSaisie } from '../formulaire/garde-saisie';
import { Texte, messageEnregistrement } from '../formulaire/messages';
import { BrouillonRecette, ErreurSaisie, LIGNE_INGREDIENT_VIDE, PORTIONS_PAR_DEFAUT, RecetteSaisie, RecettesFacade } from '../state/recettes';
import { erreursDeChamps } from '../formulaire/erreurs-serveur';

/** A new form: one empty ingredient row, one empty step row, 4 portions. */
const NOUVEAU: BrouillonRecette = {
  titre: '',
  portions: String(PORTIONS_PAR_DEFAUT),
  ingredients: [LIGNE_INGREDIENT_VIDE],
  etapes: [''],
};

/** "Nouvelle recette" (/recettes/nouvelle): creates the recipe, then opens its card. */
@Component({
  selector: 'app-nouvelle-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EnteteEcran, FormulaireRecette, TranslocoPipe],
  template: `
    <app-entete-ecran [titre]="'formulaire.titreNouvelle' | transloco" />
    <app-formulaire-recette
      [valeurInitiale]="depart"
      [focusAuTitre]="true"
      [envoiEnCours]="facade.statutEnregistrement() === 'loading'"
      [erreursServeur]="erreursServeur()"
      [message]="message()"
      (enregistrer)="enregistrer($event)"
      (annuler)="annuler()"
    />
  `,
  styleUrl: '../ecran.css',
})
export class NouvelleContainer implements EcranAvecSaisie {
  protected readonly facade = inject(RecettesFacade);
  private readonly router = inject(Router);
  private readonly formulaire = viewChild.required(FormulaireRecette);
  protected readonly depart = NOUVEAU;
  protected readonly erreursServeur = signal<readonly ErreurSaisie[]>([]);
  protected readonly message = signal<Texte | null>(null);
  /** Set when the screen is left: an answer arriving later no longer navigates nor shows anything. */
  private quitte = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.quitte = true));
    // a new form: a save still running from an earlier form is abandoned and blocks nothing here
    this.facade.reset();
  }

  aDesModifications(): boolean {
    return this.formulaire().aDesModifications();
  }

  confirmerSortie(): Promise<boolean> {
    return this.formulaire().confirmerSortie();
  }

  protected async enregistrer(saisie: RecetteSaisie): Promise<void> {
    this.message.set(null);
    this.erreursServeur.set([]);
    const recette = await this.facade.save(saisie);
    if (this.quitte) return;
    if (recette) {
      this.formulaire().liberer();
      await this.router.navigate(['/recettes', recette.id], { replaceUrl: true });
      return;
    }
    const erreur = this.facade.erreurEnregistrement();
    if (!erreur) return;
    const champs = erreursDeChamps(erreur);
    this.erreursServeur.set(champs);
    this.message.set(messageEnregistrement(erreur, champs.length > 0));
  }

  protected annuler(): void {
    void this.router.navigate(['/recettes']);
  }
}
