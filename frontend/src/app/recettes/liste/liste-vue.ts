import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiBarreActions, UiBouton, UiChargement, UiLien, UiMessage } from '@app/ui-wrapper';
import { TranslocoPipe } from '@jsverse/transloco';
import { EnteteEcran } from '../entete/entete-ecran';
import { RecetteResume } from '../state/recettes';

/** What the list screen shows. */
export type EtatListe = 'chargement' | 'erreur' | 'vide' | 'liste';

/** The list of recipes (presentational): title and portions of each, its empty and error states. */
@Component({
  selector: 'app-liste-vue',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EnteteEcran, UiBarreActions, UiBouton, UiChargement, UiLien, UiMessage, TranslocoPipe],
  template: `
    <app-entete-ecran [titre]="'liste.titre' | transloco" [retourListe]="false" />
    <div class="contenu">
      @switch (etat()) {
        @case ('chargement') {
          <ui-chargement [libelle]="'liste.chargement' | transloco" />
        }
        @case ('erreur') {
          <ui-message variante="erreur" annonce="alerte">
            <p>{{ 'liste.erreur' | transloco }}</p>
            <ui-bouton (appui)="reessayer.emit()">{{ 'commun.reessayer' | transloco }}</ui-bouton>
          </ui-message>
        }
        @case ('vide') {
          <p class="vide">{{ 'liste.vide' | transloco }}</p>
        }
        @case ('liste') {
          <ul class="recettes">
            @for (recette of recettes(); track recette.id) {
              <li>
                <ui-lien [vers]="['/recettes', recette.id]" variante="carte" [pleineLargeur]="true">
                  <span class="recette__titre">{{ recette.titre }}</span>&ngsp;<span class="recette__portions">{{
                    (recette.portions < 2 ? 'commun.portions.une' : 'commun.portions.plusieurs') | transloco: { nombre: recette.portions }
                  }}</span>
                </ui-lien>
              </li>
            }
          </ul>
        }
      }
    </div>
    <ui-barre-actions>
      @if (etat() === 'vide') {
        <ui-lien vers="/recettes/nouvelle" variante="principal" [pleineLargeur]="true">{{ 'liste.ajouterPremiere' | transloco }}</ui-lien>
      } @else {
        <ui-lien vers="/recettes/nouvelle" variante="principal" [pleineLargeur]="true">{{ 'liste.nouvelle' | transloco }}</ui-lien>
      }
    </ui-barre-actions>
  `,
  styleUrl: '../ecran.css',
})
export class ListeVue {
  readonly etat = input.required<EtatListe>();
  readonly recettes = input<readonly RecetteResume[]>([]);
  readonly reessayer = output<void>();
}
