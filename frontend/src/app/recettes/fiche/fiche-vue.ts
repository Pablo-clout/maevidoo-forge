import { ChangeDetectionStrategy, Component, computed, input, output, viewChild } from '@angular/core';
import { UiBarreActions, UiBouton, UiDialogueConfirmation, UiLien, UiMessage } from '@app/ui-wrapper';
import { TranslocoPipe } from '@jsverse/transloco';
import { EnteteEcran } from '../entete/entete-ecran';
import { Recette, formaterIngredient } from '../state/recettes';

/** A recipe's card (presentational): ingredients, numbered steps, "Modifier" and "Supprimer". */
@Component({
  selector: 'app-fiche-vue',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EnteteEcran, UiBarreActions, UiBouton, UiDialogueConfirmation, UiLien, UiMessage, TranslocoPipe],
  template: `
    <app-entete-ecran [titre]="recette().titre">
      <p class="portions">
        {{ (recette().portions < 2 ? 'commun.portions.une' : 'commun.portions.plusieurs') | transloco: { nombre: recette().portions } }}
      </p>
    </app-entete-ecran>
    <div class="contenu">
      <section class="section" aria-labelledby="fiche-ingredients">
        <h2 id="fiche-ingredients">{{ 'fiche.ingredients' | transloco }}</h2>
        <ul class="ingredients">
          @for (ligne of ingredients(); track $index) {
            <li>{{ ligne }}</li>
          }
        </ul>
      </section>
      <section class="section" aria-labelledby="fiche-etapes">
        <h2 id="fiche-etapes">{{ 'fiche.etapes' | transloco }}</h2>
        <ol class="etapes">
          @for (etape of recette().etapes; track $index) {
            <li class="etape">{{ etape.texte }}</li>
          }
        </ol>
      </section>
    </div>
    <ui-barre-actions>
      @if (echecSuppression()) {
        <ui-message barre-message variante="erreur" annonce="alerte">
          <p>{{ 'fiche.suppression.echec' | transloco }}</p>
        </ui-message>
      }
      <ui-bouton #supprimer [pleineLargeur]="true" variante="danger" (appui)="demanderSuppression.emit()">{{
        'fiche.supprimer' | transloco
      }}</ui-bouton>
      <ui-lien [vers]="['/recettes', recette().id, 'modifier']" variante="principal" [pleineLargeur]="true">{{
        'fiche.modifier' | transloco
      }}</ui-lien>
    </ui-barre-actions>
    <ui-dialogue-confirmation
      [ouvert]="confirmation()"
      [titre]="'fiche.suppression.titre' | transloco: { titre: recette().titre }"
      [texte]="'fiche.suppression.texte' | transloco"
      [libelleAnnuler]="'fiche.suppression.annuler' | transloco"
      [libelleConfirmer]="'fiche.suppression.confirmer' | transloco"
      variante="danger"
      [occupe]="suppressionEnCours()"
      (annuler)="annulerSuppression.emit()"
      (confirmer)="confirmerSuppression.emit()"
    />
  `,
  styleUrl: '../ecran.css',
})
export class FicheVue {
  readonly recette = input.required<Recette>();
  readonly confirmation = input(false);
  readonly suppressionEnCours = input(false);
  readonly echecSuppression = input(false);
  readonly demanderSuppression = output<void>();
  readonly annulerSuppression = output<void>();
  readonly confirmerSuppression = output<void>();

  protected readonly ingredients = computed(() => this.recette().ingredients.map(formaterIngredient));
  private readonly boutonSupprimer = viewChild.required<UiBouton>('supprimer');

  /** Puts the focus back on "Supprimer". */
  focusSupprimer(): void {
    this.boutonSupprimer().focus();
  }
}
