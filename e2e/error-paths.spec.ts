import { expect, test } from '@playwright/test';
import { installApiMocks, SessionMode } from './api-mocks';

/**
 * What each screen does when its main data request fails: the page's error panel instead of a
 * skeleton that never ends (ACC-011 / Azure DevOps #3115). A refusal (403) says the user has no
 * access and offers no retry; a server error or a dropped connection offers "Try again".
 *
 * Until 22 Nov 2026 all 21 cases froze (`ResourceValueError`); they were recorded here as
 * known failures and turned green with the fix. KNOWN_FAILURES is kept for future regressions
 * that have to be recorded before they are fixed.
 */

type Failure = '403' | '500' | 'offline';

const PAGES: { path: string; session: SessionMode; endpoint: string }[] = [
  { path: '/members', session: 'active', endpoint: '/memberships' },
  { path: '/roles', session: 'active', endpoint: '/roles' },
  { path: '/teams', session: 'active', endpoint: '/teams/tree' },
  { path: '/my-access', session: 'active', endpoint: '/me/access' },
  { path: '/account', session: 'active', endpoint: '/me/sessions' },
  { path: '/onboarding/company', session: 'onboarding', endpoint: '/tenant' },
  {
    path: '/onboarding/package',
    session: 'onboarding',
    endpoint: '/subscriptions/available-packages',
  },
];

const FAILURES: Failure[] = ['403', '500', 'offline'];

/** `${path} ${failure}` cases marked `test.fail()` — see the header comment. */
const KNOWN_FAILURES = new Set<string>([]);

for (const target of PAGES) {
  for (const failure of FAILURES) {
    const name = `${target.path} ${failure}`;
    test(`load failure ${name} shows the error panel`, async ({ page }) => {
      test.fail(KNOWN_FAILURES.has(name), 'ACC-011 (#3115): page freezes on load failure');
      await page.addInitScript(() => {
        localStorage.setItem('brooch.lang', 'en');
        document.cookie = 'brooch.lang=en; path=/';
      });
      const pageErrors: string[] = [];
      page.on('pageerror', (error) => pageErrors.push(String(error).split('\n')[0]));
      page.on('console', (message) => {
        if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
          pageErrors.push(message.text().split('\n')[0].slice(0, 160));
        }
      });
      await installApiMocks(page, target.session);
      let failedRequests = 0;
      // Registered after the mocks, so it takes precedence for this one endpoint.
      await page.route(`https://stg.api.brooch.sa/api/v1${target.endpoint}`, async (route) => {
        const request = route.request();
        if (request.method() === 'OPTIONS') {
          await route.fallback();
          return;
        }
        failedRequests += 1;
        if (failure === 'offline') {
          await route.abort('internetdisconnected');
          return;
        }
        const status = Number(failure);
        await route.fulfill({
          status,
          contentType: 'application/json',
          headers: {
            'access-control-allow-origin': request.headers()['origin'] ?? '*',
            'access-control-allow-credentials': 'true',
          },
          body: JSON.stringify({
            status,
            code: status === 403 ? 'Auth.Forbidden' : 'Server.Error',
            message: { en: 'Request failed', ar: 'فشل الطلب' },
          }),
        });
      });
      await page.goto(target.path);
      // The failure really reached the page — this test must not fail for the wrong reason.
      await expect.poll(() => failedRequests, { timeout: 10_000 }).toBeGreaterThan(0);
      const panel = page.locator('app-error-panel');
      await expect(panel, `page errors: ${pageErrors.join(' | ') || 'none'}`).toBeVisible({
        timeout: 8_000,
      });
      await expect(page.locator('.ui-skeleton')).toHaveCount(0);
      // No stat cards: zeros for data that never arrived would read as facts.
      await expect(page.locator('app-list-stats')).toHaveCount(0);
      if (failure === '403') {
        await expect(panel).toContainText("You don't have access to this page.");
        await expect(panel.getByRole('button')).toHaveCount(0);
      } else {
        await expect(panel).toContainText('This list could not be loaded.');
        await expect(panel.getByRole('button', { name: 'Try again' })).toBeVisible();
      }
      expect(pageErrors, 'no errors in the console').toEqual([]);
    });
  }
}
