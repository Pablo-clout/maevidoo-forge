import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { Annonceur } from './core/annonces/annonceur';
import { texte, traductionsDeTest } from './core/i18n/transloco-test';

describe('App shell', () => {
  it('shows and announces an app-wide confirmation for at least 5 s, then hides it', async () => {
    TestBed.configureTestingModule({ imports: [App, traductionsDeTest()], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    vi.useFakeTimers();
    try {
      TestBed.inject(Annonceur).annoncer('liste.supprimee');
      fixture.detectChanges();
      const region = (fixture.nativeElement as HTMLElement).querySelector('[role="status"]');
      expect(region?.textContent).toContain(texte('liste.supprimee'));
      vi.advanceTimersByTime(5000);
      fixture.detectChanges();
      expect(region?.textContent).toContain(texte('liste.supprimee'));
      vi.advanceTimersByTime(3000);
      fixture.detectChanges();
      expect(region?.textContent?.trim()).toBe('');
    } finally {
      vi.useRealTimers();
    }
  });
});
