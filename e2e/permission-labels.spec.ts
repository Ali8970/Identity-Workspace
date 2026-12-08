import { expect, test } from '@playwright/test';
import { installApiMocks } from './api-mocks';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('brooch.lang', 'en');
    document.cookie = 'brooch.lang=en; path=/';
  });
  await installApiMocks(page, 'active');
});

test('role permissions use a readable label instead of the permission code', async ({ page }) => {
  await page.goto('/roles');
  await page.getByRole('button', { name: 'Manage role Agent' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('tab', { name: 'Permissions' }).click();
  await dialog.getByRole('button', { name: 'CRM' }).click();

  await expect(dialog.getByText('View contacts', { exact: true })).toBeVisible();
  await expect(dialog.getByText('crm.contacts.read')).toHaveCount(0);
});

test('my access lists readable permission labels', async ({ page }) => {
  await page.goto('/my-access');
  const main = page.locator('#main-content');

  await expect(main.getByRole('heading', { name: 'Memberships' })).toBeHidden();
  await main.getByText('Account', { exact: true }).click();
  await expect(main.getByRole('heading', { name: 'Memberships' })).toBeVisible();
  await expect(main.getByText('Read', { exact: true }).first()).toBeVisible();
  await expect(main.getByText('identity.memberships.read')).toHaveCount(0);
});

test('permission dictionary is not a workspace page', async ({ page }) => {
  await page.goto('/applications');
  await expect(page.getByRole('link', { name: 'Permission dictionary' })).toHaveCount(0);

  await page.goto('/permissions');
  await expect(
    page.getByRole('heading', { name: 'Your working spaces in one place' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Permission dictionary' })).toHaveCount(0);
});
