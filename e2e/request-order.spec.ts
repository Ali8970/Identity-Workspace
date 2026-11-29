import { expect, Page, test } from '@playwright/test';
import { installApiMocks, SessionMode } from './api-mocks';

/**
 * Pins the API calls each screen makes, in order, so a change cannot add, drop or reorder a
 * request without this test noticing. Recorded from the app as it behaved on 21 Nov 2026
 * (stg @ d37131a), identical over repeated runs. Calls are "METHOD /path" with the `/api/v1`
 * prefix removed; CORS preflights are ignored. A change that is meant to alter requests (for
 * example a performance fix) updates the expected list in the same commit.
 *
 * Set RECORD_REQUESTS=1 to print the observed lists instead of asserting.
 */

const RECORD = process.env['RECORD_REQUESTS'] === '1';

const MEMBERSHIP = '22222222-2222-4222-8222-222222222222';
const ROLE = '44444444-4444-4444-8444-444444444444';
const TEAM = '55555555-5555-4555-8555-555555555555';

interface Recorder {
  take(): string[];
  /** Call right before a user action so the quiet period is measured from it. */
  mark(): void;
  settle(page: Page): Promise<void>;
}

function recordApi(page: Page): Recorder {
  let calls: string[] = [];
  let pending = 0;
  let lastActivity = Date.now();
  const isApi = (url: string) => url.includes('stg.api.brooch.sa');
  page.on('request', (request) => {
    if (!isApi(request.url()) || request.method() === 'OPTIONS') return;
    pending += 1;
    lastActivity = Date.now();
    calls.push(`${request.method()} ${new URL(request.url()).pathname.replace('/api/v1', '')}`);
  });
  const done = (request: { url(): string; method(): string }) => {
    if (!isApi(request.url()) || request.method() === 'OPTIONS') return;
    pending = Math.max(0, pending - 1);
    lastActivity = Date.now();
  };
  page.on('requestfinished', done);
  page.on('requestfailed', done);
  return {
    take() {
      const out = calls;
      calls = [];
      return out;
    },
    mark() {
      lastActivity = Date.now();
    },
    /**
     * Resolves once the screen is ready (no skeleton, no loading bar) and no API call has been
     * in flight for 1 s since the last action or request.
     */
    async settle(page: Page) {
      await expect(page.locator('.ui-skeleton')).toHaveCount(0, { timeout: 20_000 });
      await expect(page.locator('.ui-loading-bar')).toHaveCount(0, { timeout: 20_000 });
      await expect
        .poll(() => pending === 0 && Date.now() - lastActivity > 1_000, { timeout: 20_000 })
        .toBe(true);
    },
  };
}

async function open(page: Page, session: SessionMode, path: string): Promise<Recorder> {
  await page.addInitScript(() => {
    localStorage.setItem('brooch.lang', 'en');
    document.cookie = 'brooch.lang=en; path=/';
  });
  await installApiMocks(page, session);
  const recorder = recordApi(page);
  recorder.mark();
  await page.goto(path);
  await expect(page.locator('#main-content-header, h1').first()).toBeVisible();
  await recorder.settle(page);
  return recorder;
}

function check(label: string, actual: string[], expected: string[]): void {
  if (RECORD) {
    console.log(`${label}: ${JSON.stringify(actual)}`);
    return;
  }
  expect(actual, label).toEqual(expected);
}

// ---------------------------------------------------------------- full page loads

/** Every full load starts with the session boot: /me, then /me/companies. */
const BOOT = ['GET /me', 'GET /me/companies'];

const FULL_LOADS: { path: string; session: SessionMode; expected: string[] }[] = [
  { path: '/applications', session: 'active', expected: [...BOOT] },
  {
    path: '/members',
    session: 'active',
    expected: [...BOOT, 'GET /memberships', 'GET /roles', 'GET /teams/tree'],
  },
  // #3248: the users-per-role column reads the members list.
  {
    path: '/roles',
    session: 'active',
    expected: [...BOOT, 'GET /roles', 'GET /permissions', 'GET /memberships'],
  },
  { path: '/teams', session: 'active', expected: [...BOOT, 'GET /teams/tree'] },
  { path: '/my-access', session: 'active', expected: [...BOOT, 'GET /me/access'] },
  {
    // The renewal preview waits for the term: a company without one has nothing to preview.
    path: '/subscription',
    session: 'active',
    expected: [...BOOT, 'GET /subscriptions/current', 'GET /subscriptions/renewal-preview'],
  },
  {
    // /me/companies twice: the session boot and the Account page itself (PERF-04).
    path: '/account',
    session: 'active',
    expected: [...BOOT, 'GET /me/companies', 'GET /me/sessions'],
  },
  { path: '/onboarding/company', session: 'onboarding', expected: [...BOOT, 'GET /tenant'] },
  {
    path: '/onboarding/package',
    session: 'onboarding',
    expected: [
      ...BOOT,
      'GET /tenant',
      'GET /subscriptions/available-packages',
      'GET /subscriptions/current',
    ],
  },
  { path: '/select-company', session: 'selection', expected: [...BOOT] },
  { path: '/login', session: 'anonymous', expected: ['GET /me'] },
];

for (const load of FULL_LOADS) {
  test(`full load ${load.path}`, async ({ page }) => {
    const recorder = await open(page, load.session, load.path);
    check(`full load ${load.path}`, recorder.take(), load.expected);
  });
}

// ---------------------------------------------------------------- in-app navigation

/** Lists re-load on every visit; nothing is cached between pages (PERF-14). */
const NAVIGATION: { to: string; expected: string[] }[] = [
  { to: '/members', expected: ['GET /memberships', 'GET /roles', 'GET /teams/tree'] },
  { to: '/roles', expected: ['GET /roles', 'GET /permissions', 'GET /memberships'] },
  { to: '/teams', expected: ['GET /teams/tree'] },
  { to: '/my-access', expected: ['GET /me/access'] },
  { to: '/account', expected: ['GET /me/companies', 'GET /me/sessions'] },
  { to: '/applications', expected: [] },
];

test('in-app navigation through the sidebar', async ({ page }) => {
  const recorder = await open(page, 'active', '/applications');
  recorder.take();
  for (const step of NAVIGATION) {
    recorder.mark();
    await page.click(`a[href="${step.to}"]`);
    await page.waitForURL(`**${step.to}`);
    await recorder.settle(page);
    check(`navigate to ${step.to}`, recorder.take(), step.expected);
  }
});

// ---------------------------------------------------------------- dialogs

const dialogSteps: {
  name: string;
  path: string;
  act: (page: Page) => Promise<void>;
  expected: string[];
}[] = [
  {
    name: 'members: invite member',
    path: '/members',
    act: (page) => page.getByRole('button', { name: 'Invite member' }).first().click(),
    expected: ['GET /me/access'],
  },
  {
    name: 'members: details',
    path: '/members',
    act: (page) => page.locator('tbody button[title="Details"]').first().click(),
    expected: ['GET /teams'],
  },
  {
    name: 'members: edit roles',
    path: '/members',
    act: (page) => page.locator('tbody button[title="Edit roles"]').first().click(),
    expected: [`GET /memberships/${MEMBERSHIP}/roles`],
  },
  {
    name: 'roles: add role',
    path: '/roles',
    act: (page) => page.getByRole('button', { name: 'Add role' }).first().click(),
    expected: ['GET /me/access'],
  },
  {
    name: 'roles: role details',
    path: '/roles',
    act: (page) => page.locator('button[id^="role-row-"]').first().click(),
    expected: [`GET /roles/${ROLE}/memberships`, 'GET /memberships'],
  },
  {
    name: 'teams: new team',
    path: '/teams',
    act: (page) => page.getByRole('button', { name: 'New team' }).first().click(),
    expected: [],
  },
  {
    name: 'teams: open team',
    path: '/teams',
    act: (page) => page.locator('#main-content ul button').first().click(),
    expected: [`GET /teams/${TEAM}/memberships/ddl`],
  },
];

for (const step of dialogSteps) {
  test(`dialog ${step.name}`, async ({ page }) => {
    const recorder = await open(page, 'active', step.path);
    recorder.take();
    recorder.mark();
    await step.act(page);
    await expect(page.getByRole('dialog').first()).toBeVisible();
    await recorder.settle(page);
    check(`dialog ${step.name}`, recorder.take(), step.expected);
  });
}
