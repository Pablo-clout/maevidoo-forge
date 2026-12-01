import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Annonceur } from '../../core/annonces/annonceur';
import { FocusArrivee } from '../../core/navigation/focus-arrivee';
import { TitreDocument } from '../../core/navigation/titre-document';
import { RecettesFacade } from '../state/recettes';
import { EtatOuverture, EtatsChargement } from './etats-chargement';
import { FicheVue } from './fiche-vue';

/** "/recettes/:id" as a number; anything else is NaN (shown as not found). */
export function idDeLaRoute(route: ActivatedRoute): number {
  const brut = route.snapshot.paramMap.get('id') ?? '';
  return /^\d+$/.test(brut) ? Number(brut) : Number.NaN;
}

/** Whether a recipe screen shows the recipe or one of its opening states. */
export function etatOuverture(facade: RecettesFacade): EtatOuverture | null {
  if (facade.statutRecette() === 'success' && facade.recette()) return null;
  if (facade.statutRecette() !== 'error') return 'chargement';
  return facade.erreurRecette()?.status === 404 ? 'introuvable' : 'erreur';
}

/** A recipe's card (/recettes/:id): opens it, removes it after confirmation. */
@Component({
  selector: 'app-fiche-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EtatsChargement, FicheVue],
  template: `
    @if (etat(); as etat) {
      <app-etats-chargement [etat]="etat" (reessayer)="reessayer()" />
    } @else if (facade.recette(); as recette) {
      <app-fiche-vue
        [recette]="recette"
        [confirmation]="confirmation()"
        [suppressionEnCours]="facade.statutSuppression() === 'loading'"
        [echecSuppression]="facade.statutSuppression() === 'error'"
        (demanderSuppression)="confirmation.set(true)"
        (annulerSuppression)="confirmation.set(false)"
        (confirmerSuppression)="supprimer(recette.id)"
      />
    }
  `,
  styleUrl: '../ecran.css',
})
export class FicheContainer {
  protected readonly facade = inject(RecettesFacade);
  private readonly router = inject(Router);
  private readonly annonceur = inject(Annonceur);
  private readonly focus = inject(FocusArrivee);
  private readonly id = idDeLaRoute(inject(ActivatedRoute));
  protected readonly confirmation = signal(false);
  protected readonly etat = computed(() => etatOuverture(this.facade));
  private readonly vue = viewChild(FicheVue);
  /** Set when the screen is left: an answer arriving later no longer navigates nor shows anything. */
  private quitte = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.quitte = true));
    const titre = inject(TitreDocument);
    // effect: the document title is the recipe's title once it is loaded.
    effect(() => {
      const recette = this.facade.recette();
      if (recette && !this.etat()) titre.definir(recette.titre);
    });
    this.facade.select(this.id);
  }

  private readonly injector = inject(Injector);

  protected reessayer(): void {
    this.facade.select(this.id);
    // once the error heading is gone, the focus goes to the heading that replaces it
    afterNextRender(() => this.focus.versLeTitre(), { injector: this.injector });
  }

  protected async supprimer(id: number): Promise<void> {
    const supprimee = await this.facade.remove(id);
    if (this.quitte) return;
    if (supprimee) {
      this.confirmation.set(false);
      this.annonceur.annoncer('liste.supprimee');
      await this.router.navigate(['/recettes']);
      return;
    }
    if (this.facade.statutSuppression() === 'error') {
      // the dialog closes and gives the focus back to "Supprimer"; the card and the message stay
      this.confirmation.set(false);
      afterNextRender(() => this.vue()?.focusSupprimer(), { injector: this.injector });
    }
  }
}
