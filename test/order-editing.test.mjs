import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApi } from '../server/api.mjs';
import { sqliteStore } from '../server/sqlite.mjs';
import { demoRestaurant } from '../server/seed.mjs';
import { orderEditorHTML, tableOrderMenu } from '../public/shared/order-editor.js';
import { createForms } from '../public/staff/forms.js';
import { branchCatalog } from '../server/catalog.mjs';

test('admin table order forms offer only dishes from the selected table branch menu', () => {
  const data = { ...demoRestaurant(), role: 'admin' };
  data.branches.find(row => row.id === 'makati').menuId = 'makati-only';
  data.categories.push({ id: 'makati-drinks', menuId: 'makati-only', name: 'Makati drinks' });
  data.menu.push({ id: 'makati-drink', name: 'Makati-only drink', category: 'makati-drinks', price: 1000, available: true, options: [] });
  let markup;
  const { editForm } = createForms(() => ({ data, form: (_type, _title, html) => { markup = html; } }));
  for (const table of data.tables) {
    const menu = tableOrderMenu(data, table.code);
    const branch = data.branches.find(row => row.id === table.branch);
    assert.deepEqual(menu, branchCatalog(data, branch).menu);
    editForm('table-order', table.code);
    assert.equal(markup.includes('value="makati-drink"'), table.branch === 'makati');
    assert.equal(markup.includes('value="rice"'), table.branch !== 'makati');
  }
  assert.deepEqual(tableOrderMenu(data, 'missing-table'), []);
});

test('Pay later edits preserve a fixed deadline, isolate phones, and block early handoff/payment', async t => {
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const store = sqliteStore(':memory:');
  t.after(() => store.close());
  const state = { ...demoRestaurant(), slug: 'restaurant', demo: false, orders: [], payAfterEnabled: true, orderEditGraceSeconds: 120,
    employees: [{ id: 'admin', role: 'admin' }, { id: 'service', role: 'service' }, { id: 'kitchen', role: 'kitchen' }] };
  store.save(state.slug, -1, state);
  const origin = 'https://restaurant.example';
  const api = createApi({ store, origin, defaultSlug: state.slug, supabaseUrl: 'https://db.example', anonKey: 'test',
    fetcher: async (url, options) => Response.json({ id: options.headers.Authorization.slice(7) }) });
  const actor = user => {
    let cookie = user ? 'scanserve_auth=' + user : '';
    return async (action, input = {}, post = false, expected = 200) => {
      const body = { table: 'demo-table-12', ...input };
      const response = await api(new Request(origin + '/api/' + action + (post ? '' : '?' + new URLSearchParams(body)), {
        method: post ? 'POST' : 'GET', headers: { Cookie: cookie, ...(post ? { Origin: origin, 'Content-Type': 'application/json' } : {}) },
        ...(post ? { body: JSON.stringify(body) } : {})
      }));
      const data = await response.json();
      assert.equal(response.status, expected, JSON.stringify(data));
      if (response.headers.get('Set-Cookie')) cookie = response.headers.get('Set-Cookie').split(';')[0];
      return data;
    };
  };
  const alice = actor(), bob = actor(), admin = actor('admin'), service = actor('service'), kitchen = actor('kitchen');
  await alice('menu'); await bob('menu');
  const input = { method: 'cash', timing: 'after', customerName: 'Alice', orderNote: 'No cutlery', key: randomUUID(),
    expectedTotal: 5500, lines: [{ id: 'rice', quantity: 1 }] };
  const order = await alice('order', input, true);
  const second = await bob('order', { ...input, customerName: 'Bob', key: randomUUID() }, true);
  assert.equal(order.customerName, 'Alice');
  assert.equal(order.orderNote, 'No cutlery');
  assert.equal(order.canEdit, true);
  assert.equal(order.awaitingServiceApproval, false);
  assert.equal((await alice('menu')).orders.some(row => row.id === second.id), false);
  const edit = { id: order.id, revision: 0, customerName: 'Alice', expectedTotal: 11000, lines: [{ id: 'rice', quantity: 2, notes: 'Extra hot' }] };
  await bob('edit-order', edit, true, 404);
  await service('staff/approve-order', { id: order.id }, true, 409);
  await service('staff/payment', { id: order.id }, true, 409);
  assert.equal((await kitchen('staff')).orders.length, 0);
  const saved = await alice('edit-order', edit, true);
  assert.equal(saved.total, 11000);
  assert.equal(saved.editUntil, order.editUntil);
  assert.equal(saved.items[0].notes, 'Extra hot');
  await alice('edit-order', edit, true, 409);
  // A settings edit affects new orders only, not a deadline already promised.
  await admin('staff/settings', { name: state.name, targetMinutes: 20, taxBps: 0, serviceBps: 0, orderEditGraceSeconds: 5 }, true);
  assert.equal((await alice('menu')).orders[0].editUntil, order.editUntil);
  now += 120000;
  await alice('edit-order', { ...edit, revision: 1 }, true, 409);
  assert.equal((await alice('menu')).orders[0].awaitingServiceApproval, true);
  await service('staff/approve-order', { id: order.id }, true);
  assert.equal((await kitchen('staff')).orders.some(row => row.id === order.id && row.customerName === 'Alice'), true);
  const cash = await alice('order', { ...input, timing: 'now', key: randomUUID() }, true);
  assert.equal(cash.canEdit, false);
  await alice('edit-order', { ...edit, id: cash.id }, true, 409);

  const adminInput = { id: 'demo-table-12', visit: 0, customerName: 'Carol', key: randomUUID(), lines: input.lines };
  await service('staff/table-order', adminInput, true, 403);
  await admin('staff/table-order', adminInput, true);
  await admin('staff/table-order', adminInput, true);
  assert.equal(store.get(state.slug).state.orders.filter(row => row.customerName === 'Carol').length, 1);
  await admin('staff/table-order', { ...adminInput, key: randomUUID(), visit: 9 }, true, 409);
  await admin('staff/settings', { name: state.name, targetMinutes: 20, taxBps: 0, serviceBps: 0, orderEditGraceSeconds: -1 }, true, 400);
});

test('shared basket editor escapes customer text and retains chosen extras', () => {
  const menu = [{ id: 'dish', name: '<Dish>', price: 1000, available: true, options: [{ id: 'extra', name: '<Extra>', price: 100 }] }];
  const html = orderEditorHTML(menu, { customerName: '<Alice>', orderNote: '<script>', items: [{ ...menu[0], quantity: 2, notes: '"hot"', amount: 2200 }] });
  assert.match(html, /&lt;Alice&gt;/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /value="extra" checked/);
  assert.doesNotMatch(html, /<script>/);
});
