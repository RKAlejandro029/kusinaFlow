import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPayMongoTestClient } from '../server/paymongo-test.mjs';

test('test client rejects live keys and invalid amounts', async () => {
  assert.throws(() => createPayMongoTestClient({ secretKey: 'sk_live_abc', publicKey: 'pk_test_abc' }), /test keys/);
  const client = createPayMongoTestClient({ secretKey: 'sk_test_abc', publicKey: 'pk_test_abc' });
  await assert.rejects(client.createQr({ amount: 99 }), /at least/);
});

test('test QR uses the order amount and 15-minute expiry', async () => {
  const calls = [];
  const responses = [
    { id: 'pi_test', attributes: { livemode: false, client_key: 'client-key' } },
    { id: 'pm_test', attributes: { livemode: false, type: 'qrph' } },
    { id: 'pi_test', attributes: { livemode: false, status: 'awaiting_next_action', next_action: { code: { image_url: 'data:image/png;base64,AA==', test_url: 'https://secure-authentication.paymongo.com/sources?id=src_test', expires_at: '2026-12-10T04:08:29.667017475Z' } } } }
  ];
  const client = createPayMongoTestClient({ secretKey: 'sk_test_abc', publicKey: 'pk_test_abc', fetcher: async (url, init) => {
    calls.push({ url, ...init, attributes: JSON.parse(init.body).data.attributes });
    return { ok: true, json: async () => ({ data: responses.shift() }) };
  } });
  const result = await client.createQr({ amount: 12500, description: 'Order #1' });
  assert.equal(calls[0].attributes.amount, 12500);
  assert.deepEqual(calls[0].attributes.payment_method_allowed, ['qrph']);
  assert.equal(calls[1].attributes.expiry_seconds, 900);
  assert.equal(calls[2].attributes.payment_method, 'pm_test');
  assert.equal(result.intentId, 'pi_test');
  assert.match(result.imageUrl, /^data:image\//);
  assert.match(result.testUrl, /^https:\/\/secure-authentication\.paymongo\.com\//);
  assert.equal(result.status, 'awaiting_next_action');
  assert.equal(result.expiresAt, '2026-12-10T04:08:29.667Z');
});

test('retrieval confirms provider success in test mode without a request body', async () => {
  const client = createPayMongoTestClient({ secretKey: 'sk_test_abc', publicKey: 'pk_test_abc', fetcher: async (_, init) => {
    assert.equal(init.method, 'GET');
    assert.equal(init.body, undefined);
    return { ok: true, json: async () => ({ data: { id: 'pi_test', attributes: { livemode: false, status: 'succeeded', amount: 10000, currency: 'PHP' } } }) };
  } });
  assert.deepEqual(await client.retrieveIntent('pi_test'), { intentId: 'pi_test', status: 'succeeded', amount: 10000, currency: 'PHP', livemode: false, paid: true });
  await assert.rejects(client.retrieveIntent('../anything'), /valid payment intent/);
});

test('provider resources must explicitly confirm test mode', async () => {
  const client = createPayMongoTestClient({ secretKey: 'sk_test_abc', publicKey: 'pk_test_abc', fetcher: async () => ({ ok: true, json: async () => ({ data: { id: 'pi_test', attributes: { livemode: true } } }) }) });
  await assert.rejects(client.retrieveIntent('pi_test'), /test-mode resource/);
});

test('retrieval detects a provider-expired source even while intent awaits action', async () => {
  const client = createPayMongoTestClient({ secretKey: 'sk_test_abc', publicKey: 'pk_test_abc', fetcher: async url => ({ ok: true, json: async () => ({ data: url.includes('/sources/')
    ? { id: 'src_test', attributes: { livemode: false, status: 'expired' } }
    : { id: 'pi_test', attributes: { livemode: false, status: 'awaiting_next_action', amount: 5500, currency: 'PHP' } } }) }) });
  const result = await client.retrieveIntent('pi_test', { sourceId: 'src_test' });
  assert.equal(result.sourceStatus, 'expired');
  assert.equal(result.paid, false);
});
