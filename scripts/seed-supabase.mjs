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

}

main().catch(error => {
  console.error(error instanceof Error ? error.message : 'Seed failed.');
  process.exitCode = 1;
});
