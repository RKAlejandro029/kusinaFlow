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
    { id: 'pi_test', attributes: { client_key: 'client-key' } },
    { id: 'pm_test', attributes: { type: 'qrph' } },
    { id: 'pi_test', attributes: { next_action: { code: { image_url: 'data:image/png;base64,AA==' } } } }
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
});
