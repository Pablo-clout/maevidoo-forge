import { provideHttpClient } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  TitleStrategy,
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withRouterConfig,
} from '@angular/router';
import { routes } from './app.routes';
import { provideTranslations } from './core/i18n/transloco';
import { TitleDocument } from './core/navigation/document-title';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(),
    provideRouter(
      routes,
      // A navigation refused by a guard (back button on a form with changes) leaves the URL as it was.
      withRouterConfig({ canceledNavigationResolution: 'computed' }),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
      // The query parameters of a screen (the list's ?q=&category=&tag=) arrive as its inputs.
      withComponentInputBinding(),
    ),
    { provide: TitleStrategy, useExisting: TitleDocument },
    provideTranslations(),
  ],
};
