# Where to change KusinaFlow

The browser uses native JavaScript modules. Both `npm run dev` (Next.js) and `npm run demo` load the same feature files. The server still owns authorization, payment validation, and order transitions.

| Change | File under `public/` |
| --- | --- |
| Application routing, login, home page | `app.js` |
| Staff page state, feature wiring and navigation between pages | `staff/index.js` |
| Staff clicks, filters and form submission handling | `staff/events.js` |
| Polling, stale-response protection and refresh after saving | `staff/refresh.js` |
| Staff dialog shell and price/tax previews | `staff/dialogs.js` |
| Order search, date/status filters and Service lookup | `staff/orders/lookup.js` |
| Sidebar markup, collapse button, rotating icons | `staff/sidebar.js` |
| Staff layout, sidebar, service styling | `staff/styles.css` |
| Table colors, occupancy, ready/help/checkout indicators | `staff/service/table-map.js` |
| Table dialog, clear-table action placement, table QR button | `staff/service/table-details.js` |
| Assistance request actions | `staff/service/requests.js` |
| Service task groups and page layout | `staff/service/index.js` |
| Kitchen columns and station filter | `staff/kitchen/index.js` |
| Order tickets, serving actions, cash/refund buttons | `staff/orders/ticket.js` |
| Menu administration | `staff/menu/index.js` |
| Tables and branch administration | `staff/tables/index.js` |
| Administrator overview | `staff/overview/index.js` |
| Staff account list | `staff/team/index.js` |
| Promotions page | `staff/promotions/index.js` |
| Staff payment records | `staff/payments/index.js` |
| System settings page | `staff/settings/index.js` |
| Staff edit and confirmation forms | `staff/forms.js` |
| Staff navigation configuration and shared form markup | `staff/shared.js` |
| Customer state, event handlers, live updates | `customer/index.js` |
| Customer menu, search, customization | `customer/menu.js` |
| Cart display and line notes | `customer/cart.js` |
| Checkout review and payment-option choices | `customer/checkout.js` |
| PayMongo sandbox payment dialog | `customer/payment.js` |
| Customer order tracking, bill, feedback, splitting | `customer/order-tracking.js` |
| Customer assistance dialog | `customer/assistance.js` |
| API requests, request context, timeout/errors | `shared/api.js` |
| Currency, escaping, status labels, Philippine time | `shared/formatting.js` |
| Polling and cross-tab update signals | `sync.js` |
| Shared base/customer styling | `site.css` |
| Sales calculations and charts | `sales.js` |
| Translation | `i18n.js` |

## How features share data

Each page controller creates its feature functions once. A `getContext()` callback supplies the current snapshot when a feature runs, so polling replacements are visible without recreating handlers. Customer fields that a feature changes (cart, search, checkout attempt) have explicit setters in the page context. Keep those setters in the controller; avoid creating a second copy of page state in a feature.

`staff.js` is a compatibility entry point that re-exports `staff/index.js`. Existing routes continue to work. Customer code loads only when a guest table route opens.

Staff CSS is loaded after `site.css` in `app/layout.tsx` and `server/shell.html` to preserve cascade order. When adding a browser module, add its URL to the static asset allowlist in `server/demo.mjs` as well; Next serves files in `public` automatically. The demo intentionally does not serve arbitrary filesystem paths.

Backend payment and status rules remain in `server/orders.mjs` and `server/api.mjs`. PayMongo sandbox verification lives in `server/paymongo-checkout.mjs`; provider HTTP calls live in `server/paymongo-test.mjs`. See `docs/qr-payment-skeleton.md` for sandbox setup.

## Following a staff action

For example, to change cash collection, start with the ticket button in `staff/orders/ticket.js`. Its `data-task` reaches the delegated click handler in `staff/events.js`, which opens a confirmation dialog. Submitting that dialog sends the request through `staff/refresh.js`. The API checks authorization and payment rules on the server, then the refresh module publishes a new snapshot and redraws the relevant page.

`staff/index.js` owns mutable page state. The feature context exposes getters for current values and setters only for fields a feature needs to change. Read context when a callback runs, especially after an awaited save: polling can replace `data` while the user is editing. Do not register another click or polling listener inside a render function.

Comments at the top of feature files describe ownership. Inline comments explain business rules, units and race protection rather than narrating obvious JavaScript. Menu prices use integer centavos in storage and pesos in edit forms. Service dates use Philippine time.
