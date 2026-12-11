# Staff sign-in and disposable Supabase setup

## Configure the project

1. Use a new disposable Supabase project or a dedicated local Supabase stack. Apply the SQL files in [supabase/migrations](../supabase/migrations) in order.
2. Enable email/password sign-in and disable public account sign-up in Supabase Auth. Create and confirm three test users through Auth administration. Use unique passwords and record their Auth user IDs securely.
3. Configure custom SMTP for hosted password recovery when required. In the **Reset password** email template, include the one-time code using `{{ .Token }}`. Direct the user to open `/login/reset` and enter the code there. The app uses email and recovery code verification. For a local Supabase stack, retrieve the recovery email through its bundled mail viewer.
4. Set `JUBAMENU_DEMO=false` and configure the app URL, Supabase URL, publishable key, server-only service role key, and rate-limit secret in `.env.local`. Use `http://127.0.0.1:3000` for browser verification. Keep the test users' passwords out of source control.
