import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServiceTableMap } from '../public/staff/service/table-map.js';
import { createCheckout } from '../public/customer/checkout.js';
import { createDemo } from '../server/demo.mjs';
import { readdir } from 'node:fs/promises';
import { createProviderPayment } from '../public/customer/payment.js';

test('cleared visits discard delayed checkout quotes and recovered orders without restoring state', async () => {
  for (const quote of [{ total: 5500 }, { existingOrder: { id: 'old-order' } }]) {
    let resolve;
    const reply = new Promise(done => { resolve = done; });
    const events = [];
    const state = { visitClosed: false, cart: [{ id: 'rice', quantity: 1 }], checkoutSignature: '', checkoutKey: null,
      checkoutTotal: 0, data: { visitOrderIds: [] }, api: () => reply,
      remember: () => events.push('remember'), modal: () => events.push('modal'),
      dialog: { close: () => events.push('close') }, upsertOrder: () => events.push('order'), notify: () => events.push('notify') };
    const checkout = createCheckout(() => state);
    const pending = checkout.checkout();
    state.visitClosed = true;
    state.cart = [];
    resolve(quote);
    await pending;
    checkout.finishCheckout({ id: 'late-order' });
    assert.deepEqual(events, []);
    assert.deepEqual(state.data.visitOrderIds, []);
    assert.equal(state.checkoutSignature, '');
    assert.equal(state.checkoutKey, null);
    assert.equal(state.checkoutTotal, 0);
    state.api = () => assert.fail('A closed visit must not start checkout');
    await checkout.checkout();
  }
});

test('late provider responses cannot restore orders or reopen payment after a table is cleared', async () => {
  for (const action of ['openProviderPayment', 'checkProviderPayment']) {
    let active = true, resolve;
    const response = new Promise(done => { resolve = done; });
    const events = [];
    const payment = createProviderPayment({ api: () => response, isActive: () => active,
      modal: () => events.push('modal'), upsertOrder: () => events.push('order'),
      dialog: { dataset: { providerOrder: 'old' }, close: () => events.push('close') } });
    const pending = payment[action](action === 'openProviderPayment' ? { id: 'old' } : 'old');
    active = false;
    resolve({ order: { id: 'old', payment: { status: 'paid' } } });
    await pending;
    assert.deepEqual(events, [], action);
  }
});

test('table map reads replacement snapshots from the page controller', () => {
  let data = { tables: [{ code: 't1', name: '01', branch: 'b1', active: true }], branches: [{ id: 'b1', name: 'Main' }], sessions: [], orders: [], assistance: [] };
  const { serviceTableMap } = createServiceTableMap(() => ({ data, openOrders: rows => rows, balanceDue: () => 0, empty: () => '' }));
  assert.match(serviceTableMap(), /data-state="free"/);
  data = { ...data, sessions: [{ table: 't1' }] };
  assert.match(serviceTableMap(), /data-state="open"/);
  data = { ...data, assistance: [{ table: 't1', kind: 'water' }] };
  assert.match(serviceTableMap(), /data-state="help"/);
});

test('checkout completion writes through to controller state before persisting cart', () => {
  const state = { data: { session: true, visitOrderIds: ['old'] }, cart: [{ id: 'dish' }], orderNote: 'note', checkoutSignature: 'attempt', orderNoteKey: 'note-key', attemptKey: 'attempt-key' };
  const saved = [];
  state.syncCart = () => saved.push([...state.cart]);
  state.remember = (key, value) => saved.push([key, value]);
  const { finishCheckout } = createCheckout(() => state);
  finishCheckout({ id: 'new' });
  assert.deepEqual(state.data.visitOrderIds, ['old', 'new']);
  assert.deepEqual(state.cart, []);
  assert.equal(state.orderNote, '');
  assert.equal(state.checkoutSignature, '');
  assert.deepEqual(saved[0], []);
});

test('demo serves every feature module and staff stylesheet with the correct MIME type', async t => {
  const server = await createDemo({ path: ':memory:' });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  for (const directory of ['staff', 'customer', 'shared']) {
    const files = await readdir(new URL('../public/' + directory, import.meta.url), { recursive: true });
    for (const file of files.filter(path => /\.(js|css)$/.test(path))) {
      const path = '/' + directory + '/' + file.replaceAll('\\', '/');
      if (file.endsWith('.js') && !['/staff/index.js', '/customer/index.js'].includes(path)) {
        await import(new URL('../public' + path, import.meta.url));
      }
      const response = await fetch(origin + path);
      assert.equal(response.status, 200, path);
      assert.match(response.headers.get('content-type'), file.endsWith('.css') ? /text\/css/ : /text\/javascript/, path);
    }
  }
});
