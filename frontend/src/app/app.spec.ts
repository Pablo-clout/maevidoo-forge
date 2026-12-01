import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { Announcer } from './core/announcements/announcer';
import { text, testTranslations } from './core/i18n/transloco-test';

describe('App shell', () => {
  it('shows and announces an app-wide confirmation for at least 5 s, then hides it', async () => {
    TestBed.configureTestingModule({ imports: [App, testTranslations()], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    vi.useFakeTimers();
    try {
      TestBed.inject(Announcer).announce('list.deleted');
      fixture.detectChanges();
      const region = (fixture.nativeElement as HTMLElement).querySelector('[role="status"]');
      expect(region?.textContent).toContain(text('list.deleted'));
      vi.advanceTimersByTime(5000);
      fixture.detectChanges();
      expect(region?.textContent).toContain(text('list.deleted'));
      vi.advanceTimersByTime(3000);
      fixture.detectChanges();
      expect(region?.textContent?.trim()).toBe('');
    } finally {
      vi.useRealTimers();
    }
  });
});
