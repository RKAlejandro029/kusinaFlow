# KusinaFlow

KusinaFlow is a QR ordering app for dine-in restaurants. Guests scan their table QR to browse the menu, place an order, split a bill, and track preparation. Service staff collect cash and serve orders. Kitchen staff manage preparation, and administrators manage menus, tables, staff access, and sales.

The app uses Next.js, React, and Tailwind CSS on Vercel, with Supabase Postgres and Auth.

## Live app

| Page | What you can do |
| --- | --- |
| [Public menu](https://kusinaflow.vercel.app/) | Browse dishes, prices, and availability. |
| [Table 04 ordering](https://kusinaflow.vercel.app/r/kusinaflow/4nyk8bdwm9KE) | Open the table menu. In service, guests use the QR at their own table. |
| [Staff sign-in](https://kusinaflow.vercel.app/login?restaurant=kusinaflow) | Sign in with the email or staff ID assigned to you. |
| [Service](https://kusinaflow.vercel.app/staff/kusinaflow/service) | Handle assistance and bill requests, record cash collected, and mark orders served. |
| [Kitchen](https://kusinaflow.vercel.app/staff/kusinaflow/kitchen) | Prepare orders, read guest notes, mark orders ready, and undo Ready before service. |
| [Admin](https://kusinaflow.vercel.app/staff/kusinaflow) · [Sales](https://kusinaflow.vercel.app/staff/kusinaflow/analytics) | Manage restaurant settings, staff, menus, and table QR codes. Review sales, refunds, and CSV exports. |

For cash paid before preparation, Kitchen receives the order after staff record full payment. When a restaurant enables pay-after ordering, Service approves the order before sending it to Kitchen. QR Ph test payments, where available, are simulated.

## GitHub and Vercel

The [GitHub repository](https://github.com/RKAlejandro029/kusinaFlow) was renamed from `scanserve-ph`. The live app and the preview are deployed separately from the source currently on `main`. Connection recovery, revised checkout and sales reporting, serving-task reassignment, kitchen stations, and streamlined staff controls are in the [Vercel preview](https://scanserve-qqmtgw5zo-rkalejandro029s-projects.vercel.app/) and have not been released to production.

## Run the checked-in version locally

Use Node.js 24.

```sh
npm install
npm run demo
```

The demo uses local SQLite. For the Next.js app backed by Supabase, follow [DEPLOYMENT.md](DEPLOYMENT.md) to set up a development project and `.env.local`, then run `npm run dev`. Keep Supabase server credentials out of Git.

## Verify changes

```sh
npm test
npm run typecheck
npm run lint
npm run build
```

The checked-in workflow tests use SQLite and stubbed Supabase Auth responses. [DEPLOYMENT.md](DEPLOYMENT.md) covers deployment and live verification for this version of the source.
