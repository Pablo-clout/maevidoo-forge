import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { UiMessage } from '@app/ui-wrapper';
import { TranslocoPipe } from '@jsverse/transloco';
import { Annonceur } from './core/annonces/annonceur';
import { FocusArrivee } from './core/navigation/focus-arrivee';

/** App shell: the main region, the app-wide confirmation (announced), the router outlet. */
@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, UiMessage, TranslocoPipe],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly annonceur = inject(Annonceur);

  constructor() {
    inject(FocusArrivee).demarrer();
  }
}
