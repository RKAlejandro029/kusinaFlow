import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { createAuth, staffAccountDomain, staffEmail } from './auth.mjs';
import { manage } from './manage.mjs';
import { branchCatalog, orderingMessage, restaurantMenus } from './catalog.mjs';
import { demoRestaurant } from './seed.mjs';
import { guestCookie, publicRestaurantSlug, storedRestaurantSlug } from './restaurant-links.mjs';
import { createPaymongoCheckout } from './paymongo-checkout.mjs';
import { analytics, awaitingServiceApproval, clean, editOrder, editingOrder, InputError, makeQuote, payOrder, placeOrder, recommendations, refundOrder, renewTestPayment, releasedToKitchen, requireThat, roles, splitOrder, transitions, updateStatus } from './orders.mjs';

const staffCookie = 'scanserve_auth';
const recoveryCookie = 'scanserve_recovery';
function json(value, status = 200, ...cookies) {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  for (const cookie of cookies) if (cookie) headers.append('Set-Cookie', cookie);
  return Response.json(value, { status, headers });
}
const hash = token => createHash('sha256').update(token).digest('hex');
const employeeKey = (slug, id) => hash(slug + ':' + id);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const staffIdPattern = /^[a-z0-9][a-z0-9._-]{2,31}$/;
// Public order serializer used by guest responses. Derive kitchen eligibility
// on the server, then remove internal identity, assignment and provider fields.
// Guest polling needs status/expiry, not another guest’s session or provider QR.
const orderView = order => {
  const view = { ...order, kitchenReleased: releasedToKitchen(order), awaitingServiceApproval: awaitingServiceApproval(order),
    canEdit: editingOrder(order),
    feedbackSubmitted: Boolean(order.feedback) };
  delete view.key;
  delete view.session;
  delete view.servingStaff;
  delete view.feedback;
  delete view.kitchenIssue;
  if (order.payment.method === 'paymongo_test') view.payment = { method: order.payment.method, status: order.payment.status, paidAt: order.payment.paidAt, expiresAt: order.payment.provider?.expiresAt };
  return view;
};
const terminal = ['completed', 'rejected', 'cancelled'];
const assistanceKinds = ['waiter', 'water', 'utensils', 'napkins', 'table'];
const assignmentView = (staffId, userId) => staffId ? staffId === userId ? 'mine' : 'claimed' : 'available';

function cookieValue(request, name) {
  return request.headers.get('cookie')?.split(';').map(s => s.trim()).find(s => s.startsWith(name + '='))?.slice(name.length + 1);
}

function setCookie(url, name, value, seconds, path = '/') {
  return name + '=' + value + '; Path=' + path + '; HttpOnly; SameSite=Lax; Max-Age=' + seconds + (url.protocol === 'https:' ? '; Secure' : '');
}

// Parse bounded JSON input before dispatch. Reject wrong content type, missing
// body, oversized data or malformed JSON as InputError; the API catch below
// turns that into an HTTP status plus a safe error message.
async function readJSON(request) {
  requireThat(request.headers.get('content-type')?.split(';')[0] === 'application/json', 'Send a JSON request.', 415);
  requireThat(request.body, 'Missing request body.');
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 240000) {
        await reader.cancel();
        throw new InputError('Request too large.', 413);
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new InputError('Invalid JSON request.'); }
  requireThat(body && typeof body === 'object' && !Array.isArray(body), 'Invalid request.');
  return body;
}

function limit(state, key, limit, duration = 60000) {
  const now = Date.now();
  state.rates = state.rates.filter(row => row.until > now);
  const row = state.rates.find(r => r.key === key);
  requireThat(!row || row.count < limit, 'Too many requests. Try again shortly.', 429);
  if (row) row.count++;
  else state.rates.push({ key, until: now + duration, count: 1 });
}

export function createApi({ store, origin, additionalOrigins = [], defaultSlug, demoEnabled = false, supabaseUrl, anonKey, adminKey, demoSecret, fetcher = fetch, paymongoClient }) {
  const auth = createAuth({ supabaseUrl, anonKey, adminKey, demoSecret, fetcher });
  const paymongoEnabled = slug => Boolean(paymongoClient && (!defaultSlug || slug === defaultSlug));

  async function load(slug) {
    const data = await store.get(slug);
    requireThat(data && (!data.state.demo || demoEnabled), 'Restaurant not found.', 404);
    return data;
  }

  // Run a state change against a freshly loaded restaurant version. Save succeeds
  // only if nobody wrote that version meanwhile; otherwise reload and retry up to
  // six times. Callbacks may run repeatedly: keep external/provider calls outside
  // this callback. Exhaustion throws HTTP 409 so the caller can refresh and retry.
  async function mutate(slug, callback) {
    for (let attempt = 0; attempt < 6; attempt++) {
      const { state, version } = await load(slug);
      const result = await callback(state);
      if (await store.save(slug, version, state)) return result;
    }
    throw new InputError('The restaurant is busy. Please retry.', 409);
  }

  const paymongoCheckout = createPaymongoCheckout({ client: paymongoClient, mutate, orderView });

  return async function handle(request) {
    try {
      const url = new URL(request.url);
      const action = url.pathname.slice('/api/'.length);
      const post = request.method === 'POST';
      requireThat(post || request.method === 'GET', 'Method not allowed.', 405);
      if (post) {
        const source = request.headers.get('origin');
        requireThat(!source || source === (origin || url.origin) || additionalOrigins.includes(source), 'Request origin is invalid.', 403);
        requireThat(request.headers.get('sec-fetch-site') !== 'cross-site', 'Request origin is invalid.', 403);
      }
      const input = post ? await readJSON(request) : Object.fromEntries(url.searchParams);
      const slug = storedRestaurantSlug(input.slug || defaultSlug || (demoEnabled ? 'mesa-demo' : ''), defaultSlug);
      requireThat(typeof slug === 'string' && /^[a-z0-9-]{1,64}$/.test(slug), 'Restaurant not found.', 404);
      if (action === 'logout' && post) return json({ ok: true }, 200, setCookie(url, staffCookie, '', 0));

      const { state } = await load(slug);
      if (action === 'catalog' && !post) {
        const catalog = branchCatalog(state);
        const dishes = catalog.menu.filter(item => !item.archived).map(({ id, category, name, price, description, image, available, dietary, allergens }) =>
          ({ id, category, name, price, description, image, available, dietary, allergens }));
        return json({ name: state.name, description: state.description, categories: catalog.categories, dishes });
      }
      // Authenticate credentials and issue a staff cookie. The cookie identifies
      // later staff requests; each protected route still checks the current role.
      if (action === 'login' && post) {
        const ip = request.headers.get('x-vercel-forwarded-for') || 'local';
        await mutate(slug, current => limit(current, 'login:' + hash(ip), 12));
        let email;
        if (input.loginId !== undefined) {
          const id = clean(input.loginId, 254).toLowerCase();
          requireThat(!id.endsWith(staffAccountDomain), 'The email or user ID and password did not match.', 401);
          if (id.includes('@')) input.email = id;
          else {
            requireThat(staffIdPattern.test(id) && state.employees.some(row => row.loginId === id && row.role !== 'revoked'),
              'The user ID and password did not match.', 401);
            email = staffEmail(slug, id);
          }
        }
        requireThat(!clean(input.email, 254).toLowerCase().endsWith(staffAccountDomain), 'Use your assigned user ID to sign in.', 401);
        const login = await auth.login(input, state.demo, email);
        if (input.loginId !== undefined || input.guest === true) {
          const identity = login.id ? login : await auth.user(login.token, state.demo);
          requireThat(identity?.id, 'Could not verify this account. Try signing in again.', 401);
          const role = identity.role || state.employees.find(row => row.id === identity.id && roles.includes(row.role))?.role;
          if (input.loginId !== undefined) requireThat(role, 'This account does not have staff access for this restaurant.', 403);
          else requireThat(!role, 'Use the staff sign-in page for this account, or continue ordering as a guest.', 403);
        }
        return json({ ok: true }, 200, setCookie(url, staffCookie, login.token, login.maxAge));
      }
      if (action === 'register' && post) {
        const ip = request.headers.get('x-vercel-forwarded-for') || 'local';
        await mutate(slug, current => limit(current, 'register:' + hash(ip), 6));
        await auth.register(input);
        return json({ ok: true });
      }

      if (action === 'recover' && post) {
        requireThat(!state.demo, 'Password recovery is unavailable for the demo.', 404);
        const ip = request.headers.get('x-vercel-forwarded-for') || 'local';
        await mutate(slug, current => limit(current, 'recover:' + hash(ip), 4));
        const verifier = randomBytes(32).toString('base64url');
        const redirectTo = new URL('/reset-password', origin || url.origin).href;
        await auth.requestRecovery(input, verifier, redirectTo);
        return json({ ok: true }, 200, setCookie(url, recoveryCookie, verifier, 3600, '/api/reset-password'));
      }
      if (action === 'reset-password' && post) {
        requireThat(!state.demo, 'Password recovery is unavailable for the demo.', 404);
        const session = await auth.resetPassword(input, cookieValue(request, recoveryCookie));
        const employee = state.employees.find(row => row.id === session.id && row.role !== 'revoked');
        return json({ ok: true, next: employee ? '/staff/' + (slug === defaultSlug ? publicRestaurantSlug(slug) : slug) : '/' }, 200,
          setCookie(url, staffCookie, session.token, session.maxAge),
          setCookie(url, recoveryCookie, '', 0, '/api/reset-password'));
      }

      const authToken = cookieValue(request, staffCookie);
      const user = await auth.user(authToken, state.demo);
      const roleFor = current => user?.role || current.employees.find(row => row.id === user?.id && roles.includes(row.role))?.role;
      const guestAccount = current => user && !user.role && !current.employees.some(row => row.id === user.id) ? user.id : null;
      // Staff polling endpoint. Return the authorized restaurant snapshot used by
      // staff/index.js and refresh.js; callers must not fetch raw database state.
      if (action === 'staff' && !post) {
        const role = roleFor(state);
        requireThat(role, 'Sign in with a restaurant staff account.', 401);
        const kitchen = role === 'kitchen';
        const orders = state.orders.filter(order => !kitchen || releasedToKitchen(order));
        const base = {
          role, name: state.name, demo: state.demo, branches: state.branches, tables: kitchen ? [] : state.tables,
          targetMinutes: state.targetMinutes, orders: orders.map(order => ({ ...orderView(order), session: order.session,
            ...(kitchen ? {} : { servingAssignment: assignmentView(order.servingStaff, user.id) }),
            ...(role === 'admin' && order.feedback ? { feedback: order.feedback } : {}),
            ...(order.kitchenIssue && (role !== 'kitchen' || !order.kitchenIssue.resolvedAt) ? { kitchenIssue: order.kitchenIssue } : {}) })),
          sessions: kitchen ? [] : state.sessions.filter(session => !session.closed).map(({ id, table, createdAt }) => ({ id, table, createdAt })),
          assistance: kitchen ? [] : state.assistance.filter(entry => !entry.resolved).map(({ claimedBy, ...entry }) =>
            ({ ...entry, assignment: assignmentView(claimedBy, user.id) }))
        };
        return json(role === 'admin' ? { ...base, menu: state.menu.filter(item => !item.archived),
          categories: state.categories, menus: restaurantMenus(state), employees: state.employees.map(({ id, name, loginId, role }) =>
            ({ key: employeeKey(slug, id), name, loginId, role })), promotions: state.promotions,
          settings: { name: state.name, description: state.description, taxBps: state.taxBps, serviceBps: state.serviceBps,
            targetMinutes: state.targetMinutes, orderEditGraceSeconds: state.orderEditGraceSeconds ?? 5, payAfterEnabled: state.payAfterEnabled ?? state.demo,
            assistanceEnabled: state.assistanceEnabled !== false }, analytics: analytics(state.orders) } : base);
      }
      if (action === 'staff/employee-password' && post) {
        const password = typeof input.password === 'string' ? input.password : '';
        const employee = await mutate(slug, current => {
          requireThat(roleFor(current) === 'admin' && !current.demo, 'This action requires a restaurant administrator.', 403);
          requireThat(password.length >= 10 && password.length <= 128, 'Use a password of 10 to 128 characters.');
          const target = current.employees.find(row => employeeKey(slug, row.id) === input.id && row.role !== 'revoked');
          requireThat(target && staffIdPattern.test(target.loginId || ''), 'Choose an active user ID account.', 404);
          limit(current, 'staff-password:' + hash(user.id), 5);
          return target;
        });
        await auth.resetStaffPassword(employee.id, staffEmail(slug, employee.loginId), password);
        await mutate(slug, current => {
          current.audit.push({ action: 'employee-password', actor: user.id, subject: employee.id, at: new Date().toISOString() });
        });
        return json({ ok: true });
      }
      // All staff writes enter this branch. Resolve the staff identity before
      // running a versioned mutation; individual tasks validate role, ownership
      // and current order/visit state so stale buttons cannot bypass a rule.
      if (post && action.startsWith('staff/')) {
        const task = action.slice(6);
        let managementInput = input;
        if (task === 'employee') {
          requireThat(roleFor(state) === 'admin', 'This action requires an administrator.', 403);
          requireThat(roles.includes(input.role) || (input.id && input.role === 'revoked'), 'Choose a staff role.');
          if (input.id) {
            const employee = state.employees.find(row => employeeKey(slug, row.id) === input.id);
            requireThat(employee, 'Staff account not found.', 404);
            managementInput = { id: employee.id, role: input.role };
          } else {
            const loginId = typeof input.loginId === 'string' ? input.loginId.trim().toLowerCase() : '';
            const isEmail = loginId.length <= 254 && emailPattern.test(loginId) && !loginId.endsWith(staffAccountDomain);
            requireThat(isEmail || staffIdPattern.test(loginId), 'Enter an email address or a user ID of 3 to 32 letters, numbers, dots, dashes, or underscores.');
            requireThat(!state.demo, 'Staff account creation requires a connected restaurant.', 503);
            const password = typeof input.password === 'string' ? input.password : '';
            requireThat(password.length <= 128, 'Use a password of 10 to 128 characters.');
            const id = await auth.staffAccount(isEmail ? loginId : staffEmail(slug, loginId), password);
            managementInput = { id, loginId, role: input.role };
          }
        }
        const result = await mutate(slug, current => {
          const role = roleFor(current);
          requireThat(role, 'Sign in with a restaurant staff account.', 401);
          if (task === 'reset') {
            requireThat(role === 'admin' && current.demo && demoEnabled, 'Reset is available only for the demo administrator.', 403);
            Object.assign(current, demoRestaurant());
            return { ok: true };
          }
          if (task === 'table-order') {
            requireThat(role === 'admin', 'Only administrators can add table orders.', 403);
            requireThat(current.payAfterEnabled ?? current.demo, 'Enable Pay after in Settings first.', 409);
            const table = current.tables.find(row => row.code === input.id && row.active);
            requireThat(table, 'Choose an active table.', 404);
            requireThat(input.visit === (table.visit || 0), 'The table visit changed. Reopen the table.', 409);
            requireThat(clean(input.customerName, 80), 'Enter the customer name.');
            // One explicit admin checkout key creates one named party at this table.
            // Retrying Save recovers it; it never takes over a phone's private visit.
            let session = current.sessions.find(row => row.adminOrderKey === input.key && row.table === table.code && !row.closed);
            if (!session) {
              session = { id: randomUUID(), table: table.code, adminOrderKey: input.key, createdAt: new Date().toISOString(), closed: null };
              current.sessions.push(session);
            }
            const branch = current.branches.find(row => row.id === table.branch);
            const catalog = branchCatalog(current, branch);
            const order = placeOrder(current, { ...input, table, session, method: 'cash', timing: 'after', catalog,
              pausedMessage: orderingMessage(branch), expectedTotal: makeQuote(catalog, input.lines).total });
            current.audit.push({ action: 'admin-table-order', actor: user.id, subject: order.id, branch: order.branch, at: order.createdAt });
            return { ok: true };
          } else if (task === 'table-ready') {
            requireThat(role === 'admin' || role === 'service', 'Only Service can mark a table ready.', 403);
            const table = current.tables.find(row => row.code === input.id);
            requireThat(table?.active, 'Choose an active table.', 404);
            requireThat(input.visit === (table.visit || 0), 'The table visit has changed. Refresh Service before marking it ready.', 409);
            const sessions = current.sessions.filter(row => row.table === table.code && !row.closed);
            if (!sessions.length) return { ok: true };
            const ids = new Set(sessions.map(row => row.id));
            const orders = current.orders.filter(row => ids.has(row.session));
            const unpaid = orders.find(order => !['rejected', 'cancelled'].includes(order.status) && !['paid', 'refunded'].includes(order.payment.status));
            requireThat(!unpaid, 'Settle the balance for order #' + unpaid?.number + ' before marking this table ready.', 409);
            const unserved = orders.find(order => ![...terminal, 'served'].includes(order.status));
            requireThat(!unserved, 'Finish serving order #' + unserved?.number + ' before marking this table ready.', 409);
            requireThat(!orders.some(order => order.kitchenIssue && !order.kitchenIssue.resolvedAt), 'Resolve the kitchen issues for this table first.', 409);
            requireThat(!current.assistance.some(row => ids.has(row.session) && row.kind !== 'bill' && !row.resolved),
              'Resolve open assistance requests before marking this table ready.', 409);
            const at = new Date().toISOString();
            for (const order of orders.filter(row => row.status === 'served')) updateStatus(order, role, 'completed');
            for (const session of sessions) session.closed = at;
            for (const entry of current.assistance.filter(row => ids.has(row.session) && !row.resolved)) {
              entry.resolved = true;
              entry.resolvedAt = at;
            }
            table.visit = (table.visit || 0) + 1;
          } else if (['status', 'payment', 'refund', 'approve-order', 'claim-serving', 'flag-kitchen', 'resolve-kitchen'].includes(task)) {
            const order = current.orders.find(row => row.id === input.id);
            requireThat(order, 'Order not found.', 404);
            if (task === 'flag-kitchen') {
              requireThat(role === 'admin' || role === 'kitchen', 'Only Kitchen and Admin can flag preparation issues.', 403);
              requireThat(releasedToKitchen(order) && ['received', 'confirmed', 'preparing', 'ready'].includes(order.status), 'This kitchen ticket is no longer active.', 409);
              const reason = clean(input.reason, 250);
              requireThat(reason, 'Describe the preparation issue.');
              if (order.kitchenIssue && !order.kitchenIssue.resolvedAt) {
                requireThat(order.kitchenIssue.reason === reason, 'Resolve the current kitchen issue first.', 409);
                return { ok: true };
              }
              order.kitchenIssue = { reason, at: new Date().toISOString() };
            } else if (task === 'resolve-kitchen') {
              requireThat(role === 'admin' || role === 'service', 'Only Service and Admin can resolve kitchen issues.', 403);
              requireThat(order.kitchenIssue, 'Kitchen issue not found.', 404);
              if (order.kitchenIssue.resolvedAt) return { ok: true };
              const resolution = clean(input.reason, 250);
              requireThat(resolution, 'Describe how the issue was resolved.');
              Object.assign(order.kitchenIssue, { resolution, resolvedAt: new Date().toISOString() });
            } else if (task === 'claim-serving') {
              requireThat(['admin', 'service'].includes(role), 'Only Service can claim a serving task.', 403);
              requireThat(order.status === 'ready', 'This order is no longer waiting to be served.', 409);
              if (order.servingStaff === user.id) return { ok: true };
              requireThat(!order.servingStaff, 'Another staff member claimed this serving task.', 409);
              order.servingStaff = user.id;
            } else if (task === 'approve-order') {
              requireThat(role === 'admin' || role === 'service', 'Only service staff and administrators can accept pay-after orders.', 403);
              requireThat(!editingOrder(order), 'The customer is still allowed to edit. Wait for the edit period to end.', 409);
              if (order.payAfter && order.serviceApprovedAt) return { ok: true };
              requireThat(awaitingServiceApproval(order), 'This order is not awaiting service approval.', 409);
              order.serviceApprovedAt = new Date().toISOString();
            } else if (task === 'status') {
              if (input.status === order.status && transitions[order.history.at(-2)?.status]?.[input.status]?.includes(role)
                && (input.status !== 'served' || role === 'admin' || !order.servingStaff || order.servingStaff === user.id)) return { ok: true };
              const advancesFulfillment = ['confirmed', 'preparing', 'ready', 'served'].includes(input.status);
              if (['ready', 'served', 'completed'].includes(input.status)) {
                requireThat(!order.kitchenIssue || order.kitchenIssue.resolvedAt, 'Resolve the kitchen issue before continuing.', 409);
              }
              if (role === 'kitchen' || advancesFulfillment) {
                requireThat(releasedToKitchen(order), 'Record full payment or have Service accept this pay-after order before sending it to the kitchen.', 409);
              }
              if (input.status === 'served' && role === 'service') {
                requireThat(!order.servingStaff || order.servingStaff === user.id, 'Another staff member claimed this serving task.', 409);
                order.servingStaff = user.id;
              }
              updateStatus(order, role, input.status, input.reason);
            }
            else if (task === 'refund') refundOrder(order, role, input.reason);
            else {
              payOrder(order, role, input, current.demo);
              if (order.payment.status === 'paid') {
                current.assistance.filter(row => row.orderId === order.id && row.kind === 'bill').forEach(row => { row.resolved = true; });
              }
            }
          } else if (task === 'assist' || task === 'claim-assistance' || task === 'close') {
            requireThat(role === 'admin' || role === 'service', 'This action requires service staff or an administrator.', 403);
            if (task !== 'close') {
              const entry = current.assistance.find(row => row.id === input.id);
              requireThat(entry, 'Request not found.', 404);
              if (task === 'claim-assistance') {
                requireThat(!entry.resolved && entry.kind !== 'bill', 'This request is no longer available to claim.', 409);
                if (entry.claimedBy === user.id) return { ok: true };
                requireThat(!entry.claimedBy, 'Another staff member claimed this request.', 409);
                entry.claimedBy = user.id;
              } else {
                if (entry.resolved) return { ok: true };
                requireThat(role === 'admin' || !entry.claimedBy || entry.claimedBy === user.id, 'Another staff member claimed this request.', 409);
                entry.resolved = true;
                entry.resolvedAt = new Date().toISOString();
              }
            } else {
              const session = current.sessions.find(row => row.id === input.id);
              requireThat(session, 'Session not found.', 404);
              requireThat(!current.orders.some(order => order.session === session.id && !terminal.includes(order.status)), 'Complete outstanding orders before closing the session.');
              requireThat(!current.assistance.some(row => row.session === session.id && row.kind !== 'bill' && !row.resolved),
                'Resolve outstanding assistance requests before closing the session.', 409);
              session.closed = new Date().toISOString();
              current.assistance.filter(row => row.session === session.id).forEach(row => { row.resolved = true; });
            }
          } else {
            requireThat(role === 'admin', 'This action requires an administrator.', 403);
            manage(current, task, managementInput);
          }
          current.audit.push({ action: task, actor: user.id, subject: clean(managementInput.id || input.code), at: new Date().toISOString() });
          return { ok: true };
        });
        return json(result);
      }

      const findTable = current => {
        const table = current.tables.find(row => row.code === input.table && row.active);
        requireThat(table, 'This table is unavailable. Ask a staff member for the current QR code.', 404);
        return table;
      };
      const oldToken = cookieValue(request, guestCookie);
      // Guest ownership uses an opaque HttpOnly cookie, not the visible table
      // code alone. The table URL locates the restaurant/table; the token binds
      // this browser to its guest sessions and orders within that table visit.
      const validToken = oldToken && /^[A-Za-z0-9_-]{43}$/.test(oldToken);
      const token = validToken ? oldToken : randomBytes(32).toString('base64url');
      const guestHash = hash(token);
      const ownSessions = current => {
        const guestId = guestAccount(current);
        return current.sessions.filter(s => s.user ? s.user === guestId : s.guest === guestHash);
      };
      // Customer polling endpoint. Assemble the branch menu, current visit and
      // guest-visible orders. On first access, return the cookie needed for later
      // writes. Public menu viewing does not grant staff or other-guest access.
      if (action === 'menu' && !post) {
        const table = findTable(state);
        // Clearing the table closes every party's session. Keep those orders in
        // staff history, but never send them back to a customer's cleared table.
        const sessions = ownSessions(state).filter(session => session.table === table.code && !session.closed);
        const sessionIds = new Set(sessions.map(session => session.id));
        const orders = state.orders.filter(row => row.table === table.code && sessionIds.has(row.session));
        const session = sessions.find(row => !row.closed);
        const currentVisit = session;
        const branch = state.branches.find(row => row.id === table.branch);
        const catalog = branchCatalog(state, branch);
        const menu = catalog.menu.filter(item => !item.archived);
        const assistanceRequests = session ? [...new Map(state.assistance.filter(row => row.session === session.id && row.kind !== 'bill')
          .map(row => [row.kind || 'waiter', { kind: row.kind || 'waiter', resolved: row.resolved }])).values()] : [];
        return json({ name: state.name, description: state.description, demo: state.demo, paymongoTestEnabled: paymongoEnabled(slug),
          branch: branch?.name, table: table.name, visit: table.visit || 0, orderingMessage: orderingMessage(branch),
          payAfterEnabled: state.payAfterEnabled ?? state.demo, assistanceEnabled: state.assistanceEnabled !== false,
          categories: catalog.categories, menu, orders: orders.map(orderView).reverse(), session: session?.id,
          visitOrderIds: currentVisit ? orders.filter(order => order.session === currentVisit.id).map(order => order.id) : [],
          assistance: assistanceRequests.some(row => !row.resolved), assistanceRequests,
          billRequests: state.assistance.filter(row => row.session === session?.id && row.kind === 'bill' && !row.resolved).map(row => row.orderId),
          recommendations: recommendations(catalog, clean(input.cart, 300).split(',').filter(Boolean), orders),
          hasAccount: Boolean(guestAccount(state)) }, 200, !validToken ? setCookie(url, guestCookie, token, 2592000) : undefined);
      }

      requireThat(post && ['session', 'quote', 'order', 'edit-order', 'split', 'pay', 'renew-test-payment', 'paymongo-test/create', 'paymongo-test/check', 'assistance', 'bill-out', 'feedback'].includes(action), 'Action not found.', 404);
      requireThat(validToken, 'Open the table menu before placing an order.', 403);
      // Delegate sandbox QR creation/checking to its own handler. Provider calls
      // run outside generic mutation retries; the handler separately reserves,
      // verifies and saves the owned order. It returns display data, never keys.
      if (action.startsWith('paymongo-test/')) {
        requireThat(paymongoEnabled(slug), 'PayMongo sandbox checkout is unavailable.', 403);
        return json(await paymongoCheckout({ slug, action: action.endsWith('/create') ? 'create' : 'check', input, ownSessions, findTable }));
      }
      // Reprice the draft against the current branch catalog. Checkout uses this
      // result for review; a previous matching attempt may return its existing
      // order so a network retry does not create a duplicate.
      if (action === 'quote') {
        const table = findTable(state);
        requireThat((input.visit ?? 0) === (table.visit || 0), 'This visit has ended. Scan your table QR to start a new visit.', 410);
        if (typeof input.key === 'string') {
          const session = ownSessions(state).find(row => row.table === table.code && !row.closed);
          const order = session && state.orders.find(row => row.session === session.id && row.key === input.key);
          if (order) return json({ existingOrder: orderView(order) });
        }
        const branch = state.branches.find(row => row.id === table.branch);
        const message = orderingMessage(branch);
        requireThat(!message, message, 409);
        return json(makeQuote(branchCatalog(state, branch), input.lines));
      }
      return json(await mutate(slug, current => {
        const table = findTable(current);
        if (['session', 'order', 'edit-order', 'assistance'].includes(action)) {
          requireThat((input.visit ?? 0) === (table.visit || 0), 'This visit has ended. Scan your table QR to start a new visit.', 410);
        }
        const sessions = ownSessions(current);
        let session = sessions.find(row => row.table === table.code && !row.closed);
        if (action === 'feedback') {
          const order = current.orders.find(row => row.id === input.id && row.table === table.code && sessions.some(s => s.id === row.session));
          requireThat(order && ['served', 'completed'].includes(order.status), 'Feedback opens once your food has been served.', 404);
          if (order.feedback) return orderView(order);
          const validRating = rating => Number.isInteger(rating) && rating >= 1 && rating <= 5;
          requireThat(validRating(input.rating), 'Choose a rating from 1 to 5.');
          const categories = {};
          for (const name of ['food', 'service', 'wait', 'cleanliness', 'value']) {
            const rating = input.categories?.[name];
            if (validRating(rating)) categories[name] = rating;
          }
          order.feedback = { rating: input.rating, categories, comment: clean(input.comment, 500), at: new Date().toISOString() };
          current.audit.push({ action: 'guest-feedback', actor: 'guest', subject: order.id, branch: order.branch, at: order.feedback.at });
          return orderView(order);
        }
        // These guest bill actions require an owned order. Splitting and the
        // original local QR simulation use orders.mjs; PayMongo test payments
        // follow the separate provider-verification route above.
        if (action === 'edit-order') {
          const order = current.orders.find(row => row.id === input.id && row.table === table.code && sessions.some(s => s.id === row.session && !s.closed));
          requireThat(order, 'Order not found.', 404);
          const branch = current.branches.find(row => row.id === table.branch);
          requireThat(!orderingMessage(branch), orderingMessage(branch), 409);
          editOrder(order, branchCatalog(current, branch), input);
          current.audit.push({ action: 'order-edited', actor: 'guest', subject: order.id, branch: order.branch, at: order.editedAt });
          return orderView(order);
        }
        if (action === 'split' || action === 'pay' || action === 'renew-test-payment') {
          const order = current.orders.find(row => row.id === input.id && row.table === table.code && sessions.some(s => s.id === row.session));
          requireThat(order, 'Order not found.', 404);
          const ownerSession = sessions.find(s => s.id === order.session);
          requireThat(!ownerSession.closed, 'This dining session has closed.');
          if (action === 'split') {
            requireThat(order.payment.method !== 'paymongo_test', 'PayMongo sandbox checkout currently supports full-order payments only.', 409);
            splitOrder(order, input);
          }
          else if (action === 'renew-test-payment') renewTestPayment(order, current.demo);
          else payOrder(order, 'guest', input, current.demo);
          return orderView(order);
        }
        if (action === 'bill-out') {
          requireThat(session, 'No active dining session.', 404);
          const order = current.orders.find(row => row.id === input.id && row.session === session.id && row.table === table.code);
          requireThat(order && order.payment.method === 'cash' && order.payment.status === 'pending' && !terminal.includes(order.status),
            'This order does not have an outstanding cash balance.', 404);
          requireThat(!editingOrder(order), 'Wait for the edit period to end before requesting the bill.', 409);
          requireThat(!awaitingServiceApproval(order), 'Wait for Service to accept the order before requesting the bill.', 409);
          if (!current.assistance.some(row => row.kind === 'bill' && row.orderId === order.id && !row.resolved)) {
            limit(current, 'guest:' + session.id, 20);
            current.assistance.push({ id: randomUUID(), kind: 'bill', orderId: order.id, table: table.code,
              tableName: table.name, branch: table.branch, session: session.id, createdAt: new Date().toISOString(), resolved: false });
          }
          return { ok: true };
        }
        if (!session) {
          limit(current, 'session:' + table.code, 50);
          session = { id: randomUUID(), table: table.code, guest: guestHash, user: guestAccount(current), createdAt: new Date().toISOString(), closed: null };
          current.sessions.push(session);
        } else if (!session.user) session.user = guestAccount(current);
        if (action === 'session') return { ok: true };
        // Final order placement: enforce ordering availability, choose the
        // current branch catalog, validate the checkout attempt and expected
        // total, then return a public order snapshot to the customer controller.
        if (action === 'order') {
          const prior = typeof input.key === 'string' && current.orders.find(row => row.session === session.id && row.key === input.key);
          if (prior) return orderView(prior);
          limit(current, 'guest:' + session.id, 20);
          requireThat(input.method === 'cash' || current.demo || (input.method === 'paymongo_test' && paymongoEnabled(slug)), 'Pay a staff member in person.');
          requireThat(input.method !== 'paymongo_test' || paymongoEnabled(slug), 'PayMongo sandbox checkout is unavailable.', 403);
          requireThat(input.timing !== 'after' || (current.payAfterEnabled ?? current.demo), 'This restaurant requires payment before preparation.', 422);
          const branch = current.branches.find(row => row.id === table.branch);
          const order = placeOrder(current, { table, session, method: input.method, timing: input.timing, key: input.key, lines: input.lines,
            expectedTotal: input.expectedTotal, customerName: input.customerName, orderNote: input.orderNote,
            catalog: branchCatalog(current, branch), pausedMessage: orderingMessage(branch), paymongoTestEnabled: paymongoEnabled(slug) });
          current.audit.push({ action: 'order-placed', actor: 'guest', subject: order.id, branch: order.branch, at: order.createdAt });
          return orderView(order);
        }
        requireThat(current.assistanceEnabled !== false, 'Digital assistance is unavailable. Ask staff at the restaurant.', 403);
        const kind = input.kind ?? 'waiter';
        requireThat(assistanceKinds.includes(kind), 'Choose an assistance request.');
        if (!current.assistance.some(row => row.session === session.id && (row.kind || 'waiter') === kind && !row.resolved)) {
          limit(current, 'guest:' + session.id, 20);
          const entry = { id: randomUUID(), kind, table: table.code, tableName: table.name, branch: table.branch, session: session.id,
            createdAt: new Date().toISOString(), resolved: false };
          current.assistance.push(entry);
          current.audit.push({ action: 'guest-assistance', actor: 'guest', subject: entry.id, branch: entry.branch, at: entry.createdAt });
        }
        return { ok: true };
      // Finish preparing the change, save it through mutate(), then send its
      // result back to the page as JSON. If saving fails, continue to catch below.
      }));
    } catch (error) {
      // ---- Something prevented this request from finishing ----
      // This handles errors raised while processing this one request, including
      // operations we waited for. It does not handle unrelated background work.

      // InputError means we deliberately stopped an action for a known reason:
      // for example, a dish sold out, an order total changed, a table was cleared,
      // or this staff role cannot perform the action. Send that explanation and
      // its status back to the page so the person knows what to correct.
      if (error instanceof InputError) return json({ error: error.message }, error.status);

      // Other errors are unexpected: for example, the database is unreachable,
      // PayMongo times out, or our code tries to use a missing value. Record the
      // actual error in the server log so a developer can investigate it.
      console.error(error);

      // Do not send those internal details to the customer. Send a general
      // failure message instead; 500 means the server could not finish the
      // request. public/shared/api.js receives this reply and raises an error;
      // the staff/customer page then shows the message in its form or toast.
      return json({ error: 'KusinaFlow could not complete the request. Try again shortly.' }, 500);
    }
  };
}
