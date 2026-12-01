import { ModuleWithProviders } from '@angular/core';
import { TranslocoTestingModule } from '@jsverse/transloco';
import fr from '../../../../public/i18n/fr.json';

/**
 * For specs: Transloco with the real public/i18n/fr.json, preloaded — specs read the texts the
 * person reads. Put it in `imports` of TestBed.
 */
export function traductionsDeTest(): ModuleWithProviders<TranslocoTestingModule> {
  return TranslocoTestingModule.forRoot({
    langs: { fr },
    translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr', reRenderOnLangChange: false },
    preloadLangs: true,
  });
}

/** The French text of a key, read from fr.json (for assertions). */
export function texte(cle: string, params: Record<string, string | number> = {}): string {
  const valeur = cle.split('.').reduce<unknown>((noeud, partie) => (noeud as Record<string, unknown>)?.[partie], fr);
  if (typeof valeur !== 'string') throw new Error(`Clé absente de fr.json : ${cle}`);
  return valeur.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, nom: string) => String(params[nom] ?? ''));
}
