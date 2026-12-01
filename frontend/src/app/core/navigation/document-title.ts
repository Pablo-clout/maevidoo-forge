import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { take } from 'rxjs';

/**
 * Document title: a route's `title` is a Transloco key, translated here. A screen whose title
 * depends on its data (a recipe's title) sets it with `TitleDocument.definir()` once loaded.
 */
@Injectable({ providedIn: 'root' })
export class TitleDocument extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly transloco = inject(TranslocoService);

  override updateTitle(state: RouterStateSnapshot): void {
    const key = this.buildTitle(state);
    if (key) this.translate(key);
  }

  /** Sets the document title from a key and its parameters. */
  translate(key: string, params: Record<string, string | number> = {}): void {
    this.transloco
      .selectTranslate<string>(key, params)
      .pipe(take(1))
      .subscribe((text) => this.title.setTitle(text));
  }

  /** Sets the document title to a text the data gives (a recipe's title). */
  definir(text: string): void {
    this.title.setTitle(text);
  }
}
