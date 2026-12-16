import { api, setApiContext } from './shared/api.js';
import { playFeedback } from './shared/motion.js';
export { api } from './shared/api.js';
import { initializeLanguage, languageControl, setCopy, ui } from './i18n.js';
export { keepViewSynced } from './sync.js';
export const root = document.querySelector('#kusinaflow') || document.querySelector('#scanserve');
initializeLanguage(root);
import { currency, esc, badge } from './shared/formatting.js';
export { currency, esc, labels, badge, time } from './shared/formatting.js';
const demoPath = '/restaurant/mesa-demo/table/demo-table-12';
export const photos = {
  adobo: 'https://commons.wikimedia.org/wiki/Special:FilePath/Filipino%20Chicken%20Adobo.JPG?width=640',
  sisig: 'https://commons.wikimedia.org/wiki/Special:FilePath/Pork%20sisig%20and%20halo-halo.jpg?width=640'
};
const localDemo = root.dataset.localDemo === 'true';
export const restaurant = root.dataset.restaurant || (localDemo ? 'mesa-demo' : '');
setApiContext({ slug: restaurant });

export const brand = '<a class="brand" href="/"><img src="/logo.svg" width="34" height="34" alt=""><span>Kusina<b>Flow</b></span></a>';
// Mount the shared page frame: brand, language/theme controls, feature body,
// footer and live toast. Controllers fill their feature containers inside it;
// this helper renders markup without fetching or writing restaurant data.
export function shell(body, right = '') {
  const theme = '<button type="button" class="button light theme-toggle" data-theme-toggle aria-label="Dark mode" data-copy-aria-label="Dark mode" title="Dark mode" data-copy-title="Dark mode" aria-pressed="'
    + (document.documentElement.dataset.theme === 'dark') + '">' + '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.7 14.4A8.8 8.8 0 0 1 9.6 3.3a9 9 0 1 0 11.1 11.1Z"/></svg>' + '</button>';
  root.innerHTML = '<header class="top"><div class="top-inner">' + brand + '<nav aria-label="Main navigation" data-copy-aria-label="Main navigation">' + right + languageControl() + theme + '</nav></div></header>' + body
    + '<footer><span>KusinaFlow</span><span>' + (localDemo ? 'Built for Filipino restaurants.' : '<a href="/menu-photo-credits.html"><span data-copy="Menu photo credits">Menu photo credits</span></a>') + '</span></footer><div class="toast" role="status" aria-live="polite"></div>';
}
let toastTimer;
// Show transient status/error feedback. API helpers reject; interactive handlers
// call this to make a rejected action visible instead of reporting success.
export function notify(message, error = false) {
  const toast = document.querySelector('.toast');
  setCopy(toast, message);
  toast.className = 'toast shown' + (error ? ' error' : '');
  playFeedback(toast, 'notice');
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

// Submit staff credentials through /api/login and display failures beside the
// form. Successful login chooses a return path; only the server assigns roles.
function authPage(staffAccess = false) {
  const slug = new URLSearchParams(location.search).get('restaurant') || restaurant;
  setApiContext({ slug });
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
  setApiContext({ slug });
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

// Application router: inspect URL, set API context and import the customer or
// staff controller for that route. Initialization errors reach this function's
// catch, which renders login, table-unavailable or retry UI rather than leaving
// the page stuck on Opening KusinaFlow. Try again invokes this same entry point.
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
    else if (table) {
      const { guestPage } = await import('./customer/index.js');
      await guestPage(table[1], table[2]);
    }
    else if (path === '/table') tableEntry();
    else if (staff) {
      setApiContext({ slug: staff[1] });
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
// Defer startup until shared exports initialize. Hosted HTTPS pages may register
// a service worker; local demo mode skips that registration.
queueMicrotask(start);
if (!localDemo && location.protocol === 'https:' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
