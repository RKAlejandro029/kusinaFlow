import { DatabaseSync } from 'node:sqlite';

// Local storage adapter. Persist each restaurant as one JSON snapshot plus a
// version. ':memory:' is used by tests; a file path survives server restarts.
// WAL/busy timeout help independent readers/writers share the local database.
export function sqliteStore(path) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; CREATE TABLE IF NOT EXISTS restaurants (slug TEXT PRIMARY KEY, version INTEGER NOT NULL, data TEXT NOT NULL)');
  const read = db.prepare('SELECT version, data FROM restaurants WHERE slug = ?');
  const insert = db.prepare('INSERT OR IGNORE INTO restaurants VALUES (?, 0, ?)');
  const update = db.prepare('UPDATE restaurants SET version = version + 1, data = ? WHERE slug = ? AND version = ?');
  return {
    // Return a detached parsed snapshot and version, or null when absent.
    // api.mutate() edits this copy, then supplies its version to save().
    get(slug) {
      // Look up this restaurant in the local database. If found, turn its saved
      // text back into restaurant information and return its version with it.
      const row = read.get(slug);
      return row ? { version: row.version, state: JSON.parse(row.data) } : null;
    },
    // Version -1 means insert only if missing. Otherwise update only the exact
    // version read by the caller and increment it. false means a competing write
    // won; api.mutate() reloads/retries rather than overwriting someone else's work.
    save(slug, version, state) {
      const data = JSON.stringify(state);
      return !!(version === -1 ? insert.run(slug, data) : update.run(data, slug, version)).changes;
    },
    close: () => db.close()
  };
}
