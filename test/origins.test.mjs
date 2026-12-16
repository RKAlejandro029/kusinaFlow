import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApi } from '../server/api.mjs';

test('explicit local origins work while untrusted and cross-site requests remain blocked', async () => {
  const handle = createApi({ store: {}, origin: 'http://192.168.18.66:3000',
    additionalOrigins: ['http://localhost:3000'], defaultSlug: 'kusinaflow' });
  const send = (origin, site = 'same-origin') => handle(new Request('http://0.0.0.0:3000/api/logout', {
    method: 'POST', headers: { origin, 'sec-fetch-site': site, 'content-type': 'application/json' }, body: '{}'
  }));
  assert.equal((await send('http://localhost:3000')).status, 200);
  assert.equal((await send('http://192.168.18.66:3000')).status, 200);
  assert.equal((await send('https://untrusted.example')).status, 403);
  assert.equal((await send('http://localhost:3000', 'cross-site')).status, 403);
  const production = createApi({ store: {}, origin: 'https://restaurant.example', defaultSlug: 'kusinaflow' });
  assert.equal((await production(new Request('https://restaurant.example/api/logout', {
    method: 'POST', headers: { origin: 'http://localhost:3000' }, body: '{}'
  }))).status, 403);
});
