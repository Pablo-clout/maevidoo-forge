import { ChangeDetectionStrategy, Component, Injector, afterNextRender, computed, inject } from '@angular/core';
import { FocusArrivee } from '../../core/navigation/focus-arrivee';
import { RecettesFacade } from '../state/recettes';
import { EtatListe, ListeVue } from './liste-vue';

/** "Mes recettes" (/recettes): loads the list on arrival. */
@Component({
  selector: 'app-liste-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ListeVue],
  template: `<app-liste-vue [etat]="etat()" [recettes]="facade.liste()" (reessayer)="reessayer()" />`,
  styleUrl: '../ecran.css',
})
export class ListeContainer {
  protected readonly facade = inject(RecettesFacade);

  protected readonly etat = computed<EtatListe>(() => {
    const recettes = this.facade.liste();
    switch (this.facade.statutListe()) {
      case 'error':
        return 'erreur';
      case 'success':
        return recettes.length === 0 ? 'vide' : 'liste';
      default:
        // reloading a list already known (after a removal) keeps it on screen
        return recettes.length > 0 ? 'liste' : 'chargement';
    }
  });

  private readonly focus = inject(FocusArrivee);
  private readonly injector = inject(Injector);

  constructor() {
    this.facade.load();
  }

  protected reessayer(): void {
    this.facade.load();
    // the "Réessayer" button that had the focus goes away: the focus goes to the heading
    afterNextRender(() => this.focus.versLeTitre(), { injector: this.injector });
  }
}
