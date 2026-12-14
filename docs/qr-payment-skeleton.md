# Connected PayMongo QR sandbox

## Supabase-backed local app

Set `PAYMONGO_TEST_ENABLED=true` with the two test keys in the ignored `.env.local`, then run `npm run dev`. The configured restaurant can choose **PayMongo QR Ph · Sandbox** during checkout. Orders and verified payment status are saved in Supabase. Test payments release orders to Kitchen but are excluded from real sales totals; the test report includes them. Turning the flag off hides and rejects this payment method. Live keys are not accepted.

The separate port 3010 instructions below remain an isolated SQLite alternative.

Verified December 11, 2026 on the Supabase-backed localhost app: Table 01 order #15 generated a PHP 35.70 QR, simulator authorization automatically changed the customer balance to zero and released the paid order to Kitchen. The automated suite passes 59 tests, including hosted-mode enablement, payment verification, Kitchen eligibility and revenue isolation.

Run `npm run demo:paymongo` with `PAYMONGO_TEST_SECRET_KEY` and `PAYMONGO_TEST_PUBLIC_KEY` saved privately in `.env.local`. Keys stay on the server and must never be committed.

Open http://127.0.0.1:3010/r/mesa-demo/demo-table-12, add an item, review checkout and choose **PayMongo QR Ph · Sandbox**. Place the order, open the official simulator from the payment dialog and select **Authorize Test Payment**. Never scan the test QR using a bank or wallet app: test QR images can process real transfers.

The QR lasts 15 minutes and can be viewed or saved. While visible, the customer page checks approximately every five seconds. The server verifies the provider intent ID, test mode, PHP currency and authoritative order total before marking it paid and releasing it to Kitchen. Browser payment outcomes are rejected. Expired QR attempts can be renewed. Full-order payments only are supported in this sandbox.

The app uses its own persisted SQLite database, `data/paymongo-sandbox.sqlite`, without updating the Supabase restaurant. Staff sign in at http://127.0.0.1:3010/login using a demo role button and password `ScanServeDemo24!`. The regular `npm run demo` retains the original local simulation.

Provider HTTP calls live in `server/paymongo-test.mjs`, ownership and payment verification in `server/paymongo-checkout.mjs`, and the customer dialog in `public/customer/payment.js`. Provider calls run outside database retry callbacks; creation reservations prevent concurrent duplicate QR generation.

## Verification — December 10, 2026

A PHP 55 customer order generated a real provider test QR with a 900-second expiry. Authorization through PayMongo's simulator automatically updated the customer page to Paid with zero balance, and the same order appeared in Kitchen. Automated HTTP tests cover ownership, mismatched amounts, paid-only Kitchen release, repeated checks, QR reuse, local expiry and renewal. The full suite passes 56 tests.

For an independent API smoke check, run `npm run test:paymongo`. It creates a PHP 100 test intent without a restaurant order and prints a simulator link. Retrieve status with `npm run test:paymongo -- pi_YOUR_INTENT_ID`.

This is a local sandbox integration. Production still needs signature-verified, idempotent webhooks, late-payment and replaced-attempt reconciliation, and live-account activation. A provider source can expire while its intent still awaits action. The server checks both resources; simulator expiry was verified to hide the old QR and expose Generate new QR. Local 15-minute expiry and early provider expiry are covered by tests. Failure outcomes remain unverified.
