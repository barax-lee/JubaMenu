import { createClient } from '@supabase/supabase-js';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { seed } from '../src/lib/seed.ts';

const config = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  JUBAMENU_SEED_CONFIRM_URL: z.url(),
  JUBAMENU_SEED_OWNER_ID: z.uuid(),
  JUBAMENU_SEED_STAFF_A_ID: z.uuid(),
  JUBAMENU_SEED_STAFF_B_ID: z.uuid(),
}).safeParse(process.env);

async function main() {
  if (!config.success) throw new Error('Set the Supabase URL, service role key, confirmation URL, and three Auth user IDs.');
  const env = config.data;
  const url = new URL(env.NEXT_PUBLIC_SUPABASE_URL);
  if (url.href !== new URL(env.JUBAMENU_SEED_CONFIRM_URL).href) {
    throw new Error('Confirm the URL of your disposable Supabase project before seeding.');
  }

  const accountIds = [env.JUBAMENU_SEED_OWNER_ID, env.JUBAMENU_SEED_STAFF_A_ID, env.JUBAMENU_SEED_STAFF_B_ID];
  if (new Set(accountIds).size !== accountIds.length) throw new Error('Use three distinct Auth users.');
  const db = createClient(url.href, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  for (const id of accountIds) {
    const { data, error } = await db.auth.admin.getUserById(id);
    if (error || !data.user) throw new Error('One of the fixture users does not exist in the target project.');
  }

  const { restaurants, categories, items, tables, orders, payments } = seed();
  const { data: existing, error } = await db.from('restaurants').select('id,slug').limit(3);
  if (error) throw new Error(`Unable to read restaurants (${error.code}). Apply the core migration first.`);
  if (existing.some(row => !restaurants.some(fixture => fixture.id === row.id && fixture.slug === row.slug))) {
    throw new Error('Use a disposable project containing only the JubaMenu fixtures.');
  }

  async function insert(table, rows, onConflict = 'id') {
    const { error } = await db.from(table).upsert(rows, { onConflict, ignoreDuplicates: true });
    if (error) throw new Error(`Unable to seed ${table} (${error.code}). You can retry after fixing the error.`);
  }

  const [owner, staffA, staffB] = accountIds;
  await insert('restaurants', restaurants);
  await insert('memberships', restaurants.flatMap((restaurant, index) => [
    { restaurant_id: restaurant.id, user_id: owner, role: 'owner' },
    { restaurant_id: restaurant.id, user_id: index === 0 ? staffA : staffB, role: 'staff' },
  ]), 'restaurant_id,user_id');
  await insert('categories', categories);
  await insert('menu_items', items);
  await insert('restaurant_tables', tables.map(table => ({ ...table, token: randomBytes(24).toString('hex') })));
  // Keep fixture numbers out of the sequence used by customer orders during a seed retry.
  await insert('orders', orders.map(order => ({
    id: order.id, restaurant_id: order.restaurant_id, table_id: order.table_id, table_name: order.table_name,
    number: 10_000 + order.number, public_token: randomBytes(32).toString('hex'), idempotency_key: order.idempotency_key,
    status: order.status, currency: order.currency, total: order.total, instructions: order.instructions,
    created_at: order.created_at, paid: order.paid, bill_status: order.bill_status,
  })));
  await insert('order_items', orders.flatMap(order => order.items.map((item, index) => ({
    id: index === 0 ? order.id : undefined, order_id: order.id, restaurant_id: order.restaurant_id,
    item_id: item.item_id, name: item.name, unit_price: item.unit_price, quantity: item.quantity, instructions: item.instructions,
  }))));
  await insert('order_status_history', orders.map(order => ({
    id: order.id, order_id: order.id, restaurant_id: order.restaurant_id, status: order.status,
    at: order.created_at, actor: order.status === 'new' ? null : owner,
  })));
  await insert('payments', payments.map(payment => ({ ...payment, actor: owner })));
  await insert('service_requests', orders.filter(order => order.bill_status === 'pending').map(order => ({
    id: order.id, restaurant_id: order.restaurant_id, order_id: order.id, created_at: order.created_at,
  })));
  console.log('Seeded two restaurants, an owner with access to both, and one staff member per restaurant.');
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : 'Seed failed.');
  process.exitCode = 1;
});
