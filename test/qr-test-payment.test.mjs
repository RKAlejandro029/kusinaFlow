import { test } from 'node:test';
import assert from 'node:assert/strict';
import { payOrder, renewTestPayment } from '../server/orders.mjs';

test('expired demo payments cannot be approved until renewed', () => {
  const order = { status: 'received', payment: { method: 'simulated', status: 'pending', testExpiresAt: new Date(Date.now() - 1000).toISOString() }, splits: [] };
  assert.throws(() => payOrder(order, 'guest', { outcome: 'approve' }, true), /expired/);
  assert.throws(() => renewTestPayment(order, false), /unavailable/);
  renewTestPayment(order, true);
  assert.ok(Date.parse(order.payment.testExpiresAt) > Date.now());
  assert.throws(() => renewTestPayment(order, true), /still active/);
  payOrder(order, 'guest', { outcome: 'approve' }, true);
  assert.equal(order.payment.status, 'paid');
});
