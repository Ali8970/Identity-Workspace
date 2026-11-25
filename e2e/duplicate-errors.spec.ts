import { expect, test, type Page } from '@playwright/test';
import { installApiMocks } from './api-mocks';

/**
 * ACC-013 (#3117): a duplicate refused by the server ("already a member", "role code already
 * used") is explained under the field inside the dialog — not on the page banner over it.
 */
async function refusePost(page: Page, path: string, code: string, title: string) {
  await page.route(`**/api/v1${path}`, async (route) => {
    if (route.request().method() !== 'POST') {
      await route.fallback();
      return;
    }
    await route.fulfill({
      status: 409,
      contentType: 'application/problem+json',
      body: JSON.stringify({
        status: 409,
        title,
        detail: title,
        code,
        message: { en: title, ar: title },
      }),
    });
  });
}

test('invite: an existing member is explained under Email, on the first step', async ({ page }) => {
  await installApiMocks(page, 'active');
  await refusePost(
    page,
    '/memberships',
    'Membership.DuplicateForTenant',
    'The user already has a membership in this company.',
  );
  await page.goto('/members');
  await page.getByRole('button', { name: 'Invite member' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('#invite-email').fill('member@brooch.example');
  await dialog.locator('#invite-name-en').fill('Already Here');
  await dialog.getByRole('button', { name: 'Continue' }).click();
  await dialog.locator('.workspace-invite-app input[type=checkbox]').first().check();
  await dialog.locator('[aria-labelledby^="invite-roles-"] input[type=checkbox]').first().check();
  await dialog.getByRole('button', { name: 'Continue' }).click();
  await dialog.locator('button[type=submit]').click();

  await expect(dialog.locator('#invite-email-error')).toHaveText(
    'This person is already a member of this company.',
  );
  await expect(dialog.locator('#invite-email')).toBeFocused();
  await expect(page.locator('app-global-error-banner [role=alert]')).toHaveCount(0);

  await dialog.locator('#invite-email').fill('someone.else@brooch.example');
  await expect(dialog.locator('#invite-email-error')).toHaveCount(0);
});

test('role: a code already in use is explained under Role code, on the Details step', async ({
  page,
}) => {
  await installApiMocks(page, 'active');
  await refusePost(
    page,
    '/roles',
    'Role.CodeAlreadyExists',
    'A role with this code already exists in the company.',
  );
  await page.goto('/roles');
  await page.getByRole('button', { name: 'Add role' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('input[type=radio]').first().check();
  await dialog.locator('#role-form-name-en').fill('Taken');
  await dialog.locator('#role-form-name-ar').fill('مكرر');
  await dialog.locator('#role-form-code').fill('TAKEN_CODE');
  await dialog.getByRole('button', { name: 'Continue' }).click();
  await dialog.getByRole('button', { name: 'Continue' }).click();
  await dialog.locator('button[type=submit]').click();

  await expect(dialog.locator('#role-form-code-error')).toHaveText(
    'This role code is already used in your company. Choose another one.',
  );
  await expect(dialog.locator('#role-form-code')).toBeFocused();
  await expect(page.locator('app-global-error-banner [role=alert]')).toHaveCount(0);

  await dialog.locator('#role-form-code').fill('FREE_CODE');
  await expect(dialog.locator('#role-form-code-error')).toHaveCount(0);
});
