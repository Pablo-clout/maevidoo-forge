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
  untracked,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { FocusArrivee } from '../../core/navigation/focus-arrivee';
import { TitreDocument } from '../../core/navigation/titre-document';
import { EnteteEcran } from '../entete/entete-ecran';
import { EtatsChargement } from '../fiche/etats-chargement';
import { etatOuverture, idDeLaRoute } from '../fiche/fiche-container';
import { erreursDeChamps } from '../formulaire/erreurs-serveur';
import { FormulaireRecette } from '../formulaire/formulaire-recette';
import { EcranAvecSaisie } from '../formulaire/garde-saisie';
import { Texte, messageEnregistrement } from '../formulaire/messages';
import { BrouillonRecette, ErreurSaisie, RecetteSaisie, RecettesFacade, versBrouillon } from '../state/recettes';

/** What the form was filled from: the draft and the version read (sent back with the change). */
interface Depart {
  readonly brouillon: BrouillonRecette;
  readonly version: number;
}

/**
 * "Modifier" (/recettes/:id/modifier): the form filled with the recipe, saved with the version
 * read. Once the form is shown it stays, whatever happens: a 409 offers to reload (after
 * confirmation), a 404 says the recipe was deleted meanwhile — what is typed is never emptied.
 */
@Component({
  selector: 'app-modification-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EnteteEcran, EtatsChargement, FormulaireRecette, TranslocoPipe],
  template: `
    @if (depart(); as depart) {
      <app-entete-ecran [titre]="'formulaire.titreModifier' | transloco" />
      <app-formulaire-recette
        [valeurInitiale]="depart.brouillon"
        [envoiEnCours]="facade.statutEnregistrement() === 'loading'"
        [erreursServeur]="erreursServeur()"
        [message]="message()"
        [rechargementPossible]="rechargementPossible()"
        (enregistrer)="enregistrer($event, depart.version)"
        (annuler)="annuler()"
        (recharger)="recharger()"
      />
    } @else if (etat(); as etat) {
      <app-etats-chargement [etat]="etat" (reessayer)="reessayer()" />
    }
  `,
  styleUrl: '../ecran.css',
})
export class ModificationContainer implements EcranAvecSaisie {
  protected readonly facade = inject(RecettesFacade);
  private readonly router = inject(Router);
  private readonly focus = inject(FocusArrivee);
  private readonly injector = inject(Injector);
  private readonly id = idDeLaRoute(inject(ActivatedRoute));
  private readonly formulaire = viewChild(FormulaireRecette);
  protected readonly depart = signal<Depart | null>(null);
  protected readonly etat = computed(() => etatOuverture(this.facade));
  protected readonly erreursServeur = signal<readonly ErreurSaisie[]>([]);
  protected readonly message = signal<Texte | null>(null);
  protected readonly rechargementPossible = signal(false);
  private rechargementDemande = false;
  /** Set when the screen is left: an answer arriving later no longer navigates nor shows anything. */
  private quitte = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.quitte = true));
    const titre = inject(TitreDocument);
    // effect: the form is filled from the recipe the first time it arrives, and again only when
    // the person asked to reload it; any other change of the domain's recipe leaves the form alone.
    effect(() => {
      const recette = this.facade.recette();
      const charge = this.facade.statutRecette() === 'success';
      untracked(() => {
        if (!recette || !charge || (this.depart() && !this.rechargementDemande)) return;
        if (this.rechargementDemande) {
          // the "Recharger la recette" button that had the focus goes away with its message
          afterNextRender(() => this.focus.versLeTitre(), { injector: this.injector });
        }
        this.rechargementDemande = false;
        this.depart.set({ brouillon: versBrouillon(recette), version: recette.version });
        this.message.set(null);
        this.rechargementPossible.set(false);
        titre.traduire('titres.modifier', { titre: recette.titre });
      });
    });
    // effect: a reload that fails leaves the form as it is, with a message.
    effect(() => {
      const echec = this.facade.statutRecette() === 'error';
      untracked(() => {
        if (!echec || !this.depart() || !this.rechargementDemande) return;
        this.rechargementDemande = false;
        this.message.set({ cle: 'fiche.erreur' });
      });
    });
    this.facade.select(this.id);
  }

  aDesModifications(): boolean {
    return this.formulaire()?.aDesModifications() ?? false;
  }

  confirmerSortie(): Promise<boolean> {
    return this.formulaire()?.confirmerSortie() ?? Promise.resolve(true);
  }

  protected async enregistrer(saisie: RecetteSaisie, version: number): Promise<void> {
    this.message.set(null);
    this.erreursServeur.set([]);
    this.rechargementPossible.set(false);
    const recette = await this.facade.save(saisie, { id: this.id, version });
    if (this.quitte) return;
    if (recette) {
      this.formulaire()?.liberer();
      await this.router.navigate(['/recettes', recette.id], { replaceUrl: true });
      return;
    }
    const erreur = this.facade.erreurEnregistrement();
    if (!erreur) return;
    const champs = erreursDeChamps(erreur);
    this.erreursServeur.set(champs);
    this.message.set(messageEnregistrement(erreur, champs.length > 0));
    this.rechargementPossible.set(erreur.status === 409);
  }

  protected recharger(): void {
    this.rechargementDemande = true;
    this.facade.select(this.id);
  }

  protected reessayer(): void {
    this.facade.select(this.id);
    afterNextRender(() => this.focus.versLeTitre(), { injector: this.injector });
  }

  protected annuler(): void {
    void this.router.navigate(Number.isNaN(this.id) ? ['/recettes'] : ['/recettes', this.id]);
  }
}
