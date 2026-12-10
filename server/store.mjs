import { demoRestaurant } from './seed.mjs';

// Production storage adapter used by hosted.mjs. It calls existing Supabase RPCs
// with a server-only key; browser code talks to api.mjs instead of using this key.
// Both this adapter and sqlite.mjs implement get/save so API rules stay identical.
export function postgresStore({ url, key }) {
  async function rpc(name, params) {
    // Send the read/save request to the configured Supabase database. This
    // happens on the server, so the database secret stays out of customer pages.
    const response = await fetch(url + '/rest/v1/rpc/' + name, {
      method: 'POST', cache: 'no-store',
      headers: { apikey: key, ...(!key.startsWith('sb_secret_') ? { Authorization: 'Bearer ' + key } : {}), 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    });
    // A transport/RPC failure rejects to the API boundary. A successful write
    // may instead return false for a version conflict, allowing mutate() to retry.
    if (!response.ok) throw new Error('Supabase operation failed (' + response.status + ')');
    return response.json();
  }
  return {
    get: slug => rpc('scanserve_read', { p_slug: slug }),
    save: (slug, version, state) => rpc('scanserve_write', { p_slug: slug, p_version: version, p_state: state })
  };
}

// Populate only a missing local demo restaurant. Changing seed.mjs does not
// overwrite an existing database; expand-demo-menu.mjs adds missing sample dishes
// explicitly while retaining existing menu edits, sessions and orders.
export async function seedDemo(store) {
  const demo = demoRestaurant();
  if (!await store.get(demo.slug)) await store.save(demo.slug, -1, demo);
}
