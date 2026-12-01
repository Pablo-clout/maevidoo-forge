import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  WritableSignal,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import {
  UiBarreActions,
  UiBouton,
  UiChampTexte,
  UiDialogueConfirmation,
  UiMessage,
} from '@app/ui-wrapper';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import {
  BrouillonRecette,
  Correspondance,
  ErreurSaisie,
  RecetteSaisie,
  validerSaisie,
  versLignesAffichees,
} from '../state/recettes';
import { Texte, messageDeChamp } from './messages';

interface LigneIngredientEditee {
  readonly cle: number;
  readonly quantite: WritableSignal<string>;
  readonly unite: WritableSignal<string>;
  readonly nom: WritableSignal<string>;
}

interface LigneEtapeEditee {
  readonly cle: number;
  readonly texte: WritableSignal<string>;
}

let suivante = 0;
const ingredient = (quantite = '', unite = '', nom = ''): LigneIngredientEditee => ({
  cle: ++suivante,
  quantite: signal(quantite),
  unite: signal(unite),
  nom: signal(nom),
});
const etape = (texte = ''): LigneEtapeEditee => ({ cle: ++suivante, texte: signal(texte) });

/**
 * The recipe form, shared by "Nouvelle recette" and "Modifier": title, portions, ingredient and
 * step rows (add, remove), its action bar (Annuler, Enregistrer) and its two confirmations
 * (leave without saving, reload the recipe). It checks the draft with the domain's rules and emits
 * what to send; it keeps, for the last send, which displayed row each sent index came from, so a
 * server 400 shows under the row the person sees.
 */
@Component({
  selector: 'app-formulaire-recette',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiBarreActions, UiBouton, UiChampTexte, UiDialogueConfirmation, UiMessage, TranslocoPipe],
  templateUrl: './formulaire-recette.html',
  styleUrl: './formulaire-recette.css',
  host: { '(window:beforeunload)': 'avantDechargement($event)' },
})
export class FormulaireRecette {
  /** The draft the form starts from; a new value replaces what is typed (after a reload). */
  readonly valeurInitiale = input.required<BrouillonRecette>();
  /** Field errors of a 400, with the indexes of the arrays sent. */
  readonly erreursServeur = input<readonly ErreurSaisie[]>([]);
  readonly envoiEnCours = input(false);
  /** A message about the last save, shown above the buttons and announced. */
  readonly message = input<Texte | null>(null);
  /** Offers "Recharger la recette" under the message (after a 409). */
  readonly rechargementPossible = input(false);
  /** Puts the focus in the title field when the form opens. */
  readonly focusAuTitre = input(false);
  readonly enregistrer = output<RecetteSaisie>();
  readonly annuler = output<void>();
  /** The person confirmed replacing the draft with the recipe as saved. */
  readonly recharger = output<void>();

  protected readonly titre = signal('');
  protected readonly portions = signal('');
  protected readonly ingredients = signal<readonly LigneIngredientEditee[]>([]);
  protected readonly etapes = signal<readonly LigneEtapeEditee[]>([]);
  protected readonly erreurs = signal<ReadonlyMap<string, ErreurSaisie>>(new Map());
  protected readonly dialogueSortie = signal(false);
  protected readonly dialogueRechargement = signal(false);

  private readonly brouillon = computed<BrouillonRecette>(() => ({
    titre: this.titre(),
    portions: this.portions(),
    ingredients: this.ingredients().map((l) => ({ quantite: l.quantite(), unite: l.unite(), nom: l.nom() })),
    etapes: this.etapes().map((e) => e.texte()),
  }));
  private readonly depart = signal('');
  /** Whether what is typed differs from what the form started from. */
  readonly modifie = computed(() => JSON.stringify(this.brouillon()) !== this.depart());
  /** Set after a successful save: leaving no longer asks. */
  private libere = false;

  private readonly transloco = inject(TranslocoService);
  private readonly injector = inject(Injector);
  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly champs = viewChildren(UiChampTexte);
  private readonly hotesChamps = viewChildren(UiChampTexte, { read: ElementRef });
  private readonly champTitre = viewChild.required<UiChampTexte>('champTitre');
  private readonly ajouterIngredientBouton = viewChild.required<UiBouton>('ajouterIngredientBouton');
  private readonly ajouterEtapeBouton = viewChild.required<UiBouton>('ajouterEtapeBouton');
  private correspondance: Correspondance | null = null;
  private resoudreSortie: ((quitter: boolean) => void) | null = null;

  constructor() {
    // effect: a new starting draft (first load, or a reload after a 409) replaces the typed one.
    effect(() => {
      const initiale = this.valeurInitiale();
      untracked(() => this.remplir(initiale));
    });
    // effect: a 400 from the server is moved onto the rows displayed, then focus goes to the first.
    effect(() => {
      const serveur = this.erreursServeur();
      untracked(() => {
        if (serveur.length === 0 || !this.correspondance) return;
        this.afficherErreurs(versLignesAffichees(serveur, this.correspondance));
      });
    });
    afterNextRender(() => {
      if (this.focusAuTitre()) this.champTitre().focus();
    });
  }

  /** Asks "Quitter sans enregistrer ?"; resolves true when the person leaves. */
  confirmerSortie(): Promise<boolean> {
    this.resoudreSortie?.(false);
    this.dialogueSortie.set(true);
    return new Promise((resoudre) => (this.resoudreSortie = resoudre));
  }

  /** After a successful save: leaving no longer asks. */
  liberer(): void {
    this.libere = true;
  }

  /** Whether leaving now would lose what was typed. */
  aDesModifications(): boolean {
    return !this.libere && this.modifie();
  }

  protected repondreSortie(quitter: boolean): void {
    this.dialogueSortie.set(false);
    this.resoudreSortie?.(quitter);
    this.resoudreSortie = null;
  }

  protected confirmerRechargement(): void {
    this.dialogueRechargement.set(false);
    this.recharger.emit();
  }

  protected avantDechargement(evenement: BeforeUnloadEvent): void {
    if (!this.aDesModifications()) return;
    evenement.preventDefault();
    // Older browsers show their own "leave site?" alert only when returnValue is set.
    evenement.returnValue = '';
  }

  protected texteErreur(cle: string): string | null {
    const erreur = this.erreurs().get(cle);
    if (!erreur) return null;
    const { cle: cleTexte, params = {} } = messageDeChamp(erreur);
    const traduits = Object.fromEntries(
      Object.entries(params).map(([nom, valeur]) => [nom, nom === 'quoi' ? this.transloco.translate(String(valeur)) : valeur]),
    );
    return this.transloco.translate(cleTexte, traduits);
  }

  protected ajouterIngredient(): void {
    const ligne = ingredient();
    this.ingredients.update((lignes) => [...lignes, ligne]);
    this.focaliserLigne(`i${ligne.cle}`);
  }

  protected retirerIngredient(index: number): void {
    const lignes = this.ingredients().filter((_, i) => i !== index);
    this.ingredients.set(lignes);
    const voisine = lignes[index - 1] ?? lignes[0];
    if (voisine) this.focaliserLigne(`i${voisine.cle}`);
    else afterNextRender(() => this.ajouterIngredientBouton().focus(), { injector: this.injector });
  }

  protected ajouterEtape(): void {
    const ligne = etape();
    this.etapes.update((lignes) => [...lignes, ligne]);
    this.focaliserLigne(`e${ligne.cle}`);
  }

  protected retirerEtape(index: number): void {
    const lignes = this.etapes().filter((_, i) => i !== index);
    this.etapes.set(lignes);
    const voisine = lignes[index - 1] ?? lignes[0];
    if (voisine) this.focaliserLigne(`e${voisine.cle}`);
    else afterNextRender(() => this.ajouterEtapeBouton().focus(), { injector: this.injector });
  }

  protected soumettre(): void {
    if (this.envoiEnCours()) return;
    const resultat = validerSaisie(this.brouillon());
    if (!resultat.valide) {
      this.correspondance = null;
      this.afficherErreurs(resultat.erreurs);
      return;
    }
    this.erreurs.set(new Map());
    this.correspondance = resultat.correspondance;
    this.enregistrer.emit(resultat.saisie);
  }

  private remplir(brouillon: BrouillonRecette): void {
    this.titre.set(brouillon.titre);
    this.portions.set(brouillon.portions);
    this.ingredients.set(brouillon.ingredients.map((l) => ingredient(l.quantite, l.unite, l.nom)));
    this.etapes.set(brouillon.etapes.map((t) => etape(t)));
    this.erreurs.set(new Map());
    this.correspondance = null;
    this.depart.set(JSON.stringify(this.brouillon()));
  }

  /** Errors on displayed rows → keyed by the rows' stable keys; focus to the first one. */
  private afficherErreurs(erreurs: readonly ErreurSaisie[]): void {
    const parCle = new Map<string, ErreurSaisie>();
    for (const erreur of erreurs) {
      const cle = this.cleDuChamp(erreur.champ);
      if (cle && !parCle.has(cle)) parCle.set(cle, erreur);
    }
    this.erreurs.set(parCle);
    afterNextRender(() => this.focaliserPremiereErreur(), { injector: this.injector });
  }

  /** "ingredients[2].nom" → "i<row key>.nom"; null when no displayed field matches. */
  private cleDuChamp(champ: string): string | null {
    if (['titre', 'portions', 'ingredients', 'etapes'].includes(champ)) return champ;
    const m = /^(ingredients|etapes)\[(\d+)\]\.(quantite|unite|nom|texte)$/.exec(champ);
    if (!m) return null;
    const ligne = (m[1] === 'ingredients' ? this.ingredients() : this.etapes())[Number(m[2])];
    return ligne ? `${m[1] === 'ingredients' ? 'i' : 'e'}${ligne.cle}.${m[3]}` : null;
  }

  private focaliserPremiereErreur(): void {
    const premier = this.hote.nativeElement.querySelector<HTMLElement>('[data-erreur="true"]');
    if (!premier) return;
    const index = this.hotesChamps().findIndex((h) => h.nativeElement === premier);
    if (index >= 0) this.champs()[index].focus();
    else premier.focus();
  }

  private focaliserLigne(ligne: string): void {
    afterNextRender(
      () => {
        const conteneur = this.hote.nativeElement.querySelector(`[data-ligne="${ligne}"]`);
        const index = this.hotesChamps().findIndex((h) => conteneur?.contains(h.nativeElement));
        if (index >= 0) this.champs()[index].focus();
      },
      { injector: this.injector },
    );
  }
}
