import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createDemo } from '../server/demo.mjs';
import { demoPassword } from '../server/auth.mjs';

test('PayMongo checkout verifies ownership, amount and provider result before releasing Kitchen', async t => {
  let clock = Date.now();
  t.mock.method(Date, 'now', () => clock);
  let paid = false, amount = 5500, creations = 0, sourceStatus = 'pending';
  const paymongoClient = {
    createQr: async input => {
      assert.equal(input.amount, 5500);
      creations++;
      return { intentId: 'pi_test' + creations, imageUrl: 'data:image/png;base64,AA==', testUrl: 'https://secure-authentication.paymongo.com/sources?id=test', expiresAt: new Date(clock + 900000).toISOString(), status: 'awaiting_next_action' };
    },
    retrieveIntent: async id => ({ intentId: id, amount, currency: 'PHP', status: paid ? 'succeeded' : 'awaiting_next_action', sourceStatus, paid, livemode: false })
  };
  const server = await createDemo({ path: ':memory:', paymongoClient });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const actor = () => {
    const cookies = new Map();
    return async (action, input = {}, post = false, status = 200) => {
      const body = { slug: 'mesa-demo', table: 'demo-table-12', ...input };
      const response = await fetch(origin + '/api/' + action + (post ? '' : '?' + new URLSearchParams(body)), {
        method: post ? 'POST' : 'GET', headers: { Cookie: [...cookies].map(([k,v]) => k + '=' + v).join('; '), ...(post ? { Origin: origin, 'Content-Type': 'application/json' } : {}) },
        ...(post ? { body: JSON.stringify(body) } : {})
      });
      for (const cookie of response.headers.getSetCookie()) { const [key,...value] = cookie.split(';')[0].split('='); cookies.set(key,value.join('=')); }
      const result = await response.json();
      assert.equal(response.status, status, JSON.stringify(result));
      return result;
    };
  };
  const guest = actor(), other = actor(), kitchen = actor();
  assert.equal((await guest('menu')).paymongoTestEnabled, true);
  await other('menu');
  await kitchen('login', { email: 'kitchen@scanserve.demo', password: demoPassword }, true);
  const lines = [{ id: 'rice', quantity: 1, options: [] }];
  const order = await guest('order', { method: 'paymongo_test', lines, key: randomUUID(), expectedTotal: 5500 }, true);
  assert.equal(order.kitchenReleased, false);
  await guest('pay', { id: order.id, outcome: 'approve' }, true, 403);
  await guest('split', { id: order.id, mode: 'equal', diners: ['One','Two'] }, true, 409);
  await other('paymongo-test/create', { id: order.id }, true, 404);
  const first = await guest('paymongo-test/create', { id: order.id, amount: 1 }, true);
  assert.equal(first.qr.intentId, 'pi_test1');
  assert.equal(first.order.payment.provider, undefined);
  await guest('paymongo-test/create', { id: order.id }, true);
  assert.equal(creations, 1, 'active QR must be reused');
  assert.equal((await kitchen('staff')).orders.some(row => row.id === order.id), false);
  paid = true; amount = 1; clock += 5000;
  await guest('paymongo-test/check', { id: order.id }, true, 409);
  assert.equal((await kitchen('staff')).orders.some(row => row.id === order.id), false);
  amount = 5500; clock += 5000;
  const confirmed = await guest('paymongo-test/check', { id: order.id, status: 'paid' }, true);
  assert.equal(confirmed.order.payment.status, 'paid');
  assert.equal(confirmed.order.kitchenReleased, true);
  assert.equal((await kitchen('staff')).orders.some(row => row.id === order.id), true);
  const again = await guest('paymongo-test/check', { id: order.id }, true);
  assert.equal(again.order.payment.paidAt, confirmed.order.payment.paidAt);
  assert.doesNotMatch(JSON.stringify(await guest('menu')), /imageUrl|testUrl|creatingAt|attempt/);

  paid = false; clock += 5000;
  const second = await guest('order', { method: 'paymongo_test', lines, key: randomUUID(), expectedTotal: 5500 }, true);
  await guest('paymongo-test/create', { id: second.id }, true);
  clock += 901000;
  assert.equal((await guest('paymongo-test/check', { id: second.id }, true)).order.payment.status, 'expired');
  const renewed = await guest('paymongo-test/create', { id: second.id }, true);
  assert.equal(creations, 3);
  assert.equal(renewed.order.payment.status, 'pending');
  sourceStatus = 'expired'; clock += 5000;
  assert.equal((await guest('paymongo-test/check', { id: second.id }, true)).order.payment.status, 'expired', 'provider expiry overrides a future local deadline');
  sourceStatus = 'pending';
  const replacement = await guest('paymongo-test/create', { id: second.id }, true);
  assert.equal(creations, 4, 'provider-expired source must not be reused');
  assert.equal(replacement.order.payment.status, 'pending');
});
