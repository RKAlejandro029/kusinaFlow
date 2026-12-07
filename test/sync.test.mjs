import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keepViewSynced } from '../public/sync.js';

function environment() {
  const timers = new Map();
  let id = 0;
  const window = new EventTarget();
  window.setTimeout = (callback, delay) => { timers.set(++id, { callback, delay }); return id; };
  window.clearTimeout = timer => timers.delete(timer);
  const document = new EventTarget();
  document.hidden = false;
  const navigator = { onLine: true };
  return { window, document, navigator, timers, fire: async () => {
    const [key, timer] = timers.entries().next().value;
    timers.delete(key);
    await timer.callback();
    await new Promise(resolve => setImmediate(resolve));
  } };
}

test('updates poll at 1.5 seconds, coalesce wakeups and never overlap requests', async () => {
  const env = environment();
  let calls = 0, release;
  const sync = keepViewSynced(() => { calls++; return new Promise(resolve => { release = resolve; }); }, assert.fail, env);
  assert.equal([...env.timers.values()][0].delay, 1500);
  sync.check(); sync.check(); sync.check();
  assert.equal(calls, 1);
  release();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls, 2);
  release();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(env.timers.size, 1);
  sync.dispose();
  assert.equal(env.timers.size, 0);
});

test('hidden pages pause requests, browser update signals refresh immediately, failures back off', async () => {
  const env = environment();
  let calls = 0, fail = true;
  const problems = [];
  const sync = keepViewSynced(async () => { calls++; if (fail) throw Error('offline'); }, message => problems.push(message), env);
  env.document.hidden = true;
  await env.fire();
  assert.equal(calls, 0);
  env.document.hidden = false;
  env.window.dispatchEvent(new Event('kusinaflow:data-changed'));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls, 1);
  assert.equal([...env.timers.values()][0].delay, 3000);
  assert.equal(problems.length, 1);
  fail = false;
  env.window.dispatchEvent(new Event('online'));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls, 2);
  assert.equal([...env.timers.values()][0].delay, 1500);
  sync.dispose();
});
