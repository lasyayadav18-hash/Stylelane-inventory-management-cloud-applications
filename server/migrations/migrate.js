import { db, initSchema } from '../db.js';

/**
 * Lightweight, idempotent SQLite schema migration runner.
 * Preserves all existing data and tracks applied versions in `schema_migrations`.
 */
const MIGRATIONS = [
  {
    version: '001_initial_schema',
    description: 'Initialize all 27 StyleLane relational tables and performance indexes',
    up: () => initSchema(),
  },
  {
    version: '002_ensure_audit_and_search_indexes',
    description: 'Add extra lookup indexes for orders, payments, returns, and payouts',
    up: () => {
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);
        CREATE INDEX IF NOT EXISTS idx_returns_vendor_status ON returns(vendor_id, status);
        CREATE INDEX IF NOT EXISTS idx_vendor_payouts_vendor ON vendor_payouts(vendor_id, status);
        CREATE INDEX IF NOT EXISTS idx_order_history_order ON order_status_history(order_id);
        CREATE INDEX IF NOT EXISTS idx_addresses_user ON addresses(user_id);
      `);
    },
  },
  {
    version: '003_replace_404_product_image',
    description: 'Replace broken 404 Unsplash URL on ethnic/saree product images with verified live photo',
    up: () => {
      db.prepare(`
        UPDATE product_images
        SET url = 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=900&q=80'
        WHERE url = 'https://images.unsplash.com/photo-1583391733956-6c78276477e2?auto=format&fit=crop&w=900&q=80'
      `).run();
    },
  },
];

export function runMigrations({ silent = false } = {}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      description TEXT,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const applied = new Set(
    db.prepare('SELECT version FROM schema_migrations').all().map((r) => r.version)
  );

  let count = 0;
  for (const m of MIGRATIONS) {
    if (applied.has(m.version)) continue;
    m.up();
    db.prepare('INSERT INTO schema_migrations (version, description) VALUES (?, ?)').run(m.version, m.description);
    count++;
    if (!silent) console.log(`[Migration Applied] ${m.version} — ${m.description}`);
  }
  if (!silent && count === 0) {
    console.log('[Migrations] Database schema is already up to date.');
  }
  return count;
}

const isDirect = process.argv[1] && process.argv[1].endsWith('migrate.js');
if (isDirect) {
  runMigrations({ silent: false });
}
