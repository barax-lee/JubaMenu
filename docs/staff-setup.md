# Staff sign-in and disposable Supabase setup

## Configure the project

1. Use a new disposable Supabase project or a dedicated local Supabase stack. Apply the SQL files in [supabase/migrations](../supabase/migrations) in order.
2. Enable email/password sign-in and disable public account sign-up in Supabase Auth. Create and confirm three test users through Auth administration. Use unique passwords and record their Auth user IDs securely.
3. Configure custom SMTP for hosted password recovery when required. In the **Reset password** email template, include the one-time code using `{{ .Token }}`. Direct the user to open `/login/reset` and enter the code there. The app uses email and recovery code verification. For a local Supabase stack, retrieve the recovery email through its bundled mail viewer.
4. Set `JUBAMENU_DEMO=false` and configure the app URL, Supabase URL, publishable key, server-only service role key, and rate-limit secret in `.env.local`. Use `http://127.0.0.1:3000` for browser verification. Keep the test users' passwords out of source control.

## Load the fixtures

Set the following in a private environment file or in the shell. The confirmation URL must match the disposable Supabase URL exactly after URL normalization.

```dotenv
JUBAMENU_SEED_CONFIRM_URL=
JUBAMENU_SEED_OWNER_ID=
JUBAMENU_SEED_STAFF_A_ID=
JUBAMENU_SEED_STAFF_B_ID=
```

Run `node --env-file=.env.local scripts/seed-supabase.mjs` with Node 22.18 or newer. The script uses the same Freedom Lounge and Lee Bar fixtures as the local customer demo. It assigns the owner to both restaurants and assigns one staff user to each restaurant. It creates random table and public tracking tokens and preserves existing fixture records on retry. If the database contains other restaurants, it stops before writing. Use the Supabase table editor to get a fixture table's token for an integrated customer checkout.

## Verify access

1. Start the application with `npm run dev`. Open `/dashboard` while signed out and confirm it redirects to `/login`.
2. Sign in as the owner. Select a restaurant, reload, and confirm the selection persists. Switch to the second restaurant and confirm the name updates.
3. Sign in with each staff account and confirm the selector lists its assigned restaurant only. Sign out and reopen the dashboard to verify that the session ended.
4. Request a reset code and set a new password for a disposable test user. Confirm the old password fails and the new password works.

The Playwright staff suite verifies the dashboard redirect, signed-in access, staff data scoping, restaurant switching, and logout. Run it with `npm run test:e2e -- staff-access.e2e.ts` and provide `PLAYWRIGHT_STAFF_A_EMAIL`, `PLAYWRIGHT_STAFF_A_PASSWORD`, the corresponding `STAFF_B` variables, and `PLAYWRIGHT_OWNER_EMAIL` and `PLAYWRIGHT_OWNER_PASSWORD` in the test shell. Signed-in cases skip when their credentials are absent.
