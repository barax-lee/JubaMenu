import { expect, test } from '@playwright/test';

const base = 'http://127.0.0.1:3000';
const restaurantB = '00000000-0000-4000-8000-000000000002';
const credentials = [
  ['PLAYWRIGHT_STAFF_A_EMAIL', 'PLAYWRIGHT_STAFF_A_PASSWORD', 'Freedom Lounge', 'Lee Bar'],
  ['PLAYWRIGHT_STAFF_B_EMAIL', 'PLAYWRIGHT_STAFF_B_PASSWORD', 'Lee Bar', 'Freedom Lounge'],
  ['PLAYWRIGHT_OWNER_EMAIL', 'PLAYWRIGHT_OWNER_PASSWORD', 'Freedom Lounge', 'Lee Bar'],
] as const;

test('staff dashboard requires sign-in', async ({ page }) => {
  await page.goto(base + '/dashboard');
  await expect(page).toHaveURL(base + '/login');
  await expect(page.getByRole('heading', { name: 'Staff sign-in' })).toBeVisible();
});

for (const [emailKey, passwordKey, firstRestaurant, secondRestaurant] of credentials) {
  const owner = emailKey === 'PLAYWRIGHT_OWNER_EMAIL';
  test(`${owner ? 'Owner' : firstRestaurant + ' staff'} can select only assigned restaurants`, async ({ page }) => {
    const email = process.env[emailKey];
    const password = process.env[passwordKey];
    test.skip(!email || !password, 'Requires credentials for the seeded Supabase project');
    await page.goto(base + '/login');
    await page.getByLabel('Staff email').fill(email!);
    await page.getByLabel('Password', { exact: true }).fill(password!);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(base + '/dashboard');

    const chooser = page.getByLabel('Active restaurant');
    const options = chooser.locator('option');
    await expect(options).toHaveText(owner
      ? ['Select a restaurant', firstRestaurant, secondRestaurant]
      : ['Select a restaurant', firstRestaurant]);
    await chooser.selectOption({ label: firstRestaurant });
    await page.getByRole('button', { name: 'Open restaurant' }).click();
    await expect(page.getByRole('heading', { name: firstRestaurant, exact: true })).toBeVisible();
    const snapshot = await page.request.get(base + '/api/staff');
    expect(snapshot.ok()).toBeTruthy();
    const { restaurants, orders } = await snapshot.json();
    expect(restaurants.map((restaurant: { name: string }) => restaurant.name)).toEqual([firstRestaurant]);
    expect(orders.length).toBeGreaterThan(0);
    expect(orders.every((order: { restaurant_id: string }) => order.restaurant_id === restaurants[0].id)).toBeTruthy();

    if (owner) {
      await chooser.selectOption({ label: secondRestaurant });
      await page.getByRole('button', { name: 'Switch restaurant' }).click();
      await expect(page.getByRole('heading', { name: secondRestaurant, exact: true })).toBeVisible();
    } else {
      const unassignedId = firstRestaurant === 'Freedom Lounge'
        ? restaurantB
        : '00000000-0000-4000-8000-000000000001';
      const response = await page.request.post(base + '/api/staff', {
        headers: { Origin: base }, data: { action: 'switch', id: unassignedId },
      });
      expect(response.status()).toBe(403);
    }

    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(base + '/login');
    await page.goto(base + '/dashboard');
    await expect(page).toHaveURL(base + '/login');
  });
}
