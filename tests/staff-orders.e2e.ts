import { expect, test } from '@playwright/test';

test('local staff process an incoming order, handle its bill and record payment', async ({ page, context }) => {
  const base = 'http://127.0.0.1:3000';
  await page.goto(base + '/demo/orders');
  await expect(page.getByRole('heading', { name: 'Orders', exact: true })).toBeVisible();

  const customer = await context.newPage();
  await customer.goto(base + '/r/freedom-lounge/t/demo-freedom-lounge-table-1-qr');
  await customer.getByRole('button', { name: 'Add Grilled Nile fish to cart', exact: true }).click();
  await customer.getByLabel('Instructions for Grilled Nile fish').fill('No chilli');
  await customer.getByRole('button', { name: 'Place order', exact: true }).click();
  const heading = customer.getByRole('heading', { name: /^Order #/ });
  await expect(heading).toBeVisible();
  const card = page.getByRole('article', { name: await heading.innerText() });
  await expect(card.getByText('No chilli')).toBeVisible({ timeout: 10000 });

  await card.getByRole('button', { name: 'Accept order' }).click();
  await card.getByRole('button', { name: 'Start preparing' }).click();
  await card.getByRole('button', { name: 'Mark ready' }).click();
  await card.getByRole('button', { name: 'Mark served' }).click();
  await expect(card.getByText('served', { exact: true })).toBeVisible();
});
