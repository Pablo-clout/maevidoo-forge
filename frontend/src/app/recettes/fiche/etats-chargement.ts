import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiBouton, UiChargement, UiLien } from '@app/ui-wrapper';
import { TranslocoPipe } from '@jsverse/transloco';
import { EnteteEcran } from '../entete/entete-ecran';

/** How opening a recipe went, when it is not there to show. */
export type EtatOuverture = 'chargement' | 'introuvable' | 'erreur';

/**
 * The states of a screen that opens one recipe (its card, its change form) before it can show it:
 * loading (after 300 ms), not found (404 or an id that is not a number), error with "Réessayer".
 * The heading says the state, so arriving on it (focus on the h1) reads it out.
 */
@Component({
  selector: 'app-etats-chargement',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EnteteEcran, UiBouton, UiChargement, UiLien, TranslocoPipe],
  template: `
    @switch (etat()) {
      @case ('chargement') {
        <div class="contenu"><ui-chargement [libelle]="'fiche.chargement' | transloco" /></div>
      }
      @case ('introuvable') {
        <app-entete-ecran [titre]="'fiche.introuvable' | transloco" />
        <div class="contenu">
          <ui-lien vers="/recettes">{{ 'fiche.retourListe' | transloco }}</ui-lien>
        </div>
      }
      @case ('erreur') {
        <app-entete-ecran [titre]="'fiche.erreur' | transloco" />
        <div class="contenu">
          <div><ui-bouton (appui)="reessayer.emit()">{{ 'commun.reessayer' | transloco }}</ui-bouton></div>
        </div>
      }
    }
  `,
  styleUrl: '../ecran.css',
})
export class EtatsChargement {
  readonly etat = input.required<EtatOuverture>();
  readonly reessayer = output<void>();
}
