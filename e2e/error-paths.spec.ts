import { expect, test } from '@playwright/test';
import { installApiMocks, SessionMode } from './api-mocks';

/**
 * What each screen does when its main data request fails. The expected behaviour is the
 * page's error panel (`app-error-panel`) instead of a skeleton that never ends.
 *
 * Cases listed in KNOWN_FAILURES are ACC-011 / Azure DevOps #3115 as recorded on
 * 21 Nov 2026: they are marked `test.fail()`, so they pass while the bug exists and turn red
 * ("expected to fail but passed") the moment it is fixed — remove them from the list then.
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

/**
 * `${path} ${failure}` — see the header comment. Recorded 21 Nov 2026: every case stays on its
 * loading skeleton, and the console shows `ResourceValueError: Resource is currently in an error
 * state` (the template reads `resource.value()` while the resource is in error).
 */
const KNOWN_FAILURES = new Set<string>(
  PAGES.flatMap((target) => FAILURES.map((failure) => `${target.path} ${failure}`)),
);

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
      await expect(
        page.locator('app-error-panel'),
        `page errors: ${pageErrors.join(' | ') || 'none'}`,
      ).toBeVisible({ timeout: 8_000 });
      await expect(page.locator('.ui-skeleton')).toHaveCount(0);
    });
  }
}
