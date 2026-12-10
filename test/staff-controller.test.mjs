import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStaffRefresh } from '../public/staff/refresh.js';

test('staff refresh publishes live data and ignores an older response arriving last', async t => {
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const oldNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const connection = { hidden: false, textContent: 'Offline' };
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { activeElement: null, querySelector: () => connection } });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true } });
  t.after(() => {
    if (oldDocument) Object.defineProperty(globalThis, 'document', oldDocument); else delete globalThis.document;
    if (oldNavigator) Object.defineProperty(globalThis, 'navigator', oldNavigator); else delete globalThis.navigator;
  });
  const requests = [];
  let renders = 0;
  const context = {
    api: () => new Promise(resolve => requests.push(resolve)),
    active: 'Service', denied: false, data: { role: 'admin', orders: [], revision: 0 },
    live: { hidden: true }, dialog: { open: false, addEventListener() {} },
    content: { contains: () => false }, reportBranch: { contains: () => false },
    updateSync() {}, updateClock() {}, updateStaffContext() {}, notify() {},
    render: () => renders++, playNewOrderSound() {}
  };
  const { refresh } = createStaffRefresh(() => context);
  const older = refresh(), newer = refresh();
  requests[1]({ role: 'admin', orders: [], revision: 2 });
  await newer;
  requests[0]({ role: 'admin', orders: [], revision: 1 });
  await older;
  assert.equal(context.data.revision, 2);
  assert.equal(renders, 1);
  assert.equal(context.live.hidden, false);
  assert.equal(connection.hidden, true);
});
