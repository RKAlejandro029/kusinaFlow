# Where to change KusinaFlow

The browser uses native JavaScript modules. Both `npm run dev` (Next.js) and `npm run demo` load the same feature files. The server still owns authorization, payment validation, and order transitions.

## Pay later editing and named table orders

Admin → Settings → Edit settings controls the Pay later edit period in seconds: 5 means five seconds, 120 means two minutes, and 0 disables editing. Enable **Allow Pay after with Service approval** to offer this checkout option. Each placed Pay later order keeps its original deadline; changing Settings affects new orders only. Legacy orders without a deadline remain unchanged. The standalone demo starts with editing disabled until its administrator sets a duration.

Customers enter a name at checkout. Separate phones at one table keep separate private visits and named orders; a name is a label, not a password or permission to edit someone else's order. During the window, **Your orders → Edit order** supports quantities, dishes, add-ons and notes. Customers review the new total before saving. Service approval and payment collection wait until the deadline; Kitchen still requires Service approval. Saving an edit does not restart the clock.

Admins can open **Floor → a table → Add Pay later order** to build a named basket without scanning the table QR. This creates a separate staff-entered visit, not ownership of a customer's phone session.

Change the deadline, revision checks and repricing in `server/orders.mjs`; route permissions, ownership and admin ordering in `server/api.mjs`; basket fields in `public/shared/order-editor.js`; customer events in `public/customer/index.js`; admin entry points in `public/staff/forms.js` and `public/staff/service/table-details.js`. `test/order-editing.test.mjs` covers ownership, expiry, handoff, prices, concurrent edits and repeated admin submissions.

QR payments do not use this edit window. PayMongo QR Ph cannot reserve funds for later capture. A completed QR payment requires an actual refund to return money; the app must never describe it as a reversible hold.

When Service clears a table, its closed sessions stop appearing in customer menu responses. Open customer pages clear their orders, dining summary, saved basket, checkout attempt and payment/edit dialogs on the next automatic update. Staff history and sales remain stored. The customer scans the QR again to begin a fresh visit; old tabs cannot place orders into that new visit.

## Source folder map for the team

Project root on Ralph's computer: `C:\Users\ralph\Desktop\KusinaFlow\kusinaFlow`.
Other team members use their own checkout folder. Work on the `Ralph` Git branch.

```text
kusinaFlow/                         # Project root; run npm commands here
  app/                             # Next.js entry points and API routes
    layout.tsx                     # Shared document and stylesheet loading
    [[...path]]/                   # Page routes that host the browser app
    api/[...action]/               # Passes requests to the server API
  public/                          # Code and assets sent to the browser
    app.js                         # Starts the app; routes login/customer/staff pages
    sync.js                        # Automatic updates and cross-tab wake-ups
    site.css                       # Shared/customer styles
    i18n.js                        # English/Filipino text
    sales.js                       # Sales reports and chart rendering
    staff.js                       # Small entry that loads staff/index.js
    staff/
      index.js                     # Staff startup, shared state and page switching
      sidebar.js                   # Navigation appearance, collapse and animation
      events.js                    # Handles staff clicks, filters and submitted forms
      refresh.js                   # Fetches changes and refreshes after saves
      dialogs.js                   # Shared popup shell and price/tax previews
      forms.js                     # Fields for editing dishes, tables, staff and settings
      shared.js                    # Common staff labels and reusable controls
      styles.css                   # Staff page and sidebar styles
      service/
        index.js                   # Service floor and crew task list
        table-map.js               # Table colors, notices and floor counts
        table-details.js           # Table popup, orders, requests and clear-table access
        requests.js                # Claim/resolve assistance-request buttons
      kitchen/index.js             # New, preparing and ready kitchen queues
      orders/
        ticket.js                  # Order cards and preparation/serving/payment buttons
        lookup.js                  # Search and status/payment/date filters
      menu/index.js                # Menu and category administration
      tables/index.js              # Table and branch administration
      overview/index.js            # Administrator overview
      payments/index.js            # Staff payment records
      team/index.js                # Staff account list
      promotions/index.js          # Promotions list
      settings/index.js            # Restaurant settings summary
    customer/
      index.js                     # Customer visit, navigation and button/form handling
      menu.js                      # Menu, category icons, search and customization
      cart.js                      # Basket, quantities and item-note editor
      checkout.js                  # Order review and duplicate-attempt recovery
      order-tracking.js            # Status timeline, bills, splits and feedback forms
      assistance.js                # Customer help-request choices
      payment.js                   # PayMongo sandbox QR display/check/renewal
    shared/
      api.js                       # Sends requests and turns failures into page errors
      formatting.js                # Currency, dates, labels and safe text formatting
  server/                          # Trusted server-side rules; never browser secrets
    api.mjs                        # Routes requests, checks access and returns responses
    orders.mjs                     # Quotes, order stages, bill splits and payment rules
    manage.mjs                     # Saves menu/table/staff/configuration changes
    auth.mjs                       # Staff authentication and session handling
    store.mjs                      # Supabase storage adapter and initial demo seeding
    sqlite.mjs                     # Persistent local demo database adapter
    seed.mjs                       # Starter demo menu and restaurant data
    demo.mjs                       # Local demo HTTP server and asset allowlist
    paymongo-demo.mjs              # Starts the separate PayMongo sandbox app
    paymongo-checkout.mjs          # Order ownership, QR creation and payment verification
    paymongo-test.mjs              # Server-to-PayMongo test API calls
  scripts/                         # Explicit setup/test/data-maintenance commands
  test/                            # Automated behavior and regression checks
  supabase/migrations/             # Database setup SQL
  docs/                            # Source guide, setup notes and verification records
```

Kitchen actions do not live in a separate `kitchen/orders.js`: the buttons come from
`staff/orders/ticket.js`, clicks go through `staff/events.js`, and the server checks
and saves the requested change. Automatic updates live in `public/sync.js`, not
inside `public/shared/`.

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

## Interface review

Shared popup presentation lives in `public/site.css`; staff refinements live in `public/staff/styles.css`. Staff save handlers mark the dialog as saving, prevent duplicate submissions and dismissal until the request finishes, and preserve inputs when saving fails. Sidebar animations honor the device's reduced-motion setting.

Run `node scripts/ui-review.mjs` to review all admin sections, available editor types, the customer order path, payment simulation, receipt, feedback, and staff permission screens at representative widths and themes. It uses a disposable in-memory SQLite restaurant and installed Microsoft Edge. It never writes hosted restaurant data. Captures and the measured overflow/button-label inventory are saved under `.impeccable/review/all-pages/`.

Optionally set `UI_REVIEW_LIVE_ORIGIN=http://localhost:3000` to include read-only captures of the locally running restaurant homepage, sign-in, password recovery, and photo credits. Passwords are never submitted to the live app by this review.
