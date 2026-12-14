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

  await customer.getByRole('button', { name: 'Request the bill' }).click();
  await card.getByRole('button', { name: 'Acknowledge bill' }).click({ timeout: 10000 });
  await expect(customer.getByRole('button', { name: 'Staff acknowledged your bill' })).toBeVisible({ timeout: 12000 });
  await card.getByRole('button', { name: 'Resolve bill' }).click();
  await expect(card.getByText('Bill request: resolved')).toBeVisible();

  await card.getByLabel('Payment method').selectOption('cash');
  const paymentRequest = page.waitForRequest(request => request.url().endsWith('/api/staff/orders') &&
    request.method() === 'POST' && request.postDataJSON().action === 'payment');
  page.once('dialog', dialog => dialog.accept());
  await card.getByRole('button', { name: 'Record payment' }).click();
  await expect(card.getByText('Paid', { exact: true })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Record payment' })).toHaveCount(0);
  const payment = (await paymentRequest).postDataJSON();
  const retry = await page.request.post(base + '/api/staff/orders', { headers: { Origin: base }, data: payment });
  expect(retry.ok()).toBeTruthy();
  const staffResponse = await page.request.get(base + '/api/staff');
  expect(staffResponse.ok()).toBeTruthy();
  const staffData = await staffResponse.json();
  expect(staffData.payments.filter((record: { order_id: string }) => record.order_id === payment.id)).toHaveLength(1);
  await expect(customer.getByText(/Status: served.*Paid/)).toBeVisible({ timeout: 12000 });
});
