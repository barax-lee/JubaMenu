# JubaMenu

A digital menu and table-ordering platform in development for restaurants, lounges, cafes and hotels in Juba, South Sudan. One application is designed to serve multiple restaurants with separate menus, tables, staff and payment records.

## Current status

The customer demo runs locally with saved carts, retry-safe checkout, order tracking, and bill requests. The staff sign-in and restaurant selection screens require a configured Supabase project. The staff order board supports preparation status, bill requests, and manual payment recording. Sales reports are upcoming.

Implemented:

- Public landing page with links to Freedom Lounge and Lee Bar.
- Individual restaurant menus with search, category filters, prices and sold-out labels.
- Responsive layouts, image fallbacks, photo fade-ins and continuous pan/zoom animations that respect reduced-motion preferences.
- Local demo data: two illustrative restaurants, three categories, twelve items and five tables per restaurant, plus sample orders and payments.
- Domain validation and server-side ordering, tracking, bill, payment and owner-management code.
- Supabase migration covering tenant relationships, RLS, transactional ordering, Storage policies and database-backed rate limiting.
- Owner-only image upload endpoint with file size, MIME type and signature checks.
- Staff sign-in, sign-out, email-code password recovery, and a protected dashboard with membership-checked restaurant selection.

## Run locally

Use a current Node.js LTS release and npm.

```sh
npm ci
```

Create `.env.local` at the project root with:

```dotenv
JUBAMENU_DEMO=true
NEXT_PUBLIC_APP_URL=http://127.0.0.1:3000
```

Then start the development server:

```sh
npm run dev
```

Open [JubaMenu](http://127.0.0.1:3000). On Windows PowerShell, use `npm.cmd` if execution policy blocks `npm.ps1`.

Use the same hostname configured in `NEXT_PUBLIC_APP_URL`; mutation endpoints enforce origin checks. Local demo mode stores JSON under `.demo/store.json`, is explicitly labeled, and is disabled when `NODE_ENV=production`. Supabase credentials are not required for local demo browsing. Local files and credentials are ignored by Git.

### Try the customer demo

- [Freedom Lounge](http://127.0.0.1:3000/r/freedom-lounge)
- [Lee Bar](http://127.0.0.1:3000/r/lee-bar)
- [Freedom Lounge, Table 1](http://127.0.0.1:3000/r/freedom-lounge/t/demo-freedom-lounge-table-1-qr)
- [Lee Bar, Table 1](http://127.0.0.1:3000/r/lee-bar/t/demo-lee-bar-table-1-qr)

1. Open either Table 1 link to see the table label and add available dishes to the cart.
2. Add any special instructions and place the order.
3. On the order tracking page, review the order and choose **Request the bill**. Return to the same table menu to find the link to your last order.

Demo prices are illustrative. Freedom Lounge uses SSP and Lee Bar uses USD.

### Try the staff orders demo

1. Open the [Freedom Lounge Table 1 menu](http://127.0.0.1:3000/r/freedom-lounge/t/demo-freedom-lounge-table-1-qr) and the [staff orders board](http://127.0.0.1:3000/demo/orders) in separate tabs.
2. Place an order in the customer tab. Find the matching order number in the staff tab, then choose **Accept order**, **Start preparing**, **Mark ready**, and **Mark served**.
3. In the customer tab, choose **Request the bill**. In the staff tab, choose **Acknowledge bill** and then **Resolve bill** once the request has been handled.
4. Choose the payment method in the staff tab, select **Record payment**, and confirm. The customer tracking page shows the paid status on its next refresh.

The staff board checks for changes every five seconds and refreshes after a staff action. It flags interrupted connections while retrying. The demo records payments locally. In integrated mode, sign in, select an assigned restaurant, and choose **View orders**.

## Environment variables

See [.env.example](.env.example) for the template.

| Variable | Purpose |
| --- | --- |
| `JUBAMENU_DEMO` | Enables local demo persistence when `true`; disabled in production. |
| `NEXT_PUBLIC_APP_URL` | Canonical application origin, including protocol and port. Use the deployed HTTPS origin in production. |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL for integrated mode. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase public key for session-scoped access. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only privileged key; never expose it to the browser or commit it. |
| `RATE_LIMIT_SECRET` | Server-only random secret of at least 32 characters for hashing rate-limit identities. |

## Staff sign-in and Supabase integration

1. Provision a fresh Supabase project and configure the environment variables above. Disable local demo mode for integrated development.
2. Apply [supabase/migrations/001_core.sql](supabase/migrations/001_core.sql) to the fresh project. It defines the schema, policies, RPCs, the `menu-images` bucket and the orders Realtime publication. Do not reset an existing database.
3. Create staff users through a trusted administrative process. Platform administrator bootstrapping, owner onboarding and their documentation remain unfinished.
4. Use the fixture loader described in [staff setup](docs/staff-setup.md) on a disposable Supabase project to populate two restaurants and assign test staff.
5. Configure the recovery email template and SMTP using the [staff setup guide](docs/staff-setup.md).
6. Start the app, open [Staff sign-in](http://127.0.0.1:3000/login), and select an assigned restaurant in the dashboard. Verify tenant isolation, role permissions, uploads, and order and payment transactions before deployment.

Image uploads require a real authenticated owner session and use restaurant-scoped Storage paths. Local demo mode rejects uploads. The deployment proxy must supply trustworthy client IP headers for rate limiting.

## Commands and verification

```sh
npm run dev        # Local development server
npm run typecheck  # TypeScript checking
npm run lint       # ESLint
npm test           # Vitest
npm run test:e2e   # Playwright
npm run build     # Production build
npm start         # Serve a completed production build
```

Latest development checks:

- Production build and TypeScript checks passed.
- ESLint reported zero errors and one existing warning in `postcss.config.mjs`.
- Playwright on Microsoft Edge reported **4 passed and 3 skipped**. The signed-out dashboard redirect, both customer ordering tests, and the local staff order, bill, and payment flow passed. A separate run verified that retrying payment creates a single payment record. The three signed-in scenarios require test accounts in a seeded Supabase project.
- Live Supabase fixture loading, password recovery, and tenant isolation are pending. Vitest has no unit test files yet.

## Project structure

```text
src/app/                 Customer pages, staff authentication, dashboard and API routes
src/components/          Shared branding, food images and restaurant menus
src/lib/                 Domain rules, demo seed, data access and HTTP helpers
supabase/migrations/     Database schema, policies and functions
scripts/                 Disposable Supabase fixture loader
tests/                   Customer ordering and staff access browser tests
docs/                    Roadmap and staff setup guide
```

## Remaining work

- Verify the staff service flow on Supabase, including sign-in, password recovery, tenant access, orders, bill requests, and payments.
- Add Supabase Realtime updates to supplement the staff board's five-second polling.
- Owner screens for menu, table, settings and staff management.
- QR generation, downloads, printable table cards and token rotation confirmation.
- Sales report screens, date filtering and CSV downloads.
- Platform administration and secure restaurant onboarding.
- Connection recovery, failed-request handling and accessibility verification.
- Automated business-rule, tenant-isolation and browser tests.
- Production deployment, backup, and handover documentation.
- Confirm permissions for demonstration photography before commercial use.

See [docs/roadmap.md](docs/roadmap.md) for the implementation checklist. Online payments, automated subscription billing, delivery, inventory and customer accounts are outside the current MVP scope.

### Run the browser tests

Start the local demo server first, then run `npm run test:e2e -- ordering.e2e.ts`. Install Chromium with `npx playwright install chromium` if needed. To use an installed Edge browser in PowerShell, set `$env:PLAYWRIGHT_CHANNEL = 'msedge'` before running the tests. Browser tests create sample orders and bill requests in local demo storage.

To test the local staff order flow, run `npm run test:e2e -- staff-orders.e2e.ts` in demo mode.

For staff access, start the app in integrated Supabase mode, set the test account variables, and run `npm run test:e2e -- staff-access.e2e.ts`. The signed-out redirect can also be tested in local demo mode. See the [staff setup guide](docs/staff-setup.md).
