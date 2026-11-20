import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { ApplicationCard } from './application-card';
import { LauncherApplication } from './application-catalogue';

function card(overrides: Partial<LauncherApplication>): LauncherApplication {
  return {
    code: 'los',
    accent: 'var(--app-los)',
    mark: '/images/apps/los-mark.svg',
    markDark: '/images/apps/los-mark-dark.svg',
    markWithTagline: false,
    line: '/images/apps/los-line.svg',
    lineDark: '/images/apps/los-line-dark.svg',
    active: true,
    launchable: true,
    url: 'https://listing.brooch.example',
    isCurrent: false,
    ...overrides,
  };
}

function render(app: LauncherApplication): HTMLElement {
  TestBed.configureTestingModule({
    imports: [ApplicationCard],
    providers: [
      provideZonelessChangeDetection(),
      provideTranslateService({ lang: 'en', fallbackLang: 'en' }),
    ],
  });
  const fixture = TestBed.createComponent(ApplicationCard);
  fixture.componentRef.setInput('app', app);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

const images = (root: HTMLElement): string[] =>
  Array.from(root.querySelectorAll('img')).map((img) => img.getAttribute('src') ?? '');

describe('ApplicationCard', () => {
  it('draws the product line under a product card', () => {
    expect(images(render(card({})))).toContain('/images/apps/los-line.svg');
  });

  it('draws no product line when the app has none (Administration)', () => {
    const root = render(
      card({
        code: 'administration',
        mark: '/images/apps/administration-mark.svg',
        markDark: '/images/apps/administration-mark-dark.svg',
        markWithTagline: true,
        line: null,
        lineDark: null,
      }),
    );
    expect(images(root)).toContain('/images/apps/administration-mark.svg');
    expect(root.querySelector('img[data-tagline]')?.getAttribute('height')).toBe('40');
    expect(images(root).some((src) => src.includes('-line'))).toBe(false);
  });
});
