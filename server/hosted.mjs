import { createApi } from './api.mjs';
import { postgresStore } from './store.mjs';
import { createPayMongoTestClient } from './paymongo-test.mjs';
import { networkInterfaces } from 'node:os';

let handler;

export async function hostedApi(request) {
  const { SUPABASE_URL: url, APP_ORIGIN: origin, RESTAURANT_SLUG: defaultSlug } = process.env;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key || !anonKey) {
    return Response.json({ error: 'The restaurant database has not been configured.' }, {
      status: 503, headers: { 'Cache-Control': 'no-store' }
    });
  }
  // Explicit opt-in keeps test checkout off unless this server is configured for it.
  // The adapter accepts test keys only. Supabase stores the resulting order/QR state.
  if (!handler) {
    const paymongoClient = process.env.PAYMONGO_TEST_ENABLED === 'true'
      ? createPayMongoTestClient({ secretKey: process.env.PAYMONGO_TEST_SECRET_KEY, publicKey: process.env.PAYMONGO_TEST_PUBLIC_KEY }) : undefined;
    // Next's wildcard listening address differs from the browser's local host.
    // Trust only this machine's addresses, on this dev server's port.
    const port = new URL(request.url).port;
    const additionalOrigins = process.env.NODE_ENV === 'development'
      ? ['localhost', '127.0.0.1', ...Object.values(networkInterfaces()).flatMap(rows =>
        (rows || []).filter(row => row.family === 'IPv4').map(row => row.address))]
        .map(host => 'http://' + host + (port ? ':' + port : ''))
      : [];
    handler = createApi({ store: postgresStore({ url, key }), defaultSlug, supabaseUrl: url, anonKey, adminKey: key, origin, additionalOrigins, paymongoClient });
  }
  return handler(request);
}
