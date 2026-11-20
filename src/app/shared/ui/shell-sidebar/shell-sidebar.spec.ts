import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { ShellSidebar } from './shell-sidebar';

/** The shell sidebar: the Brooch logo and labelled menu open, its mark, icons and initial collapsed. */
describe('ShellSidebar', () => {
  async function render(collapsed: boolean) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideTranslateService({ fallbackLang: 'en', lang: 'en' })],
    });
    const fixture = TestBed.createComponent(ShellSidebar);
    fixture.componentRef.setInput('collapsed', collapsed);
    fixture.componentRef.setInput('userName', 'Layan Alhassan');
    fixture.componentRef.setInput('userInitial', 'L');
    fixture.componentRef.setInput('groups', [
      {
        labelKey: 'shell.nav.workspace',
        items: [
          { route: '/applications', labelKey: 'shell.applications', icon: 'applications' },
          { route: '/account', labelKey: 'shell.account', icon: 'account' },
        ],
      },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the white Brooch logo with its tagline and every page with its label', async () => {
    const el = await render(false);
    expect(el.querySelector('[data-ui="sidebar-logo"]')?.getAttribute('src')).toBe(
      '/assets/brand/brooch-logo-tagline-white.svg',
    );
    expect(Array.from(el.querySelectorAll('nav a')).map((a) => a.getAttribute('href'))).toEqual([
      '/applications',
      '/account',
    ]);
    expect(el.querySelector('[data-ui="sidebar-user"]')).toBeNull();
  });

  it('collapses to the white mark, one named icon per page and the person’s initial', async () => {
    const el = await render(true);
    expect(el.querySelector('[data-ui="sidebar-logo"]')).toBeNull();
    expect(el.querySelector('[data-ui="sidebar-mark"]')?.getAttribute('src')).toBe(
      '/assets/brand/brooch-mark-white.svg',
    );
    const links = Array.from(el.querySelectorAll('nav a'));
    expect(links.map((a) => a.getAttribute('aria-label'))).toEqual([
      'shell.applications',
      'shell.account',
    ]);
    expect(el.querySelector('[data-ui="sidebar-user"]')?.textContent).toContain('L');
  });
});
