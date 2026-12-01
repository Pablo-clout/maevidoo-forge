import { ModuleWithProviders } from '@angular/core';
import { TranslocoTestingModule } from '@jsverse/transloco';
import en from '../../../../public/i18n/en.json';

/**
 * For specs: Transloco with the real public/i18n/en.json, preloaded: specs read the texts the
 * person reads. Put it in `imports` of TestBed.
 */
export function testTranslations(): ModuleWithProviders<TranslocoTestingModule> {
  return TranslocoTestingModule.forRoot({
    langs: { en },
    translocoConfig: { availableLangs: ['en'], defaultLang: 'en', reRenderOnLangChange: false },
    preloadLangs: true,
  });
}

/** The English text of a key, read from en.json (for assertions). */
export function text(key: string, params: Record<string, string | number> = {}): string {
  const value = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], en);
  if (typeof value !== 'string') throw new Error(`Key missing from en.json: ${key}`);
  return value.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, name: string) => String(params[name] ?? ''));
}
