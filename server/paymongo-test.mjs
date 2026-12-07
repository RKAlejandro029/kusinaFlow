// Test-only PayMongo API building block. This module is intentionally not wired
// to customer orders: provider confirmation and reconciliation are required first.
const endpoint = 'https://api.paymongo.com/v1';

export function createPayMongoTestClient({ secretKey, publicKey, fetcher = fetch }) {
  if (!/^sk_test_[A-Za-z0-9]+$/.test(secretKey || '') || !/^pk_test_[A-Za-z0-9]+$/.test(publicKey || '')) {
    throw new Error('PayMongo test keys are required. Live keys are not supported.');
  }
  async function request(path, key, attributes) {
    const response = await fetcher(endpoint + path, {
      method: 'POST',
      headers: { Authorization: 'Basic ' + Buffer.from(key + ':').toString('base64'), 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: { attributes } })
    });
    if (!response.ok) throw new Error('PayMongo test request failed (HTTP ' + response.status + ').');
    const body = await response.json();
    if (!body?.data?.id || !body.data.attributes) throw new Error('PayMongo returned an incomplete test response.');
    return body.data;
  }
  return {
    async createQr({ amount, description }) {
      if (!Number.isSafeInteger(amount) || amount < 100) throw new Error('Amount must be at least PHP 1.00 in centavos.');
      const intent = await request('/payment_intents', secretKey, {
        amount, currency: 'PHP', payment_method_allowed: ['qrph'], description: String(description || '').slice(0, 255)
      });
      const clientKey = intent.attributes.client_key;
      if (typeof clientKey !== 'string' || !clientKey) throw new Error('PayMongo did not return a client key.');
      const method = await request('/payment_methods', publicKey, { type: 'qrph', expiry_seconds: 900 });
      const attached = await request('/payment_intents/' + encodeURIComponent(intent.id) + '/attach', publicKey, {
        payment_method: method.id, client_key: clientKey
      });
      const code = attached.attributes.next_action?.code;
      if (typeof code?.image_url !== 'string' || !code.image_url.startsWith('data:image/')) {
        throw new Error('PayMongo did not return a QR image.');
      }
      return { intentId: intent.id, imageUrl: code.image_url };
    }
  };
}
