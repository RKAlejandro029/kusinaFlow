// Isolated visual review: seeded SQLite only; never writes hosted restaurant data.
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { createDemo } from '../server/demo.mjs';
import { demoPassword } from '../server/auth.mjs';
import { randomUUID } from 'node:crypto';

const output = new URL('../.impeccable/review/all-pages/', import.meta.url);
await mkdir(output, { recursive: true });
const server = await createDemo({ path: ':memory:' });
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const results = [];
const browserErrors = [];
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on('pageerror', error => browserErrors.push(error.message));
  const capture = async (name, width, theme = 'light') => {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
    await page.evaluate(() => document.fonts.ready);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    const unlabeled = await page.locator('button:visible').evaluateAll(buttons => buttons.filter(b => !b.textContent.trim() && !b.getAttribute('aria-label') && !b.getAttribute('title')).length);
    await page.screenshot({ path: new URL(name + '-' + width + '-' + theme + '.png', output).pathname.replace(/^\/(?:([A-Z]:))/, '$1'), animations: 'disabled' });
    results.push({ name, width, theme, overflow, unlabeled });
  };
  for (const path of ['/', '/login', '/table', '/unavailable', '/r/mesa-demo/invalid-table']) {
    await page.goto(base + path);
    await page.locator('main').waitFor();
    for (const width of [390, 1440]) await capture(path === '/' ? 'home' : path.slice(1).replaceAll('/', '-'), width);
  }
  const login = await context.request.post(base + '/api/login', { data: { slug: 'mesa-demo', email: 'admin@scanserve.demo', password: demoPassword } });
  if (!login.ok()) throw new Error('Demo sign-in failed');
  const snapshot = await (await context.request.get(base + '/api/staff?slug=mesa-demo')).json();
  await context.request.post(base + '/api/staff/settings', { data: { slug: 'mesa-demo', ...snapshot.settings, orderEditGraceSeconds: 120 } });
  for (const view of ['overview', 'kitchen', 'service', 'orders', 'menu', 'tables', 'people', 'promotions', 'analytics', 'payments', 'settings']) {
    await page.goto(base + '/staff/mesa-demo/' + view);
    await page.locator('#staff-heading').waitFor();
    for (const width of [320, 390, 768, 1440]) {
      await capture(view, width);
      if (width === 390 || width === 1440) await capture(view, width, 'dark');
    }
    await page.setViewportSize({ width: 390, height: 900 });
    await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
    const editors = await page.locator('#staff-content [data-edit]').evaluateAll(buttons => [...new Set(buttons.map(b => b.dataset.edit))]);
    for (const type of editors) {
      const button = page.locator('#staff-content [data-edit="' + type + '"]').first();
      if (!await button.isVisible()) continue;
      await button.click();
      if (await page.locator('#staff-dialog').isVisible()) {
        await capture(view + '-dialog-' + type, 390);
        await capture(view + '-dialog-' + type, 1440, 'dark');
        await page.locator('#staff-dialog [data-close]').click();
      }
    }
    await page.setViewportSize({ width: 390, height: 900 });
    if (view === 'tables') {
      await page.locator('[data-qr]').first().click();
      await capture('table-qr', 390);
      await page.locator('#staff-dialog [data-close]').click();
      await page.locator('[data-staff-more]').click();
      await capture('admin-more', 390);
      await page.keyboard.press('Escape');
      // A slow failed save must keep the editor open, preserve input and allow retry.
      await page.locator('[data-edit="branch"]').first().click();
      await page.locator('#staff-dialog [name="name"]').fill('Review branch');
      let release;
      const delayed = new Promise(resolve => { release = resolve; });
      await page.route('**/api/staff/branch', async route => { await delayed; await route.fulfill({ status: 503, json: { error: 'Review: temporary connection failure.' } }); });
      await page.locator('#staff-dialog form>.button').click();
      if (await page.locator('#staff-dialog').getAttribute('data-saving') !== 'true') throw new Error('Missing save guard');
      await page.keyboard.press('Escape');
      await page.locator('#staff-dialog [data-close]').click({ force: true });
      if (!await page.locator('#staff-dialog').isVisible()) throw new Error('Editor dismissed during save');
      release();
      await page.locator('#staff-dialog .feedback').filter({ hasText: 'temporary connection failure' }).waitFor();
      if (await page.locator('#staff-dialog [name="name"]').inputValue() !== 'Review branch') throw new Error('Failed save lost input');
      if (!await page.locator('#staff-dialog form>.button').isEnabled()) throw new Error('Retry disabled');
      await capture('staff-save-error', 390);
      await page.unroute('**/api/staff/branch');
      await page.locator('#staff-dialog [data-close]').click();
    }
    if (view === 'service') {
      await page.locator('[data-service-table]').first().click();
      await capture('service-table-details', 390);
      const orderButton = page.locator('#staff-dialog [data-edit="table-order"]');
      if (await orderButton.isVisible()) { await orderButton.click(); await capture('admin-table-order', 390); }
      await page.locator('#staff-dialog [data-close]').click();
    }
  }
  await page.goto(base + '/restaurant/mesa-demo/table/demo-table-12');
  await page.locator('#guest-name').waitFor();
  await capture('guest-name', 390);
  await page.locator('#guest-name input').fill('Alex');
  await page.locator('#guest-name button').click();
  for (const width of [320, 390, 768, 1440]) await capture('guest-menu', width);
  await page.locator('[data-guest="assistance"]').click();
  await capture('guest-assistance', 390);
  await page.locator('[data-guest="close"]').click();
  await page.locator('[data-view="orders"]').click();
  await capture('guest-orders', 390);
  await page.locator('[data-view="menu"]').click();
  await page.locator('[data-item]').first().click();
  if (await page.locator('#customize').isVisible()) await page.locator('#customize button').last().click();
  await page.locator('[data-guest="cart"]').click();
  await capture('guest-cart', 390);
  await page.locator('[data-line-note]').first().click();
  await capture('guest-item-note', 390);
  await page.locator('#guest-dialog [data-guest="cart"]').click();
  await page.locator('[data-guest="checkout"]').click();
  await page.locator('#checkout').waitFor();
  await capture('guest-checkout', 390);
  await page.locator('#checkout [value="after"]').check();
  await page.locator('#checkout button').first().click();
  await page.locator('[data-edit-order]').first().waitFor();
  await capture('guest-edit-window', 390);
  await page.locator('[data-edit-order]').first().click();
  await capture('guest-edit-order', 390);
  await page.locator('[data-guest="close"]').click();
  await page.locator('[data-split]').first().click();
  await capture('guest-split-bill', 390);
  await page.locator('[data-guest="close"]').click();
  const guestInput = { slug: 'mesa-demo', table: 'demo-table-12' };
  const menu = await (await context.request.get(base + '/api/menu?' + new URLSearchParams(guestInput))).json();
  guestInput.visit = menu.visit || 0;
  const lines = [{ id: 'sisig', quantity: 1, options: [], notes: '' }];
  const quote = await (await context.request.post(base + '/api/quote', { data: { ...guestInput, lines } })).json();
  const paymentOrder = await (await context.request.post(base + '/api/order', { data: { ...guestInput, lines, customerName: 'Alex', key: randomUUID(), method: 'simulated', timing: 'now', expectedTotal: quote.total } })).json();
  if (!paymentOrder.id) throw new Error('Could not seed simulated payment order: ' + JSON.stringify(paymentOrder));
  await page.reload();
  await page.locator('[data-view="orders"]').waitFor();
  await page.locator('[data-view="orders"]').click();
  await page.locator('[data-pay="' + paymentOrder.id + '"]').click();
  await capture('guest-simulated-payment', 390);
  await page.locator('#pay [value="approve"]').click();
  await page.locator('[data-payment-details="' + paymentOrder.id + '"]').waitFor();
  await page.locator('[data-payment-details="' + paymentOrder.id + '"]').click();
  await capture('guest-payment-receipt', 390);
  await page.locator('[data-guest="close"]').click();
  for (const role of ['kitchen', 'service']) {
    const actor = await browser.newContext();
    await actor.request.post(base + '/api/login', { data: { slug: 'mesa-demo', email: role + '@scanserve.demo', password: demoPassword } });
    if (role === 'kitchen') {
      for (const status of ['confirmed', 'preparing', 'ready']) {
        const response = await actor.request.post(base + '/api/staff/status', { data: { slug: 'mesa-demo', id: paymentOrder.id, status } });
        if (!response.ok()) throw new Error('Demo kitchen handoff failed: ' + await response.text());
      }
    } else {
      const claim = await actor.request.post(base + '/api/staff/claim-serving', { data: { slug: 'mesa-demo', id: paymentOrder.id } });
      if (!claim.ok()) throw new Error('Demo serving claim failed: ' + await claim.text());
      const current = await (await actor.request.get(base + '/api/staff?slug=mesa-demo')).json();
      const order = current.orders.find(row => row.id === paymentOrder.id);
      const served = await actor.request.post(base + '/api/staff/status', { data: { slug: 'mesa-demo', id: paymentOrder.id, status: 'served', servingVersion: order.servingVersion } });
      if (!served.ok()) throw new Error('Demo serving handoff failed: ' + await served.text());
    }
    const screen = await actor.newPage();
    screen.on('pageerror', error => browserErrors.push(error.message));
    for (const view of [role, 'orders', 'settings']) {
      await screen.setViewportSize({ width: 390, height: 900 });
      await screen.goto(base + '/staff/mesa-demo/' + view);
      await screen.locator('#staff-heading').waitFor();
      await screen.screenshot({ path: new URL(role + '-role-' + view + '.png', output).pathname.replace(/^\/(?:([A-Z]:))/, '$1'), animations: 'disabled' });
      results.push({ name: role + '-role-' + view, width: 390, theme: 'light', overflow: await screen.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), unlabeled: 0 });
    }
    await actor.close();
  }
  await page.reload();
  await page.locator('[data-view="orders"]').waitFor();
  await page.locator('[data-view="orders"]').click();
  await page.locator('[data-order-feedback="' + paymentOrder.id + '"]').click();
  await capture('guest-feedback', 390);
  await page.locator('[data-guest="close"]').click();
  if (process.env.UI_REVIEW_LIVE_ORIGIN) {
    for (const path of ['/', '/login', '/forgot-password', '/reset-password', '/menu-photo-credits.html']) {
      await page.goto(process.env.UI_REVIEW_LIVE_ORIGIN + path);
      await page.locator('main').waitFor();
      for (const width of [390, 1440]) await capture('live-' + (path === '/' ? 'home' : path.slice(1)), width);
    }
  }
} finally {
  await writeFile(new URL('coverage.json', output), JSON.stringify(results, null, 2));
  await writeFile(new URL('gallery.html', output), '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KusinaFlow interface review</title><style>body{margin:24px;background:#fffaf4;color:#441501;font:16px system-ui}h1{font-size:28px}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:24px}figure{margin:0;padding:12px;border:1px solid #ead8cd;border-radius:12px;background:white}img{width:100%;height:420px;object-fit:contain;object-position:top}figcaption{margin-top:12px;overflow-wrap:anywhere}a{color:inherit}</style><h1>KusinaFlow interface review</h1><p>Isolated demo screens and read-only local public pages. Open a capture to see it at full size.</p><main>'
    + results.map(row => { const filename = row.name + '-' + row.width + '-' + row.theme + '.png'; const image = row.name.includes('-role-') ? row.name + '.png' : filename; return '<figure><a href="' + image + '"><img loading="lazy" src="' + image + '" alt="' + row.name + '"></a><figcaption>' + row.name + ' · ' + row.width + 'px · ' + row.theme + '</figcaption></figure>'; }).join('') + '</main></html>');
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
console.log(JSON.stringify({ captures: results.length, issues: results.filter(r => r.overflow || r.unlabeled), browserErrors }, null, 2));
if (results.some(r => r.overflow || r.unlabeled) || browserErrors.length) process.exitCode = 1;
