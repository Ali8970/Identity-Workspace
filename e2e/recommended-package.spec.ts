import { expect, test, type Page } from '@playwright/test';
import { installApiMocks, packages } from './api-mocks';

/**
 * The package Brooch suggested to the company (GET /subscriptions/available-packages marks it
 * `isRecommended`, and `isPrivate` when it was prepared for this company). It is shown first,
 * nothing is pre-selected, and the owner still chooses.
 */
async function openWithSuggestion(page: Page, isPrivate: boolean, lang: 'en' | 'ar' = 'en') {
  await page.addInitScript((nextLang) => {
    localStorage.setItem('brooch.lang', nextLang);
    document.cookie = `brooch.lang=${nextLang}; path=/`;
  }, lang);
  await installApiMocks(page, 'onboarding');
  const catalogue = packages();
  const suggested = catalogue[catalogue.length - 1];
  // Registered after the mocks, so it answers first.
  await page.route('**/subscriptions/available-packages', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        statusCode: 200,
        message: 'OK',
        data: [
          {
            ...suggested,
            includedApplications: [...suggested.includedApplications, 'listing'],
            isRecommended: true,
            isPrivate,
          },
          ...catalogue
            .slice(0, -1)
            .map((item) => ({ ...item, isRecommended: false, isPrivate: false })),
        ],
      }),
    }),
  );
  await page.goto('/onboarding/package');
  await expect(page.locator('[data-recommended-package]')).toBeVisible();
  return suggested;
}

test('the suggested package comes first, and nothing is chosen for the owner', async ({ page }) => {
  const suggested = await openWithSuggestion(page, false);
  const group = page.getByRole('radiogroup');
  const first = group.locator(':scope > *').first();
  await expect(first.locator('[data-recommended-package]')).toBeVisible();
  await expect(first).toContainText('Recommended for you');
  await expect(first).toContainText(suggested.nameEn);
  // Every application has a name: Listing reads as a word, not its key.
  await expect(first).toContainText('Listings');
  await expect(group.getByRole('radio', { checked: true })).toHaveCount(0);
  await expect(page.getByText('Choose a package to continue.')).toBeVisible();

  await first.getByRole('radio').click();
  await expect(first.getByRole('radio')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByText('Choose a package to continue.')).toHaveCount(0);
});

test('a private suggestion reads as exclusive, in Arabic too', async ({ page }) => {
  await openWithSuggestion(page, true, 'ar');
  const card = page.locator('[data-recommended-package]');
  await expect(card).toHaveClass(/auth-package-recommended--exclusive/);
  await expect(card).toContainText('حصرية لشركتك');
});
