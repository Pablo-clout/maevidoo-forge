import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { take } from 'rxjs';

/**
 * Document title: a route's `title` is a Transloco key, translated here. A screen whose title
 * depends on its data (a recipe's title) sets it with `TitreDocument.definir()` once loaded.
 */
@Injectable({ providedIn: 'root' })
export class TitreDocument extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly transloco = inject(TranslocoService);

  override updateTitle(etat: RouterStateSnapshot): void {
    const cle = this.buildTitle(etat);
    if (cle) this.traduire(cle);
  }

  /** Sets the document title from a key and its parameters. */
  traduire(cle: string, params: Record<string, string | number> = {}): void {
    this.transloco
      .selectTranslate<string>(cle, params)
      .pipe(take(1))
      .subscribe((texte) => this.title.setTitle(texte));
  }

  /** Sets the document title to a text the data gives (a recipe's title). */
  definir(texte: string): void {
    this.title.setTitle(texte);
  }
}
