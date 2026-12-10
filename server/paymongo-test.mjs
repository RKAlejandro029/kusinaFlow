// Test-key-only provider client used by the isolated sandbox checkout.
const endpoint = 'https://api.paymongo.com/v1';

export function createPayMongoTestClient({ secretKey, publicKey, fetcher = fetch }) {
  if (!/^sk_test_[A-Za-z0-9]+$/.test(secretKey || '') || !/^pk_test_[A-Za-z0-9]+$/.test(publicKey || '')) {
    throw new Error('PayMongo test keys are required. Live keys are not supported.');
  }
  async function request(path, key, attributes) {
    const response = await fetcher(endpoint + path, {
      method: attributes ? 'POST' : 'GET',
      headers: { Authorization: 'Basic ' + Buffer.from(key + ':').toString('base64'), 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(20000),
      ...(attributes ? { body: JSON.stringify({ data: { attributes } }) } : {})
    });
    if (!response.ok) throw new Error('PayMongo test request failed (HTTP ' + response.status + ').');
    const body = await response.json();
    if (!body?.data?.id || !body.data.attributes) throw new Error('PayMongo returned an incomplete test response.');
    if (body.data.attributes.livemode !== false) throw new Error('PayMongo did not confirm a test-mode resource.');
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
      const testUrl = new URL(code.test_url);
      if (testUrl.protocol !== 'https:' || testUrl.hostname !== 'secure-authentication.paymongo.com') {
        throw new Error('PayMongo did not return a trusted test simulator URL.');
      }
      const expiry = typeof code.expires_at === 'string' ? Date.parse(code.expires_at)
        : Number.isSafeInteger(code.expires_at) ? code.expires_at * 1000 : NaN;
      if (!Number.isFinite(expiry)) throw new Error('PayMongo did not return a QR expiry.');
      return { intentId: intent.id, imageUrl: code.image_url, testUrl: testUrl.href,
        expiresAt: new Date(expiry).toISOString(), status: attached.attributes.status };
    },
    async retrieveIntent(intentId, { sourceId } = {}) {
      if (!/^pi_[A-Za-z0-9]+$/.test(intentId || '')) throw new Error('Choose a valid payment intent ID.');
      const intent = await request('/payment_intents/' + encodeURIComponent(intentId), secretKey);
      const attributes = intent.attributes;
      let sourceStatus;
      if (sourceId && attributes.status !== 'succeeded') {
        if (!/^src_[A-Za-z0-9]+$/.test(sourceId)) throw new Error('Choose a valid test source ID.');
        const source = await request('/sources/' + encodeURIComponent(sourceId), secretKey);
        sourceStatus = source.attributes.status;
      }
      return { intentId: intent.id, status: attributes.status, amount: attributes.amount, currency: attributes.currency,
        livemode: false, paid: attributes.status === 'succeeded', ...(sourceStatus ? { sourceStatus } : {}) };
    }
  };
}
