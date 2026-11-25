import { expect, test } from '@playwright/test';
import { installApiMocks } from './api-mocks';

/**
 * ACC-004 (#3108): the Company step of onboarding explains an empty (or blank) company name
 * under the field, puts the cursor there, and saves nothing.
 */
for (const [label, value] of [
  ['empty', ''],
  ['only spaces', '   '],
] as const) {
  test(`onboarding company step: ${label} names are explained under each field`, async ({
    page,
  }) => {
    await installApiMocks(page, 'onboarding');
    const saves: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'PUT' && request.url().includes('/tenant/profile')) {
        saves.push(request.url());
      }
    });
    await page.goto('/onboarding/company');
    await expect(page.locator('#onboarding-ar')).toBeVisible();

    await page.locator('#onboarding-ar').fill(value);
    await page.locator('#onboarding-en').fill(value);
    await page.locator('form button[type=submit]').click();

    await expect(page.locator('#onboarding-ar-error')).toHaveText(
      'Enter the company name in Arabic.',
    );
    await expect(page.locator('#onboarding-en-error')).toHaveText(
      'Enter the company name in English.',
    );
    await expect(page.locator('#onboarding-ar')).toBeFocused();
    await expect(page.locator('#onboarding-ar')).toHaveAttribute(
      'aria-describedby',
      'onboarding-ar-error',
    );
    expect(saves).toEqual([]);

    // Correcting a name removes its message.
    await page.locator('#onboarding-ar').fill('شركة الاختبار');
    await expect(page.locator('#onboarding-ar-error')).toHaveCount(0);
    await expect(page.locator('#onboarding-en-error')).toBeVisible();
  });
}
