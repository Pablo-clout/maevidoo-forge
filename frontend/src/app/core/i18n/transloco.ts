import { HttpClient } from '@angular/common/http';
import { EnvironmentProviders, Injectable, inject, isDevMode } from '@angular/core';
import { Translation, TranslocoLoader, provideTransloco } from '@jsverse/transloco';

/** Loads public/i18n/<lang>.json, the only place the app's texts are written. */
@Injectable({ providedIn: 'root' })
export class TranslationLoader implements TranslocoLoader {
  private readonly http = inject(HttpClient);

  getTranslation(lang: string) {
    return this.http.get<Translation>(`/i18n/${lang}.json`);
  }
}

/** Transloco for the app: French only for now, texts loaded over HTTP. */
export function provideTranslations(): EnvironmentProviders[] {
  return provideTransloco({
    config: {
      availableLangs: ['fr'],
      defaultLang: 'fr',
      fallbackLang: 'fr',
      reRenderOnLangChange: false,
      prodMode: !isDevMode(),
      missingHandler: { logMissingKey: true },
    },
    loader: TranslationLoader,
  });
}
