import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { UiMessage } from '@app/ui-wrapper';
import { TranslocoPipe } from '@jsverse/transloco';
import { Announcer } from './core/announcements/announcer';
import { FocusArrival } from './core/navigation/focus-arrival';

/** App shell: the main region, the app-wide confirmation (announced), the router outlet. */
@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, UiMessage, TranslocoPipe],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly announcer = inject(Announcer);

  constructor() {
    inject(FocusArrival).start();
  }
}
