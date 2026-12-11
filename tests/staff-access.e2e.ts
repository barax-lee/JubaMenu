import { expect, test } from '@playwright/test';

const base = 'http://127.0.0.1:3000';

test('staff dashboard requires sign-in', async ({ page }) => {
  await page.goto(base + '/dashboard');
  await expect(page).toHaveURL(base + '/login');
  await expect(page.getByRole('heading', { name: 'Staff sign-in' })).toBeVisible();
});
