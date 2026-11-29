import { expect, test } from '@playwright/test';
import { installApiMocks } from './api-mocks';

const ME = '22222222-2222-4222-8222-222222222222';
const SUPPORT = '55555555-5555-4555-8555-555555555556';

/**
 * #3118: making yourself a team manager changes your own access, and the server ends your
 * session. The dialog says so before saving, and sign-in explains why it is shown.
 */
test('making yourself a team manager warns first and explains the sign-in', async ({ page }) => {
  await installApiMocks(page, 'active');
  await page.goto('/teams');
  await page
    .getByRole('button', { name: /^List$/ })
    .click()
    .catch(() => undefined);
  await page
    .getByRole('button', { name: /Support/ })
    .first()
    .click();
  await page.getByRole('button', { name: /Assign Team Manager/i }).click();

  const select = page.locator('[role=dialog] select').last();
  const warning = page.locator('[data-ui="self-manager-warning"]');
  await expect(warning).toHaveCount(0);
  const values = await select
    .locator('option')
    .evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
  expect(values).toContain(ME);
  const someoneElse = values.find((value) => value !== '' && value !== ME);
  if (someoneElse) {
    await select.selectOption(someoneElse);
    await expect(warning).toHaveCount(0);
  }
  await select.selectOption(ME);
  await expect(warning).toHaveText(
    'This changes your own access. After saving you will be signed out and asked to sign in again.',
  );

  // The server saves, then refuses this session — as it does after a manager change.
  await page.route('**/api/v1/teams/*/manager', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        statusCode: 200,
        message: 'OK',
        data: { id: SUPPORT, name: 'Support', managerTenantMembershipId: ME },
      }),
    }),
  );
  await page.route('**/api/v1/me', (route) =>
    route.fulfill({
      status: 401,
      contentType: 'application/problem+json',
      body: JSON.stringify({
        status: 401,
        title: 'You must sign in to access this resource.',
        code: 'Auth.Unauthenticated',
      }),
    }),
  );
  await page.locator('[role=dialog] button[type=submit]').last().click();

  await expect(page).toHaveURL(/\/login\?.*accessChanged=1/);
  await expect(page.getByText('Your access changed. Sign in again to continue.')).toBeVisible();
  expect(new URL(page.url()).searchParams.get('returnUrl')).toBe('/teams');
});

test('assigning someone else keeps you signed in, with no warning', async ({ page }) => {
  await installApiMocks(page, 'active');
  await page.goto('/teams');
  await page
    .getByRole('button', { name: /^List$/ })
    .click()
    .catch(() => undefined);
  await page
    .getByRole('button', { name: /Support/ })
    .first()
    .click();
  await page.getByRole('button', { name: /Assign Team Manager/i }).click();
  const select = page.locator('[role=dialog] select').last();
  const values = await select
    .locator('option')
    .evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
  const someoneElse = values.find((value) => value !== '' && value !== ME);
  test.skip(!someoneElse, 'the mock has no second candidate');
  await select.selectOption(someoneElse!);
  await expect(page.locator('[data-ui="self-manager-warning"]')).toHaveCount(0);
  await page.route('**/api/v1/teams/*/manager', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        statusCode: 200,
        message: 'OK',
        data: { id: SUPPORT, name: 'Support', managerTenantMembershipId: someoneElse },
      }),
    }),
  );
  const meCalls: string[] = [];
  page.on('request', (request) => {
    if (/\/api\/v1\/me$/.test(request.url())) meCalls.push(request.url());
  });
  await page.locator('[role=dialog] button[type=submit]').last().click();
  await page.waitForTimeout(1000);
  await expect(page).toHaveURL(/\/teams/);
  expect(meCalls).toEqual([]);
});
