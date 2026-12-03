import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { TranslocoService } from '@jsverse/transloco';
import { Subject } from 'rxjs';
import { TitleDocument } from './document-title';

describe('TitleDocument', () => {
  it('a title set from the data is never overwritten by a translation that arrives later', () => {
    const translation = new Subject<string>();
    TestBed.configureTestingModule({
      providers: [{ provide: TranslocoService, useValue: { selectTranslate: () => translation } }],
    });
    const documentTitle = TestBed.inject(TitleDocument);
    documentTitle.translate('titles.cook');
    documentTitle.set('Crêpes');
    translation.next('Mode cuisine');
    expect(TestBed.inject(Title).getTitle()).toBe('Crêpes');
  });
});
