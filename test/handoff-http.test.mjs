import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createDemo } from '../server/demo.mjs';
import { demoPassword } from '../server/auth.mjs';

test('customer → service → kitchen → service → customer across independent HTTP sessions', async t => {
  const server = await createDemo({ path: ':memory:' });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port;
  const actor = () => {
    const cookies = new Map();
    return async (action, input = {}, post = false, expectedStatus = 200) => {
      const params = { slug: 'mesa-demo', table: 'demo-table-12', ...input };
      const response = await fetch(base + '/api/' + action + (post ? '' : '?' + new URLSearchParams(params)), {
        method: post ? 'POST' : 'GET', headers: { cookie: [...cookies].map(([key, value]) => key + '=' + value).join('; '), ...(post ? { Origin: base, 'Content-Type': 'application/json' } : {}) },
        ...(post ? { body: JSON.stringify(params) } : {})
      });
      for (const cookie of response.headers.getSetCookie()) { const [key, ...value] = cookie.split(';')[0].split('='); cookies.set(key, value.join('=')); }
      const result = await response.json();
      assert.equal(response.status, expectedStatus, JSON.stringify(result));
      return result;
    };
  };
  const guest = actor(), service = actor(), kitchen = actor();
  await guest('menu');
  await service('login', { email: 'service@scanserve.demo', password: demoPassword }, true);
  await kitchen('login', { email: 'kitchen@scanserve.demo', password: demoPassword }, true);
  const lines = [{ id: 'sisig', quantity: 1, options: [] }];
  const quote = await guest('quote', { lines }, true);
  const order = await guest('order', { lines, key: randomUUID(), method: 'cash', timing: 'after', expectedTotal: quote.total }, true);
  const find = (snapshot, id = order.id) => snapshot.orders.find(row => row.id === id);
  assert.equal(find(await service('staff')).awaitingServiceApproval, true);
  await service('staff/table-ready', { id: 'demo-table-12', visit: 0 }, true, 409);
  assert.equal(find(await kitchen('staff')), undefined);
  await service('staff/approve-order', { id: order.id }, true);
  assert.equal(find(await kitchen('staff')).kitchenReleased, true);
  assert.equal(find(await guest('menu')).kitchenReleased, true);
  await kitchen('staff/status', { id: order.id, status: 'preparing' }, true);
  assert.equal(find(await guest('menu')).status, 'preparing');
  await kitchen('staff/status', { id: order.id, status: 'ready' }, true);
  assert.equal(find(await service('staff')).status, 'ready');
  assert.equal(find(await guest('menu')).status, 'ready');
  await service('staff/claim-serving', { id: order.id }, true);
  await service('staff/status', { id: order.id, status: 'served' }, true);
  assert.equal(find(await guest('menu')).status, 'served');
  await guest('bill-out', { id: order.id }, true);
  assert.ok((await service('staff')).assistance.some(row => row.kind === 'bill' && row.orderId === order.id));
  await service('staff/payment', { id: order.id }, true);
  assert.equal(find(await guest('menu')).payment.status, 'paid');
  assert.equal((await service('staff')).assistance.some(row => row.orderId === order.id && row.kind === 'bill'), false);
  await service('staff/status', { id: order.id, status: 'completed' }, true);
  assert.equal(find(await guest('menu')).status, 'completed');
  await guest('assistance', { kind: 'water' }, true);
  const request = (await service('staff')).assistance.find(row => row.kind === 'water');
  assert.ok(request);
  await service('staff/table-ready', { id: 'demo-table-12', visit: 0 }, true, 409);
  await service('staff/assist', { id: request.id }, true);
  await service('staff/table-ready', { id: 'demo-table-12', visit: 0 }, true);
  const cleared = await service('staff');
  assert.equal(cleared.sessions.some(row => row.table === 'demo-table-12'), false);
  assert.equal(cleared.tables.find(row => row.code === 'demo-table-12').visit, 1);
  const customerCleared = await guest('menu', { visit: 0 });
  assert.deepEqual(customerCleared.orders, []);
  assert.deepEqual(customerCleared.visitOrderIds, []);
  assert.deepEqual(customerCleared.billRequests, []);
  assert.deepEqual(customerCleared.assistanceRequests, []);
  assert.equal(customerCleared.session, undefined);
  assert.equal(customerCleared.visit, 1);
  assert.equal(find(cleared).status, 'completed', 'clearing the customer view must preserve staff history');
  await guest('order', { lines, key: randomUUID(), method: 'cash', expectedTotal: quote.total, visit: 0 }, true, 410);
  const nextOrder = await guest('order', { lines, key: randomUUID(), method: 'cash', expectedTotal: quote.total, visit: 1 }, true);
  const nextVisit = await guest('menu', { visit: 1 });
  assert.deepEqual(nextVisit.orders.map(row => row.id), [nextOrder.id], 'reusing the same phone must not restore the cleared orders');
  await service('staff/table-ready', { id: 'demo-table-12', visit: 0 }, true, 409);
  const asset = await fetch(base + '/sync.js');
  assert.match(asset.headers.get('content-type'), /javascript/);
});
