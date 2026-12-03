import { ModuleWithProviders } from '@angular/core';
import { TranslocoTestingModule } from '@jsverse/transloco';
import fr from '../../../../public/i18n/fr.json';

/**
 * For specs: Transloco with the real public/i18n/fr.json, preloaded: specs read the texts the
 * person reads. Put it in `imports` of TestBed.
 */
export function testTranslations(): ModuleWithProviders<TranslocoTestingModule> {
  return TranslocoTestingModule.forRoot({
    langs: { fr },
    translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr', reRenderOnLangChange: false },
    preloadLangs: true,
  });
}

/** The French text of a key, read from fr.json (for assertions). */
export function text(key: string, params: Record<string, string | number> = {}): string {
  const value = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], fr);
  if (typeof value !== 'string') throw new Error(`Key missing from fr.json: ${key}`);
  return value.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, name: string) => String(params[name] ?? ''));
}
