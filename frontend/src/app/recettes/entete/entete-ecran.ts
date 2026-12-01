import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { UiLien } from '@app/ui-wrapper';
import { TranslocoPipe } from '@jsverse/transloco';

/** Header of a recettes screen: the "Mes recettes" link back to the list (optional), then the h1. */
@Component({
  selector: 'app-entete-ecran',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiLien, TranslocoPipe],
  template: `<header class="entete">
    @if (retourListe()) {
      <ui-lien vers="/recettes" variante="retour">{{ 'commun.mesRecettes' | transloco }}</ui-lien>
    }
    <h1 class="titre" tabindex="-1">{{ titre() }}</h1>
    <ng-content />
  </header>`,
  styles: `
    .entete {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: var(--espace-2);
      max-width: calc(var(--colonne) + 2 * var(--gouttiere));
      margin: 0 auto;
      padding: var(--espace-4) var(--gouttiere) 0;
    }
    .titre {
      margin-top: var(--espace-2);
    }
  `,
})
export class EnteteEcran {
  readonly titre = input.required<string>();
  readonly retourListe = input(true);
}
