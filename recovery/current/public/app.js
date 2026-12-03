import { initializeLanguage, languageControl, setCopy, ui } from './i18n.js';
export const root = document.querySelector('#kusinaflow') || document.querySelector('#scanserve');
initializeLanguage(root);
const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
const manilaClock = new Intl.DateTimeFormat('en-PH', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' });
export const currency = value => peso.format(value / 100);
export const esc = (value = '') => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const labels = { received: 'Order received', confirmed: 'Confirmed', preparing: 'Preparing', ready: 'Ready to serve', served: 'Served', completed: 'Completed', cancelled: 'Cancelled', rejected: 'Rejected', paid: 'Paid', failed: 'Failed', pending: 'Pending', refunded: 'Refunded' };
export const badge = status => '<span class="status ' + esc(status) + '">' + ui(labels[status] || status) + '</span>';
export const time = date => {
  const instant = new Date(date);
  return Number.isFinite(+instant) ? manilaClock.format(instant) : '—';
};
const demoPath = '/restaurant/mesa-demo/table/demo-table-12';
const photos = {
  adobo: 'https://commons.wikimedia.org/wiki/Special:FilePath/Filipino%20Chicken%20Adobo.JPG?width=640',
  sisig: 'https://commons.wikimedia.org/wiki/Special:FilePath/Pork%20sisig%20and%20halo-halo.jpg?width=640'
};
const localDemo = root.dataset.localDemo === 'true';
const restaurant = root.dataset.restaurant || (localDemo ? 'mesa-demo' : '');
let context = { slug: restaurant };

export async function api(action, input = {}, method = 'GET') {
  const params = { ...context, ...input };
  const path = '/api/' + action;
  const reading = method === 'GET';
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  let response, data;
  try {
    response = await fetch(reading ? path + '?' + new URLSearchParams(params) : path, reading
      ? { cache: 'no-store', signal: controller.signal }
      : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params), signal: controller.signal });
    data = await response.json().catch(error => {
      if (controller.signal.aborted) throw error;
      return null;
    });
  } catch (error) {
    if (controller.signal.aborted || error.name === 'TimeoutError') {
      throw new Error(reading ? 'The connection is taking too long. Try again.' : 'Could not confirm the request. Check the latest status or try again.');
    }
    throw new Error('Could not connect. Check your internet connection and try again.');
  } finally {
    window.clearTimeout(timeout);
  }
  if (!data || typeof data !== 'object') throw Object.assign(new Error('KusinaFlow could not load this request. Try again.'), { status: response.status });
  if (!response.ok) throw Object.assign(new Error(data.error || 'Request failed.'), { status: response.status });
  return data;
}

export function keepViewSynced(refresh, showProblem) {
  let pending = false;
  let checkAgain = false;
  const markOffline = () => showProblem('Offline · This view is out of date.');
  async function check(immediate = false) {
    if (document.hidden) return;
    if (navigator.onLine === false) { markOffline(); return; }
    if (pending) { checkAgain ||= immediate; return; }
    pending = true;
    try {
      await refresh();
    } catch (error) {
      showProblem('Connection lost · This view is out of date.', error);
    } finally {
      pending = false;
      if (checkAgain) { checkAgain = false; void check(); }
    }
  }
  window.addEventListener('offline', markOffline);
  window.addEventListener('online', () => void check(true));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void check(true);
  });
  window.addEventListener('pageshow', event => { if (event.persisted) void check(true); });
  window.setInterval(() => void check(), 3500);
  if (navigator.onLine === false) markOffline();
}

export const brand = '<a class="brand" href="/"><img src="/logo.svg" width="34" height="34" alt=""><span>Kusina<b>Flow</b></span></a>';
export function shell(body, right = '') {
  const theme = '<button type="button" class="button light theme-toggle" data-theme-toggle aria-label="Dark mode" data-copy-aria-label="Dark mode" title="Dark mode" data-copy-title="Dark mode" aria-pressed="'
    + (document.documentElement.dataset.theme === 'dark') + '">' + '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.7 14.4A8.8 8.8 0 0 1 9.6 3.3a9 9 0 1 0 11.1 11.1Z"/></svg>' + '</button>';
  root.innerHTML = '<header class="top"><div class="top-inner">' + brand + '<nav aria-label="Main navigation" data-copy-aria-label="Main navigation">' + right + languageControl() + theme + '</nav></div></header>' + body
    + '<footer><span>KusinaFlow</span><span>' + (localDemo ? 'Built for Filipino restaurants.' : '<a href="/menu-photo-credits.html"><span data-copy="Menu photo credits">Menu photo credits</span></a>') + '</span></footer><div class="toast" role="status" aria-live="polite"></div>';
}
let toastTimer;
export function notify(message, error = false) {
  const toast = document.querySelector('.toast');
  setCopy(toast, message);
  toast.className = 'toast shown' + (error ? ' error' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.className = 'toast'; }, 5200);
}
export const qrURL = url => '/qr?url=' + encodeURIComponent(url);
const icons = {
  table: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h8M8 12h8m-8 4h5"/>',
  menu: '<path d="M4 19h16M5 15h14a7 7 0 0 0-14 0Zm7-9V4"/>',
  orders: '<rect x="5" y="4" width="14" height="16" rx="3"/><path d="M9 9h6m-6 4h6m-6 3h4"/>',
  bell: '<path d="M6 11a6 6 0 0 1 12 0c0 4 2 4 2 6H4c0-2 2-2 2-6m4 9h4"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',
  check: '<path d="m5 12 4 4L19 6"/>'
};
export const icon = name => '<svg class="ui-icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + icons[name] + '</svg>';
const demoCredentials = [
  ['Administrator', 'admin'], ['Kitchen', 'kitchen'], ['Service', 'service']
];

async function restaurantHome() {
  if (!restaurant) {
    shell('<main class="wrap empty"><h1>KusinaFlow</h1><p>Set RESTAURANT_SLUG to the restaurant you provisioned.</p><a class="button" href="/login"><span data-copy="Staff sign in">Staff sign in</span></a></main>');
    return;
  }
  const catalog = await api('catalog');
  document.title = catalog.name === 'KusinaFlow' ? catalog.name : catalog.name + ' | KusinaFlow';
  const sections = catalog.categories.map(category => {
    const dishes = catalog.dishes.filter(dish => dish.category === category.id);
    if (!dishes.length) return '';
    return '<section class="landing-section"><h2>' + esc(category.name) + '</h2><div class="dish-grid">' + dishes.map(dish =>
      '<article class="dish"><div class="dish-photo">' + (dish.image ? '<img src="' + esc(dish.image) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '')
      + '</div><div class="dish-details"><span class="dish-price">' + currency(dish.price) + '</span><h3>' + esc(dish.name) + '</h3><p>' + esc(dish.description) + '</p>'
      + (dish.dietary ? '<small>' + esc(dish.dietary) + '</small>' : '') + (dish.allergens ? '<small>Allergens: ' + esc(dish.allergens) + '</small>' : '')
      + (dish.available ? '' : '<small><span data-copy="Sold out">Sold out</span></small>') + '</div></article>').join('') + '</div></section>';
  }).filter(Boolean);
  shell('<main class="wrap guest"><section class="menu-head"><div><p class="overline">DINE-IN MENU</p><h1>' + esc(catalog.name) + '</h1><p>' + esc(catalog.description)
    + '</p><p>Scan the QR code at your table to order.</p></div><a class="button" href="/table">Enter table code</a></section>'
    + (sections.length ? sections.join('') : '<p class="empty">The menu is being prepared.</p>') + '</main>');
}

function tableEntry() {
  shell('<main class="wrap entry-page"><section class="entry-card"><span class="entry-icon">' + icon('table') + '</span>'
    + '<h1>Enter your table code</h1><p>Enter the code from your table’s QR link to start an order.</p>'
    + '<form id="table-entry"><label>Table code<input name="table" required maxlength="128" pattern="[A-Za-z0-9_\\-]+" autocapitalize="none" spellcheck="false" aria-describedby="table-help"></label>'
    + '<p class="muted" id="table-help">Need the code? Scan the QR at your table or ask a staff member.</p><button class="button">Start ordering</button><p class="feedback" role="status"></p></form></section>'
    + '<a class="button light" href="/">Browse the menu</a></main>');
  const form = document.querySelector('#table-entry');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const table = form.elements.table.value.trim();
    const button = form.querySelector('button');
    const feedback = form.querySelector('.feedback');
    button.disabled = true;
    feedback.textContent = 'Checking table code.';
    try {
      await api('menu', { slug: restaurant, table });
      location.assign('/r/' + encodeURIComponent(restaurant) + '/' + encodeURIComponent(table));
    } catch (error) {
      feedback.textContent = error.message;
      button.disabled = false;
    }
  });
}

function landing() {
  const qr = qrURL(location.origin + '/r/mesa-demo/demo-table-12');
  shell('<main><section class="hero"><div class="hero-inner"><div class="hero-copy"><p class="overline">QR DINING FOR FILIPINO RESTAURANTS</p><h1>Scan. Order.<br>Pay. Enjoy.</h1><p class="lede">Guests order from their table. The kitchen sees tickets as they come in. The whole team knows what’s ready to serve.</p><div class="actions"><a class="button" href="' + demoPath + '">Request a Demo <span aria-hidden="true">↗</span></a><a class="button light" href="/login"><span data-copy="Staff sign in">Staff sign in</span></a></div></div>'
    + '<div class="hero-object"><div class="qr-stand">' + brand + '<p>Scan to order</p><img src="' + qr + '" width="155" height="155" alt="QR code for the demo table"><small>MESA AT BAYAN · TABLE 12</small></div><div class="hero-ticket"><span class="overline">KITCHEN TICKET</span><strong>Table 12</strong><span>1 × Sizzling Pork Sisig</span>' + badge('preparing') + '</div></div></div></section>'
    + '<section class="wrap landing-section" id="features"><p class="overline">THE GUEST JOURNEY</p><h2>From table to kitchen in a scan.</h2><ol class="journey">' + ['Scan the table QR', 'Browse the menu', 'Customize and add', 'Choose how to pay', 'Kitchen prepares', 'Track and enjoy'].map(s => '<li>' + s + '</li>').join('') + '</ol><div class="feature-grid"><article><h3>For guests</h3><p>Browse Filipino favorites, customize each dish, split the bill, and track your order from your phone.</p></article><article><h3>For restaurants</h3><p>Manage menus and table QR codes. Send orders straight to the kitchen and tell service staff when food is ready.</p></article><article><h3>Smart suggestions</h3><p>Recommend dishes using popular orders, menu pairings, and restaurant promotions. The demo uses rules and a QR Ph payment simulation.</p></article></div></section>'
    + '<section class="wrap ending"><div><h2>Ready to try it at your table?</h2><p>Start an order at our demo restaurant.</p></div><a class="button" href="' + demoPath + '">Open demo menu</a></section></main>',
    '<a href="/#features">Features</a><a href="/login"><span data-copy="Staff sign in">Staff sign in</span></a>');
}

function legacyGuestDestination(next) {
  return typeof next === 'string' && /^\/(?:restaurant\/[a-z0-9-]+\/table|r\/[a-z0-9-]+)\/[a-zA-Z0-9_-]+$/.test(next) ? next : '';
}

function authPage(staffAccess = false) {
  const slug = new URLSearchParams(location.search).get('restaurant') || restaurant;
  context = { slug };
  const nextParam = new URLSearchParams(location.search).get('next');
  const guestDestination = legacyGuestDestination(nextParam);
  if (guestDestination) {
    location.replace(guestDestination);
    return;
  }
  const staffNext = nextParam && /^\/staff\/[a-z0-9-]+(?:\/[a-z-]+)?$/.test(nextParam);
  const next = staffNext ? nextParam : '';
  const query = '?restaurant=' + encodeURIComponent(slug) + (next ? '&next=' + encodeURIComponent(next) : '');
  const kitchenLogin = staffNext && next.endsWith('/kitchen');
  const portalLogin = staffNext && !kitchenLogin && /\/(analytics|settings|people|menu)$/.test(next);
  const authIntro = kitchenLogin ? 'Start your kitchen shift' : 'Run your restaurant from one place';
  const title = kitchenLogin ? 'Kitchen staff sign in' : 'Staff sign in';
  shell('<main class="wrap auth' + (kitchenLogin || portalLogin ? ' auth-split' : '') + '">' + (kitchenLogin || portalLogin ? '<aside class="auth-intro"><p class="overline">' + (kitchenLogin ? 'Kitchen screen' : 'Company Portal') + '</p><h2>' + ui(authIntro) + '</h2><p>' + (kitchenLogin ? 'Prepare orders released after payment or Service approval, then tell Service when food is ready.' : 'Manage menus, tables, staff access, and sales for your restaurant.') + '</p></aside>' : '')
    + '<section class="auth-card"><h1>' + ui(title) + '</h1><p class="auth-description muted">' + 'Sign in with the email or user ID assigned by your restaurant.</p>'
    + '<form id="auth">' + (slug && /^[a-z0-9-]{1,64}$/.test(slug)
      ? '<input type="hidden" name="slug" value="' + esc(slug) + '">'
      : '<label>Restaurant ID<input name="slug" required pattern="[a-z0-9-]+" maxlength="64"></label>')
    + '<label><span data-copy="Email or user ID">Email or user ID</span><input name="loginId" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="254" required></label>'
    + '<label><span data-copy="Password">Password</span><input name="password" type="password" autocomplete="current-password" required></label>'
    + '<button class="button"><span data-copy="Sign in">Sign in</span></button><p class="feedback" role="status"></p></form>'
    + (!localDemo ? '<p><a class="inline-link" href="/forgot-password' + query + '">Forgot your password?</a></p>' : '') + '</section>'
    + (localDemo && !next && slug === 'mesa-demo' ? '<aside class="demo-login"><h2>Try a demo role</h2><p>Choose a role to fill in the demo credentials, then sign in.</p><div class="actions">'
      + demoCredentials.map(([label, id]) => '<button class="button light" data-demo="' + id + '">' + label + '</button>').join('') + '</div><a class="inline-link" href="' + demoPath + '">Open the guest menu</a></aside>' : '') + '</main>', '<a href="/">Home</a>');
  const form = document.querySelector('#auth');
  if (staffAccess) document.querySelector('.feedback').textContent = 'Sign in with an account assigned to this restaurant.';
  document.querySelectorAll('[data-demo]').forEach(button => button.addEventListener('click', () => {
    form.elements.loginId.value = button.dataset.demo + '@scanserve.demo';
    form.elements.password.value = root.dataset.demoPassword || '';
  }));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    const feedback = form.querySelector('.feedback');
    button.disabled = true;
    feedback.textContent = 'Please wait…';
    try {
      const input = Object.fromEntries(new FormData(form));
      await api('login', input, 'POST');
      location.assign(next || '/staff/' + input.slug);
    } catch (error) { feedback.textContent = error.message; }
    finally { button.disabled = false; }
  });
}

function recoveryPage(code = '', linkError = false) {
  const slug = new URLSearchParams(location.search).get('restaurant') || restaurant;
  context = { slug };
  const query = '?restaurant=' + encodeURIComponent(slug);
  const label = code ? 'Set a new password' : 'Reset your password';
  shell('<main class="wrap auth"><section class="auth-card"><h1>' + label + '</h1>'
    + (code ? '' : '<p>Open the email link in this same browser. If your account uses a staff user ID, ask a restaurant admin to reset your password in People.</p>')
    + '<form id="recovery"><label>' + (code
      ? 'New password<input type="password" name="password" autocomplete="new-password" required minlength="10" maxlength="128">'
      : 'Email<input name="email" type="email" autocomplete="username" required>') + '</label>'
    + '<button class="button">' + (code ? 'Save password' : 'Send reset link') + '</button><p class="feedback" role="status"></p></form>'
    + '<p><a class="inline-link" href="' + (code ? '/forgot-password' : '/login') + query + '">'
    + (code ? 'Request a new link' : 'Back to sign in') + '</a></p></section></main>');
  const form = document.querySelector('#recovery');
  if (linkError) form.querySelector('.feedback').textContent = 'This reset link is expired or could not be opened. Request a new link below.';
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    const feedback = form.querySelector('.feedback');
    const input = Object.fromEntries(new FormData(form));
    button.disabled = true;
    feedback.textContent = 'Please wait.';
    try {
      const result = await api(code ? 'reset-password' : 'recover', code ? { ...input, code } : input, 'POST');
      if (code) location.replace(result.next);
      else feedback.textContent = 'If the account exists, check your inbox for a password reset link.';
    } catch (error) { feedback.textContent = error.message; }
    finally { button.disabled = false; }
  });
}

function readCart(key) {
  try {
    const data = JSON.parse(sessionStorage.getItem(key) || '[]');
    return Array.isArray(data) ? data.filter(line => typeof line?.id === 'string'
      && Number.isInteger(line.quantity) && line.quantity >= 1 && line.quantity <= 20
      && Array.isArray(line.options) && line.options.every(option => typeof option === 'string')
      && (typeof line.notes === 'string' || line.notes == null)).slice(0, 30) : [];
  }
  catch { return []; }
}
function remember(key, value) {
  try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* Cart remains usable for this visit. */ }
}
const amount = (item, line) => (item.price + item.options.filter(o => line.options.includes(o.id)).reduce((sum, option) => sum + option.price, 0)) * line.quantity;
const totals = data => '<dl class="totals"><div><dt><span data-copy="Subtotal">Subtotal</span></dt><dd>' + currency(data.subtotal) + '</dd></div>'
  + (data.tax ? '<div><dt>Tax</dt><dd>' + currency(data.tax) + '</dd></div>' : '')
  + (data.service ? '<div><dt>Service charge</dt><dd>' + currency(data.service) + '</dd></div>' : '')
  + '<div class="total"><dt><span data-copy="Total">Total</span></dt><dd>' + currency(data.total) + '</dd></div></dl>';

async function guestPage(slug, code) {
  context = { slug, table: code };
  let data = await api('menu');
  const visit = data.visit ?? 0;
  const visitEnded = 'This visit has ended. Scan your table QR to start a new visit.';
  context.visit = visit;
  if (data.hasAccount) await api('session', {}, 'POST');
  const cartRestaurant = slug === restaurant ? root.dataset.cartRestaurant || slug : slug;
  const cartKey = 'cart:' + cartRestaurant + ':' + code + (visit ? ':' + visit : '');
  const attemptKey = cartKey + ':checkout';
  const orderNoteKey = cartKey + ':order-note';
  let orderNote = '';
  try { orderNote = JSON.parse(sessionStorage.getItem(orderNoteKey) || '""'); } catch { /* A note can still be entered. */ }
  if (typeof orderNote !== 'string') orderNote = '';
  let cart = readCart(cartKey);
  let category = '';
  let search = '';
  let active = 'menu';
  let checkoutKey = null;
  let checkoutSignature = '';
  let checkoutTotal = 0;
  let checkoutBusy = false;
  try {
    const saved = JSON.parse(sessionStorage.getItem(attemptKey) || 'null');
    if (saved?.signature === JSON.stringify(cart) && /^[a-f0-9]{32}$/.test(saved.key)) {
      checkoutSignature = saved.signature;
      checkoutKey = saved.key;
    }
  } catch { /* A fresh checkout can still proceed. */ }
  shell('<main class="wrap guest table-guest"><section class="menu-head"><div><p class="guest-location">' + esc(data.name) + ' · ' + esc(data.branch) + ' · Table ' + esc(data.table) + (data.demo ? ' · Demo' : '') + '</p><h1 id="guest-heading" tabindex="-1"><span data-copy="Menu">Menu</span></h1></div><button class="button light guest-call" aria-label="Request assistance" data-copy-aria-label="Request assistance" data-guest="assistance">' + icon('bell') + '</button></section>'
    + '<section id="guest-content"></section><nav class="guest-navigation" aria-label="Guest views" data-copy-aria-label="Guest views"><button type="button" data-view="menu">' + icon('menu') + ui('Menu') + '</button><button type="button" data-view="orders">' + icon('orders') + ui('Your orders') + '</button></nav><dialog id="guest-dialog" aria-labelledby="guest-dialog-title"></dialog></main>');
  const content = document.querySelector('#guest-content');
  const dialog = document.querySelector('#guest-dialog');
  const connection = document.createElement('p');
  connection.className = 'connection-notice';
  connection.setAttribute('role', 'status');
  connection.hidden = true;
  const ordering = document.createElement('p');
  ordering.className = 'connection-notice';
  ordering.setAttribute('role', 'status');
  function updateOrdering() {
    ordering.textContent = data.orderingMessage || '';
    ordering.hidden = !data.orderingMessage;
    document.querySelector('.guest-call').hidden = data.assistanceEnabled === false;
  }
  content.before(connection, ordering);
  updateOrdering();
  const itemById = id => data.menu.find(item => item.id === id);
  const cartTotal = () => cart.reduce((sum, line) => { const item = itemById(line.id); return sum + (item ? amount(item, line) : 0); }, 0);
  function syncCart() { remember(cartKey, cart); }
  function refreshMenu() {
    const list = document.querySelector('#menu-list');
    if (!list) return;
    const found = data.menu.filter(item => (!category || item.category === category)
      && (item.name + ' ' + item.description + ' ' + item.dietary).toLowerCase().includes(search.toLowerCase()));
    const dish = item => {
      const photo = item.image || photos[item.id];
      return '<article class="dish"><div class="dish-photo">' + (photo ? '<img src="' + esc(photo) + '" alt="" width="96" height="96" loading="lazy" referrerpolicy="no-referrer">' : '') + '</div><div class="dish-details"><h3>' + esc(item.name) + '</h3><p>' + esc(item.description) + '</p>'
        + (item.dietary ? '<small>' + esc(item.dietary) + '</small>' : '') + '</div><div class="dish-action"><strong class="dish-price">' + currency(item.price) + '</strong>'
        + (!item.available ? '<span class="sold-out"><span data-copy="Sold out">Sold out</span></span>' : data.orderingMessage ? '' : '<button class="button light" '
          + (item.options.length ? 'data-item' : 'data-quick-add') + '="' + esc(item.id) + '" aria-label="'
          + (item.options.length ? 'Customize and add ' : 'Add ') + esc(item.name) + '">+ Add</button>') + '</div></article>';
    };
    const groups = new Map(data.categories.map(row => [row.id, { name: row.name, items: [] }]));
    groups.set('', { name: 'More dishes', items: [] });
    for (const item of found) (groups.get(item.category) || groups.get('')).items.push(item);
    list.innerHTML = found.length ? [...groups.values()].filter(group => group.items.length).map(group =>
      '<section class="menu-group"><h2>' + esc(group.name) + '</h2><div class="dish-grid">' + group.items.map(dish).join('') + '</div></section>').join('')
      : '<p class="empty">No dishes match your search.</p>';
    list.querySelectorAll('img').forEach(img => img.addEventListener('error', () => img.remove(), { once: true }));
    document.querySelectorAll('[data-category]').forEach(button => {
      const selected = button.dataset.category === category;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    const reco = document.querySelector('#recommendations');
    reco.innerHTML = !data.orderingMessage && data.recommendations.length ? '<h2>AI Recommends For You</h2><p>Based on menu pairings, popularity, and promotions.</p><div class="actions">'
      + data.recommendations.map(item => '<button class="button light" data-item="' + esc(item.id) + '">' + esc(item.name) + '</button>').join('') + '</div>' : '';
  }
  function showMenu() {
    content.innerHTML = '<div class="menu-tools"><label class="search">' + icon('search') + '<span class="sr-only"><span data-copy="Search the menu">Search the menu</span></span><input id="search" type="search" placeholder="Search the menu" data-copy-placeholder="Search the menu" value="' + esc(search) + '"></label>'
      + '<div class="chips">' + [{ id: '', name: 'All dishes' }, ...data.categories].map(row => '<button data-category="' + esc(row.id) + '">' + esc(row.name) + '</button>').join('') + '</div></div>'
      + '<div id="menu-list"></div><section id="recommendations" class="recommendations"></section><div class="cart-bar" hidden></div>';
    document.querySelector('#search').addEventListener('input', event => { search = event.target.value; refreshMenu(); });
    refreshMenu();
    refreshCart();
  }
  function refreshCart() {
    const bar = document.querySelector('.cart-bar');
    if (!bar) return;
    bar.hidden = !cart.length;
    document.querySelector('.table-guest').classList.toggle('has-cart', Boolean(cart.length));
    const quantity = cart.reduce((sum, line) => sum + line.quantity, 0);
    bar.innerHTML = '<button class="button" data-guest="cart"><span data-copy="View cart">View cart</span> <span>' + quantity + (quantity === 1 ? ' item' : ' items') + ' · ' + currency(cartTotal()) + '</span></button>';
  }
  function selectView(view) {
    active = view;
    document.querySelectorAll('[data-view]').forEach(tab => tab.setAttribute('aria-current', tab.dataset.view === view ? 'page' : 'false'));
    setCopy(document.querySelector('#guest-heading'), view === 'menu' ? 'Menu' : 'Your orders');
    if (view === 'menu') showMenu();
    else {
      document.querySelector('.table-guest').classList.remove('has-cart');
      showOrders();
    }
  }
  function modal(title, inner) {
    dialog.innerHTML = '<div class="modal-head"><h2 id="guest-dialog-title" tabindex="-1">' + ui(title) + '</h2><button class="button light close" type="button" data-guest="close" aria-label="Close dialog" data-copy-aria-label="Close dialog">×</button></div>' + inner;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector("h2").focus();
  }
  const assistanceOptions = { waiter: 'Call a waiter', water: 'Drinking water', utensils: 'Extra utensils', napkins: 'Napkins', table: 'Table assistance' };
  function showAssistance() {
    modal('Request assistance', '<div class="setup-list">' + Object.entries(assistanceOptions).map(([kind, label]) => {
      const request = data.assistanceRequests?.find(row => row.kind === kind);
      return '<div class="line-total"><div><strong>' + label + '</strong>'
        + (request ? '<p class="muted">' + (request.resolved ? 'Resolved' : 'Staff notified') + '</p>' : '')
        + '</div><button type="button" class="button light" data-assistance-kind="' + kind + '" aria-label="Request ' + label.toLowerCase() + '"'
        + (request && !request.resolved ? ' disabled' : '') + '>Request</button></div>';
    }).join('') + '</div>');
  }
  function customize(item) {
    if (!item?.available || data.orderingMessage) return;
    modal(item.name, '<p>' + esc(item.description) + '</p>' + (item.allergens ? '<p class="muted">Allergens · ' + esc(item.allergens) + '</p>' : '')
      + '<form id="customize" data-id="' + esc(item.id) + '">' + (item.options.length ? '<fieldset><legend><span data-copy="Add-ons">Add-ons</span></legend>' + item.options.map(option => '<label class="check"><input type="checkbox" name="option" value="' + esc(option.id) + '">' + esc(option.name) + ' · ' + currency(option.price) + '</label>').join('') + '</fieldset>' : '')
      + '<label><span data-copy="Quantity">Quantity</span><input type="number" name="quantity" min="1" max="20" value="1" required></label><label>Kitchen notes<textarea name="notes" maxlength="250" rows="2"></textarea></label><button class="button">Add to cart · ' + currency(item.price) + '</button></form>');
    dialog.querySelector('form').addEventListener('input', event => {
      const current = new FormData(event.currentTarget);
      const price = amount(item, { quantity: Number(current.get('quantity')), options: current.getAll('option') });
      event.currentTarget.querySelector('button').textContent = 'Add to cart · ' + currency(price);
    });
  }
  function addToCart(line) {
    if (cart.length >= 30) return notify('Your cart is full.', true);
    cart.push(line);
    syncCart();
    dialog.close();
    refreshCart();
    notify('Added to cart.');
  }
  function showCart() {
    modal('Your cart', cart.length ? '<div class="cart-lines">' + cart.map((line, index) => {
      const item = itemById(line.id);
      return '<div class="cart-line"><div><strong>' + esc(item?.name || 'Unavailable item') + '</strong><small>' + esc(item?.options.filter(option => line.options.includes(option.id)).map(option => option.name).join(', ')) + (line.notes ? ' · ' + esc(line.notes) : '') + '</small><div class="actions"><button class="text-button" type="button" data-line-note="' + index + '" aria-label="Edit note for ' + esc(item?.name || 'item') + '">' + (line.notes ? ui('Edit note') : ui('Add note')) + '</button><button class="text-button" data-remove="' + index + '"><span data-copy="Remove">Remove</span></button></div></div><label><span data-copy="Qty">Qty</span><input type="number" min="1" max="20" value="' + line.quantity + '" data-qty="' + index + '" aria-label="Quantity for ' + esc(item?.name || 'item') + '"></label><strong>' + currency(item ? amount(item, line) : 0) + '</strong></div>';
    }).join('') + '</div><div class="line-total"><strong><span data-copy="Subtotal">Subtotal</span></strong><strong>' + currency(cartTotal()) + '</strong></div><button class="button" data-guest="checkout"><span data-copy="Review order">Review order</span></button>'
      : '<p class="empty"><span data-copy="Your cart is empty. Add something from the menu.">Your cart is empty. Add something from the menu.</span></p>');
  }
  function editLineNote(index) {
    const line = cart[index];
    if (!line) return;
    modal('Item note', '<p>' + esc(itemById(line.id)?.name || 'Menu item') + '</p><form id="item-note" data-index="' + index
      + '"><label><span data-copy="Kitchen note">Kitchen note</span><textarea name="notes" maxlength="250" rows="3">' + esc(line.notes || '')
      + '</textarea></label><div class="actions"><button class="button"><span data-copy="Save note">Save note</span></button><button type="button" class="button light" data-guest="cart"><span data-copy="Back to cart">Back to cart</span></button></div></form>');
  }
  async function checkout(choice = 'cash') {
    const signature = JSON.stringify(cart);
    const quote = await api('quote', { lines: cart, ...(signature === checkoutSignature ? { key: checkoutKey } : {}) }, 'POST');
    if (quote.existingOrder) {
      finishCheckout(quote.existingOrder);
      dialog.close();
      upsertOrder(quote.existingOrder);
      notify('Order found. View its current status below.');
      return;
    }
    if (signature !== checkoutSignature) {
      checkoutKey = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
      checkoutSignature = signature;
      remember(attemptKey, { signature, key: checkoutKey });
    }
    checkoutTotal = quote.total;
    modal('Review your order', '<p>' + esc(data.name) + ' · Table ' + esc(data.table) + '</p>' + linesHTML(quote) + totals(quote)
      + '<form id="checkout"><label><span data-copy="Whole-order note (optional)">Whole-order note (optional)</span><textarea name="orderNote" maxlength="250" rows="2">' + esc(orderNote) + '</textarea></label>'
      + '<fieldset><legend><span data-copy="Payment option">Payment option</span></legend>'
      + '<label class="check"><input type="radio" name="method" value="cash"' + (choice === 'cash' ? ' checked' : '') + '><span><strong><span data-copy="Cash now">Cash now</span></strong><br><small><span data-copy="Pay Service. Kitchen starts after your full payment is recorded.">Pay Service. Kitchen starts after your full payment is recorded.</span></small></span></label>'
      + (data.payAfterEnabled ? '<label class="check"><input type="radio" name="method" value="after"' + (choice === 'after' ? ' checked' : '') + '><span><strong><span data-copy="Pay after">Pay after</span></strong><br><small><span data-copy="Service reviews the order before Kitchen starts. Pay cash when you’re ready to settle the bill.">Service reviews the order before Kitchen starts. Pay cash when you’re ready to settle the bill.</span></small></span></label>' : '')
      + (data.demo ? '<label class="check"><input type="radio" name="method" value="simulated"' + (choice === 'simulated' ? ' checked' : '') + '><span><strong><span data-copy="QR Ph test payment">QR Ph test payment</span></strong><br><small><span data-copy="For demo use. No money is collected.">For demo use. No money is collected.</span></small></span></label>' : '')
      + '</fieldset>'
      + '<div class="actions"><button class="button"><span data-copy="Place order">Place order</span></button><button type="button" class="button light" data-guest="cart"><span data-copy="Edit cart">Edit cart</span></button></div><p class="feedback" role="status"></p></form>');
  }
  function finishCheckout(order) {
    data.visitOrderIds = [...new Set([...(data.session ? data.visitOrderIds ?? [] : []), order.id])];
    cart = [];
    syncCart();
    orderNote = '';
    remember(orderNoteKey, '');
    checkoutSignature = '';
    remember(attemptKey, null);
  }
  function linesHTML(order) {
    return '<ul class="order-lines">' + order.items.map(item => '<li><div><strong>' + item.quantity + ' × ' + esc(item.name) + '</strong>'
      + (item.options.length || item.notes ? '<small>' + esc([...item.options.map(row => row.name), item.notes].filter(Boolean).join(' · ')) + '</small>' : '') + '</div><span>' + currency(item.amount) + '</span></li>').join('') + '</ul>'
      + (order.orderNote ? '<p class="order-notice"><strong><span data-copy="Whole-order note">Whole-order note</span></strong><span>' + esc(order.orderNote) + '</span></p>' : '');
  }
  function showOrders() {
    const visit = data.orders.filter(order => data.visitOrderIds?.includes(order.id) && !['rejected', 'cancelled'].includes(order.status));
    const sums = visit.reduce((totals, order) => {
      totals.total += order.total;
      totals.tax += order.tax || 0;
      totals.service += order.service || 0;
      if (['paid', 'refunded'].includes(order.payment.status)) totals.received += order.total;
      else totals.received += order.splits.filter(share => share.paid).reduce((sum, share) => sum + share.amount, 0);
      if (order.payment.status === 'refunded') totals.refunded += order.total;
      return totals;
    }, { total: 0, tax: 0, service: 0, received: 0, refunded: 0 });
    const summary = visit.length ? '<section class="order-card visit-summary"><h2><span data-copy="Your dining summary">Your dining summary</span></h2><dl class="totals">'
      + [['Order total', sums.total], ['Tax included', sums.tax], ['Service charge included', sums.service], ['Payments received', sums.received],
        ['Refunded', sums.refunded], ['Balance due', Math.max(0, sums.total - sums.received)]].filter(([label, value]) =>
        value || ['Order total', 'Balance due'].includes(label)).map(([label, value]) =>
        '<div><dt>' + ui(label) + '</dt><dd>' + currency(value) + '</dd></div>').join('') + '</dl></section>' : '';
    content.innerHTML = data.orders.length ? summary + '<div class="tracking">' + data.orders.map(order => {
      const paid = ['paid', 'refunded'].includes(order.payment.status);
      const terminal = ['rejected', 'cancelled', 'completed'].includes(order.status);
      const splitRemaining = order.splits.filter(row => !row.paid);
      const waitingForCash = !terminal && order.payment.method === 'cash' && order.payment.status === 'pending';
      const billRequested = data.billRequests?.includes(order.id);
      const due = order.splits.length ? splitRemaining.reduce((sum, row) => sum + row.amount, 0) : order.total;
      const nextStep = { received: order.payment.status === 'paid' ? 'The kitchen has your paid order and will accept it shortly.'
        : 'Service accepted your order and sent it to the kitchen.',
        confirmed: 'The kitchen accepted your order.', preparing: 'The kitchen is preparing your food.',
        ready: 'Your food is ready. Service staff will bring it to your table.',
        served: 'Service marked your order as served.' }[order.status];
      return '<article class="order-card"><div class="order-head"><div><p class="overline">TABLE ' + esc(order.tableName) + '</p><h2>Order #' + order.number + '</h2></div>'
        + (order.awaitingServiceApproval ? '<span class="status pending"><span data-copy="Waiting for Service">Waiting for Service</span></span>'
          : waitingForCash && !order.payAfter ? '<span class="status pending"><span data-copy="Awaiting payment">Awaiting payment</span></span>' : badge(order.status)) + '</div>'
        + (order.awaitingServiceApproval ? '<p class="order-notice">Service is reviewing your order. Once accepted, it goes to the kitchen.</p>' : '')
        + (waitingForCash && !order.payAfter ? '<div class="order-notice"><strong>Cash balance due: ' + currency(due) + '</strong><span>'
          + (billRequested ? 'Service has your bill request. ' : 'Pay Service at your table. ') + 'Kitchen starts after your full payment is recorded.</span></div>'
          : (order.kitchenReleased && nextStep ? '<p class="order-notice">' + nextStep + '</p>' : '')
            + '<ol class="timeline">' + order.history.map(row => '<li>' + ui(labels[row.status]) + ' <time>' + time(row.at) + '</time>' + (row.reason ? '<small>' + esc(row.reason) + '</small>' : '') + '</li>').join('') + '</ol>')
        + (order.payment.method === 'simulated' && !paid && !terminal ? '<p class="order-notice">Complete the QR Ph test payment to send this order to Kitchen. No money is collected.</p>' : '')
        + linesHTML(order) + totals(order) + '<p class="payment">Payment · ' + (order.payment.method === 'cash' ? 'Cash' : 'QR Ph test') + ' '
        + (order.payment.method === 'simulated' && order.payment.status === 'paid' ? '<span class="status paid">Paid in full · Test</span>' : badge(order.payment.status)) + '</p>'
        + (order.splits.length ? '<ul class="split-list">' + order.splits.map(row => '<li><span>' + esc(row.name) + '</span><strong>' + currency(row.amount) + '</strong>' + badge(row.paid ? 'paid' : 'pending') + '</li>').join('') + '</ul><p>Remaining · ' + currency(splitRemaining.reduce((sum, row) => sum + row.amount, 0)) + '</p>' : '')
        + '<div class="actions"><button class="button light" data-reorder="' + order.id + '"><span data-copy="Reorder">Reorder</span></button>'
        + (waitingForCash && !order.awaitingServiceApproval ? '<button class="button light" data-bill-details="' + order.id + '"><span data-copy="View bill">View bill</span></button>' + (billRequested ? '<span class="bill-requested"><span data-copy="Bill requested">Bill requested</span></span>' : '<button class="button" data-bill="' + order.id + '"><span data-copy="Request bill out">Request bill out</span></button>') : '')
        + (order.payment.status === 'paid' ? '<button class="button light" data-payment-details="' + order.id + '"><span data-copy="View payment">View payment</span></button>' : '')
        + (['served', 'completed'].includes(order.status) ? (order.feedbackSubmitted ? '<span class="muted"><span data-copy="Feedback submitted">Feedback submitted</span></span>'
          : '<button class="button light" data-order-feedback="' + order.id + '"><span data-copy="Leave feedback">Leave feedback</span></button>') : '')
        + (!terminal && !paid && order.payment.status === 'pending' && !order.splits.some(row => row.paid) ? '<button class="button light" data-split="' + order.id + '"><span data-copy="Split bill">Split bill</span></button>' : '')
        + (!terminal && !paid && order.payment.method === 'simulated' ? (!order.splits.length ? '<button class="button" data-pay="' + order.id + '">Open QR Ph test payment</button>'
          : splitRemaining.map(row => '<button class="button light" data-pay="' + order.id + '" data-share="' + row.id + '">Simulate for ' + esc(row.name) + '</button>').join('')) : '') + '</div></article>';
    }).join('') + '</div>' : '<p class="empty">No orders yet. Browse the menu to start an order.</p>';
  }
  function billDetails(order, paid) {
    const balance = order.splits.length ? order.splits.filter(share => !share.paid).reduce((sum, share) => sum + share.amount, 0) : order.total;
    if (paid && order.payment.method === 'simulated') {
      modal('QR Ph test payment', '<p class="order-notice"><strong>' + currency(order.total) + ' paid in full · Test</strong>'
        + '<span>This was a simulated payment. No money was transferred.</span></p><p>Order #' + order.number + ' · Table ' + esc(data.table) + '</p>'
        + linesHTML(order) + totals(order));
      return;
    }
    modal(paid ? 'Payment successful' : 'Pay bill', (paid ? '<section class="payment-acknowledgment"><h3>Payment acknowledgement</h3><div class="payment-confirmation"><span class="entry-icon">' + icon('check') + '</span><strong>' + currency(order.total) + ' paid</strong></div>' : '')
      + '<p class="muted">' + esc(data.name) + ' · Table ' + esc(data.table) + ' · Order #' + order.number + '</p>' + linesHTML(order) + totals(order)
      + (paid ? '<p>Paid ' + esc(manilaClock.format(new Date(order.payment.paidAt))) + ' (Philippine time). Ask staff for an official receipt.</p></section>'
          + '<div class="actions"><button class="button light" data-guest="print-payment">Print payment acknowledgement</button></div>'
        : '<div class="order-notice"><strong>' + currency(balance) + ' due</strong><span>Pay a staff member at your table.</span></div>'
          + (data.billRequests?.includes(order.id) ? '<p class="bill-requested"><span data-copy="Bill requested">Bill requested</span></p>' : '<button class="button" data-bill="' + order.id + '"><span data-copy="Request bill out">Request bill out</span></button>')));
  }
  const feedbackCategories = { food: 'Food quality', service: 'Service', wait: 'Waiting time', cleanliness: 'Cleanliness', value: 'Value for money' };
  function feedbackDialog(order) {
    const scores = [1, 2, 3, 4, 5];
    modal('Rate your visit', '<form id="order-feedback" data-id="' + esc(order.id) + '"><fieldset><legend>Overall rating</legend><div class="actions">'
      + scores.map(score => '<label class="check"><input type="radio" name="rating" value="' + score + '" required>' + score + '</label>').join('')
      + '</div></fieldset><details><summary>Rate specific areas (optional)</summary>'
      + Object.entries(feedbackCategories).map(([key, label]) => '<label>' + label + '<select name="' + key + '"><option value="">Skip</option>'
        + scores.map(score => '<option>' + score + '</option>').join('') + '</select></label>').join('')
      + '</details><label>Comment (optional)<textarea name="comment" rows="3" maxlength="500"></textarea></label>'
      + '<button class="button">Send feedback</button><p class="feedback" role="status"></p></form>');
  }
  function splitDialog(order) {
    modal('Split order #' + order.number, '<form id="split" data-id="' + order.id + '"><label>Diner names (one per line)<textarea name="diners" required rows="3">Diner 1\nDiner 2</textarea></label><label>Split method<select name="mode"><option value="equal">Equal amounts</option><option value="items">Assign items</option></select></label><section id="assignments"></section><button class="button">Save bill split</button><p class="feedback" role="status"></p></form>');
    const form = dialog.querySelector('#split');
    const names = () => form.elements.diners.value.split('\n').map(name => name.trim()).filter(Boolean);
    function assignments() {
      const section = form.querySelector('#assignments');
      section.innerHTML = form.elements.mode.value === 'items' ? order.items.map(item => '<label>' + item.quantity + ' × ' + esc(item.name)
        + '<select name="assignment" required><option value="">Choose a diner</option>' + names().map((name, index) => '<option value="' + index + '">' + esc(name) + '</option>').join('') + '</select></label>').join('') : '';
    }
    form.elements.mode.addEventListener('change', assignments);
    form.elements.diners.addEventListener('input', assignments);
  }
  let refreshing = false;
  let orderRevision = 0;
  async function refresh() {
    if (refreshing) return;
    refreshing = true;
    try {
      const revision = orderRevision;
      const next = await api('menu', { cart: cart.map(row => row.id).join(',') });
      if (revision !== orderRevision || navigator.onLine === false) return;
      if ((next.visit ?? 0) !== visit) next.orderingMessage = visitEnded;
      connection.hidden = true;
      connection.textContent = '';
      const changed = active === 'orders' && (JSON.stringify(next.orders) !== JSON.stringify(data.orders)
        || JSON.stringify(next.billRequests) !== JSON.stringify(data.billRequests)
        || JSON.stringify(next.visitOrderIds) !== JSON.stringify(data.visitOrderIds));
      const latestChanged = changed && next.orders[0] && next.orders[0].id === data.orders[0]?.id
        && (next.orders[0].status !== data.orders[0].status || next.orders[0].payment.status !== data.orders[0].payment.status
          || next.orders[0].kitchenReleased !== data.orders[0].kitchenReleased);
      const orderingChanged = next.orderingMessage !== data.orderingMessage || next.assistanceEnabled !== data.assistanceEnabled;
      const categoriesChanged = JSON.stringify(next.categories) !== JSON.stringify(data.categories);
      const menuChanged = categoriesChanged || JSON.stringify(next.menu) !== JSON.stringify(data.menu) || JSON.stringify(next.recommendations) !== JSON.stringify(data.recommendations);
      const previousAssistance = data.assistanceRequests;
      data = next;
      if (orderingChanged) updateOrdering();
      if (changed) showOrders();
      if (latestChanged) notify('Order #' + next.orders[0].number + ': '
        + (next.orders[0].payAfter && next.orders[0].kitchenReleased && next.orders[0].status === 'received'
          ? 'Service sent your order to the kitchen.' : labels[next.orders[0].status] + ', payment ' + labels[next.orders[0].payment.status] + '.'));
      if (active === 'menu' && categoriesChanged) {
        if (!data.categories.some(row => row.id === category)) category = '';
        const searchHadFocus = document.activeElement?.id === 'search';
        showMenu();
        if (searchHadFocus) content.querySelector('#search').focus();
      } else if (orderingChanged || menuChanged && document.activeElement?.id !== 'search') refreshMenu();
      if (menuChanged) refreshCart();
      if (dialog.open && dialog.querySelector('[data-assistance-kind]') &&
        JSON.stringify(previousAssistance) !== JSON.stringify(next.assistanceRequests)) showAssistance();
    } finally { refreshing = false; }
  }
  function upsertOrder(order) {
    orderRevision++;
    data.orders = [order, ...data.orders.filter(row => row.id !== order.id)].sort((a, b) => b.number - a.number);
    selectView('orders');
    document.querySelector('#guest-heading').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  root.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const d = button.dataset;
    try {
      if (d.view) {
        selectView(d.view);
        document.querySelector('#guest-heading').focus({ preventScroll: true });
        window.scrollTo(0, 0);
      }
      if (d.category !== undefined) { category = d.category; refreshMenu(); }
      if (d.item) customize(itemById(d.item));
      if (d.quickAdd) {
        const item = itemById(d.quickAdd);
        if (item?.available && !data.orderingMessage) addToCart({ id: item.id, quantity: 1, options: [], notes: '' });
      }
      if (d.lineNote !== undefined) editLineNote(Number(d.lineNote));
      if (d.remove !== undefined) { cart.splice(Number(d.remove), 1); syncCart(); showCart(); refreshCart(); }
      if (d.guest === 'close') dialog.close();
      if (d.guest === 'print-payment') window.print();
      if (d.guest === 'cart') showCart();
      if (d.guest === 'checkout') {
        button.disabled = true;
        try { await checkout(); } finally { button.disabled = false; }
      }
      if (d.guest === 'assistance') showAssistance();
      if (d.assistanceKind) {
        if (data.orderingMessage === visitEnded) return notify(visitEnded, true);
        button.disabled = true;
        try {
          await api('assistance', { kind: d.assistanceKind }, 'POST');
          orderRevision++;
          data.assistanceRequests = [...(data.assistanceRequests || []).filter(row => row.kind !== d.assistanceKind),
            { kind: d.assistanceKind, resolved: false }];
          if (dialog.open) showAssistance();
          notify('Staff have been notified.');
        }
        finally { button.disabled = false; }
      }
      if (d.orderFeedback) {
        const order = data.orders.find(row => row.id === d.orderFeedback);
        if (order) feedbackDialog(order);
      }
      if (d.billDetails || d.paymentDetails) {
        const order = data.orders.find(row => row.id === (d.billDetails || d.paymentDetails));
        if (order) billDetails(order, order.payment.status === 'paid');
      }
      if (d.bill) {
        button.disabled = true;
        try {
          await api('bill-out', { id: d.bill }, 'POST');
          orderRevision++;
          data.billRequests = [...new Set([...(data.billRequests || []), d.bill])];
          showOrders();
          if (dialog.open) billDetails(data.orders.find(row => row.id === d.bill), false);
          notify('Bill requested. Staff have been notified.');
        } finally { button.disabled = false; }
      }
      if (d.reorder) {
        const order = data.orders.find(row => row.id === d.reorder);
        const available = order.items.filter(row => itemById(row.id)?.available);
        if (!available.length) return notify('The dishes from this order are unavailable.', true);
        const newLines = available.slice(0, 30 - cart.length).map(row => ({ id: row.id, quantity: row.quantity,
          options: row.options.filter(o => itemById(row.id).options.some(current => current.id === o.id)).map(o => o.id), notes: row.notes }));
        if (!newLines.length) return notify('Your cart is full.', true);
        cart.push(...newLines);
        syncCart(); selectView('menu'); showCart();
        if (newLines.length !== order.items.length) notify('Only available items that fit in the cart were added.');
      }
      if (d.split) splitDialog(data.orders.find(row => row.id === d.split));
      if (d.pay) {
        const order = data.orders.find(row => row.id === d.pay);
        const share = order?.splits.find(row => row.id === d.share);
        if (!order || (d.share && !share)) return;
        modal('QR Ph test payment', '<div class="qr-print"><img width="128" height="128" alt="Sample QR for display only" src="'
          + qrURL('https://example.invalid/kusinaflow-qr-test') + '"><p><strong>Test QR · Display only</strong></p>'
          + '<p>Order #' + order.number + ' · ' + currency(share?.amount ?? order.total) + '</p><p>No money will be transferred.</p></div>'
          + '<form id="pay" data-id="' + esc(d.pay) + '" data-share="' + esc(d.share) + '"><div class="actions"><button class="button" name="outcome" value="approve">'
          + (share ? 'Simulate share payment' : 'Simulate full payment') + '</button>'
          + (d.share ? '' : '<button class="button light" name="outcome" value="fail">Simulate failure</button>') + '</div><p class="feedback" role="status"></p></form>');
      }
    } catch (error) { notify(error.message, true); }
  });
  dialog.addEventListener('input', event => {
    if (event.target.name !== 'orderNote') return;
    orderNote = event.target.value;
    remember(orderNoteKey, orderNote);
  });
  dialog.addEventListener('change', event => {
    if (event.target.dataset.qty === undefined) return;
    if (!event.target.checkValidity()) return event.target.reportValidity();
    cart[Number(event.target.dataset.qty)].quantity = Number(event.target.value);
    syncCart(); showCart(); refreshCart();
  });
  dialog.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.target;
    const values = new FormData(form, event.submitter);
    if (form.id === 'item-note') {
      const line = cart[Number(form.dataset.index)];
      if (line) {
        line.notes = String(values.get('notes') || '').trim();
        syncCart();
      }
      showCart();
      dialog.querySelector('[data-line-note="' + Number(form.dataset.index) + '"]')?.focus();
      return;
    }
    if (form.id === 'customize') {
      addToCart({ id: form.dataset.id, quantity: Number(values.get('quantity')), options: values.getAll('option'), notes: values.get('notes') });
      return;
    }
    if (checkoutBusy) return;
    checkoutBusy = true;
    const buttons = form.querySelectorAll('button');
    buttons.forEach(button => { button.disabled = true; });
    const feedback = form.querySelector('.feedback');
    feedback.textContent = 'Saving…';
    try {
      let order;
      if (form.id === 'checkout') {
        const choice = values.get('method');
        order = await api('order', { method: choice === 'after' ? 'cash' : choice, timing: choice === 'after' ? 'after' : 'now',
          key: checkoutKey, lines: cart, expectedTotal: checkoutTotal, orderNote }, 'POST');
        finishCheckout(order);
      } else if (form.id === 'split') {
        order = await api('split', { id: form.dataset.id, mode: values.get('mode'), diners: values.get('diners').split('\n').map(s => s.trim()).filter(Boolean),
          assignments: values.getAll('assignment').map(value => value === '' ? -1 : Number(value)) }, 'POST');
      } else if (form.id === 'order-feedback') {
        const categories = Object.fromEntries(Object.keys(feedbackCategories).map(key => [key, Number(values.get(key))]));
        order = await api('feedback', { id: form.dataset.id, rating: Number(values.get('rating')), categories, comment: values.get('comment') }, 'POST');
      } else {
        order = await api('pay', { id: form.dataset.id, split: form.dataset.share, outcome: values.get('outcome') }, 'POST');
      }
      dialog.close(); upsertOrder(order);
      notify(form.id === 'checkout' ? (order.payAfter ? 'Order sent to Service for review.'
        : order.payment.method === 'cash' ? 'Order sent to Service for cash collection.'
          : 'Order placed. Open QR Ph test payment to send it to the kitchen.') : form.id === 'order-feedback' ? 'Thanks for your feedback.'
          : form.id === 'pay' && order.payment.status === 'paid' ? 'Test payment complete. Order sent to Kitchen.' : 'Order updated.');
    } catch (error) {
      if (form.id === 'checkout' && error.status === 409) {
        try {
          await checkout(values.get('method'));
          if (dialog.open) dialog.querySelector('.feedback').textContent = 'Your total changed. Review the new amount before placing your order.';
        } catch (quoteError) {
          feedback.textContent = quoteError.message;
        }
      } else feedback.textContent = error.message;
    }
    finally { checkoutBusy = false; buttons.forEach(button => { button.disabled = false; }); }
  });
  document.addEventListener('cancel', event => { if (checkoutBusy) event.preventDefault(); }, true);
  selectView('menu');
  keepViewSynced(refresh, message => {
    if (!connection.hidden && connection.textContent === message) return;
    connection.hidden = false;
    setCopy(connection, message);
  });
}

async function start() {
  const path = location.pathname.replace(/\/$/, '') || '/';
  const table = path.match(/^\/restaurant\/([a-z0-9-]+)\/table\/([a-zA-Z0-9_-]+)$/) || path.match(/^\/r\/([a-z0-9-]+)\/([a-zA-Z0-9_-]+)$/);
  const requestedStaff = path === '/kitchen' && restaurant ? '/staff/' + restaurant + '/kitchen'
    : path === '/admin/sales' && restaurant ? '/staff/' + restaurant + '/analytics' : path;
  const staff = requestedStaff.match(/^\/staff\/([a-z0-9-]+)(?:\/([a-z-]+))?$/);
  try {
    const params = new URLSearchParams(location.search);
    const code = params.get('code');
    const callbackPath = path === '/' || path === '/login' || path === '/reset-password' || path === '/forgot-password';
    const linkError = params.has('error_code') || params.has('error');
    if (!localDemo && callbackPath && (code || linkError)) {
      const destination = code && !linkError ? '/reset-password' : '/forgot-password';
      const slug = params.get('restaurant');
      history.replaceState(null, '', destination + (slug ? '?restaurant=' + encodeURIComponent(slug) : ''));
      recoveryPage(linkError ? '' : code, linkError);
    } else if (!localDemo && (path === '/forgot-password' || path === '/reset-password')) recoveryPage();
    else if (table) await guestPage(table[1], table[2]);
    else if (path === '/table') tableEntry();
    else if (staff) {
      context = { slug: staff[1] };
      const { staffPage } = await import('./staff.js');
      await staffPage(staff[1], staff[2]);
    } else if (path === '/register') location.replace(legacyGuestDestination(params.get('next')) || '/');
    else if (path === '/login') authPage();
    else if (path === '/' || path === '/about' || path === '/features') {
      if (localDemo) landing(); else await restaurantHome();
    }
    else shell('<main class="wrap empty"><h1>Page unavailable</h1><a href="/">Return home</a></main>');
  } catch (error) {
    if (staff && error.status === 401) {
      history.replaceState(null, '', '/login?restaurant=' + encodeURIComponent(staff[1]) + '&next=' + encodeURIComponent(requestedStaff));
      authPage(true);
    } else if (table && error.status === 404) {
      shell('<main class="wrap entry-page"><section class="entry-card"><span class="entry-icon">' + icon('table') + '</span><h1><span data-copy="Table unavailable">Table unavailable</span></h1><p>' + esc(error.message)
        + '</p><a class="button light" href="/">Browse the menu</a></section></main>');
    } else {
      shell('<main class="wrap entry-page"><section class="entry-card"><h1>KusinaFlow is unavailable</h1><p id="load-feedback" role="status">'
        + esc(error.message) + '</p><div class="actions"><button type="button" class="button" id="retry-load"><span data-copy="Try again">Try again</span></button>'
        + '<a class="button light" href="/">Return home</a></div></section></main>');
      document.querySelector('#retry-load').addEventListener('click', event => {
        event.currentTarget.disabled = true;
        document.querySelector('#load-feedback').textContent = 'Trying again…';
        void start();
      });
    }
  }
}
queueMicrotask(start);
if (!localDemo && location.protocol === 'https:' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
