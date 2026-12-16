import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playFeedback } from '../public/shared/motion.js';

test('feedback replaces an in-flight animation and honors reduced motion', () => {
  let calls = 0, cancelled = 0, reduced = false;
  const element = { animate: () => { calls++; return { cancel: () => { cancelled++; } }; } };
  const env = { matchMedia: () => ({ matches: reduced }) };
  playFeedback(element, 'notice', env);
  playFeedback(element, 'notice', env);
  assert.equal(calls, 2);
  assert.equal(cancelled, 1);
  reduced = true;
  playFeedback(element, 'notice', env);
  assert.equal(calls, 2, 'reduced motion must keep feedback static');
  assert.equal(cancelled, 2);
  assert.doesNotThrow(() => playFeedback(null, 'cart', env));
  assert.doesNotThrow(() => playFeedback({}, 'dialog', env));
});
