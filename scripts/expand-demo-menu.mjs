import { existsSync } from 'node:fs';
import { sqliteStore } from '../server/sqlite.mjs';
import { demoRestaurant } from '../server/seed.mjs';

// Add missing sample entries only; preserve prices, edits and existing orders.
const sample = demoRestaurant();
for (const name of ['paymongo-sandbox.sqlite', 'demo.sqlite']) {
  const path = new URL('../data/' + name, import.meta.url);
  if (!existsSync(path)) continue;
  const store = sqliteStore(path);
  try {
    let saved = false;
    for (let attempt = 0; attempt < 10 && !saved; attempt++) {
      const current = store.get(sample.slug);
      if (!current?.state.demo) throw new Error('Expected the local demo restaurant.');
      const { state, version } = current;
      for (const category of sample.categories) if (!state.categories.some(row => row.id === category.id)) state.categories.push(category);
      const additions = sample.menu.filter(item => !state.menu.some(row => row.id === item.id));
      state.menu.push(...additions);
      saved = store.save(sample.slug, version, state);
      if (saved) console.log(name + ': added ' + additions.length + ' items; ' + state.menu.length + ' total.');
    }
    if (!saved) throw new Error('Database changed repeatedly; try again.');
  } finally { store.close(); }
}
