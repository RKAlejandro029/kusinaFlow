# Live order handoffs

Customer, service, and kitchen views refresh every 1.5 seconds after the previous request completes. This is polling, not a guaranteed delivery time: network and database latency add to the interval. Hidden pages suspend requests and refresh immediately when visible again. Failed connections back off up to 15 seconds and show an out-of-date notice.

Successful browser mutations signal other tabs on the same origin through BroadcastChannel. The signal contains no order, restaurant, or credential data. Each screen fetches its own authorized snapshot. Cross-device updates continue through polling. Browsers that restrict messaging use polling as the fallback.

Service gets notifications for newly ready food. Passive table detail dialogs refresh with incoming data; forms in progress remain intact. The order lookup retains its search input across service updates. Closing a dialog renders any pending page changes. Customers receive status notifications for changes to any existing order, including while browsing the menu.

The sidebar hides its scrollbar while retaining mouse, touch, and keyboard scrolling. Desktop admin and kitchen accounts can collapse the sidebar to icons, with accessible labels and hover titles. The preference persists locally. Mobile retains the expandable navigation and service retains its single-page layout.

Verification: HTTP integration tests use independent guest, service and kitchen sessions with an in-memory database. They cover pay-after approval, kitchen release, preparation, ready, claiming, serving, bill request, payment and completion. Unit tests cover polling cadence, overlapping-request prevention, wakeups, hidden pages and retry backoff. Browser verification used a separate in-memory demo on port 3010: a pay-after order reached Service and Kitchen; ready and served updates reached the customer without reload, including Service's already-open table dialog. No live restaurant records were changed. Remote-device and production Supabase timing were not benchmarked.
