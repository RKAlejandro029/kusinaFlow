# Local feature verification

Verified on December 9, 2026 using an isolated in-memory demo database. No live restaurant records or real payments were changed.

## Automated checks

`npm test`: 53 checks passed, 0 failed. Coverage includes:

- Every extracted staff page renderer: overview, kitchen, service, menus, tables, team, promotions, payments, settings.
- Staff form construction for table clearing, kitchen issues, dishes, categories, menus, branches, employees, promotions and settings.
- Role-filtered navigation, serving actions and assistance ownership.
- Table snapshot replacement after polling, occupancy/help states and separate clear-table/QR actions.
- Customer checkout retries, idempotency keys, duplicate-order recovery, cart completion and payment-option gating.
- Empty/unavailable cart items, escaped notes, invalid item indices, assistance duplicates and bill/payment acknowledgement variants.
- Independent customer, Service and Kitchen HTTP sessions through approval, preparation, ready, serving, bill request, cash collection and completion.
- Table clearing rejects unpaid orders, unresolved assistance and stale visits; successful clearing closes sessions and increments the visit.
- Split totals, tenant/guest isolation, management permissions, persistence, sales dates, QR generation, demo payment expiry/renewal, polling and retry backoff.
- Password recovery with mocked provider responses, browser-bound verifier and exact redirect URL.

The previously failing recovery assertion was stale: it expected `recover` without the redirect query that the implementation intentionally supplies. The test now asserts the complete redirect URL; authentication code was not changed.

## Browser verification

Using the reorganized modules, verified:

1. Search narrows the menu; customization updates totals (two adobo bowls with egg = ₱490).
2. Kitchen notes survive adding to cart and editing the note.
3. Checkout creates an order; equal splitting produces two ₱245 shares. Paying one share leaves ₱245 due; paying both leaves zero due and releases the order to Kitchen. These were simulated payments.
4. Requesting water disables a duplicate request and shows it in Service. Resolving it updates the customer dialog and returns the table from Needs service to Occupied.
5. Kitchen preparation and ready actions update the queues; Service sees Ready to serve and can mark the food served.
6. The customer receives Served without reload and can submit feedback.
7. Clear table uses its separate action and confirmation. The table becomes Empty, the served order leaves the task queue, and the floor shows three empty tables.
8. No error-level browser logs were recorded in the tested customer or staff tabs.

## Limits

These checks cover the main behavior and important edge cases, not every possible input or every device/browser combination. Live Supabase email delivery, actual provider account administration, real PayMongo payments/webhooks, printer hardware and production multi-device latency were not exercised. The PayMongo adapter remains isolated and mocked.

The pre-existing `npm run test:browser` entry points to a missing `scripts/browser-flow.mjs`; the browser verification above used Codex's browser controls instead. Use `npm test` for the saved automated suite.

## December 10 follow-up

Staff dialogs, order lookup, delegated events and refresh now have separate modules and ownership comments. The demo asset test checks every browser module's MIME type. A controller regression test checks that a late response cannot overwrite a newer snapshot.

Real PayMongo sandbox creation, success, early source expiry and QR renewal were verified through the provider simulator. This supersedes the earlier mocked-only limitation; real payments and production webhooks remain outside this local test. See qr-payment-skeleton.md for the setup and limits.
