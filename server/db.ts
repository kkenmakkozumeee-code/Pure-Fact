import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'purefact.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS services (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    price INTEGER NOT NULL,
    duration_label TEXT NOT NULL,
    is_placeholder_price INTEGER NOT NULL DEFAULT 0,
    is_bundle INTEGER NOT NULL DEFAULT 0,
    promo_badge TEXT,
    active INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS service_addons (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    name TEXT NOT NULL,
    price INTEGER NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    customer_name TEXT NOT NULL,
    whatsapp_phone TEXT NOT NULL,
    product_category TEXT NOT NULL,
    service_id TEXT NOT NULL,
    service_name TEXT NOT NULL,
    unit_price INTEGER NOT NULL,
    addons_total INTEGER NOT NULL DEFAULT 0,
    addons_json TEXT NOT NULL DEFAULT '[]',
    quantity INTEGER NOT NULL,
    estimated_total INTEGER NOT NULL,
    final_price INTEGER,
    notes TEXT NOT NULL DEFAULT '',
    dropoff_date TEXT NOT NULL,
    dropoff_time TEXT NOT NULL,
    fulfillment_method TEXT NOT NULL,
    pickup_location TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL,
    payment_status TEXT NOT NULL DEFAULT 'unpaid',
    loyalty_points_earned INTEGER NOT NULL DEFAULT 0,
    whatsapp_dispatch_status TEXT NOT NULL DEFAULT 'awaiting_api_config',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    paid_at TEXT
  );

  CREATE TABLE IF NOT EXISTS order_status_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id TEXT NOT NULL,
    status TEXT NOT NULL,
    note TEXT,
    changed_at TEXT NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS whatsapp_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id TEXT NOT NULL,
    template_type TEXT NOT NULL,
    recipient_phone TEXT NOT NULL,
    message_body TEXT NOT NULL,
    delivery_mode TEXT NOT NULL,
    delivery_status TEXT NOT NULL,
    provider_response TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_name TEXT NOT NULL,
    order_id TEXT,
    service_category TEXT NOT NULL,
    rating INTEGER NOT NULL,
    comment TEXT NOT NULL,
    verified_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS business_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_credentials (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    claimed_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_sessions (
    token TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );
`);

function ensureOrderAddonColumns(): void {
  const columns = db.prepare('PRAGMA table_info(orders)').all() as Array<{ name: string }>;
  const names = new Set(columns.map((c) => c.name));
  if (!names.has('addons_total')) {
    db.exec('ALTER TABLE orders ADD COLUMN addons_total INTEGER NOT NULL DEFAULT 0;');
  }
  if (!names.has('addons_json')) {
    db.exec("ALTER TABLE orders ADD COLUMN addons_json TEXT NOT NULL DEFAULT '[]';");
  }
}

function seedAndMigrateCatalog(): void {
  ensureOrderAddonColumns();
  const now = new Date().toISOString();

  // Remove any legacy bundle rows or legacy placeholder services from earlier seed
  const legacyPlaceholderIds = [
    'shoes-fast-clean',
    'shoes-deep-clean',
    'shoes-unyellowing',
    'bag-regular-care',
    'bag-deep-clean',
    'hat-shape-clean',
    'helmet-hygiene',
    'helmet-deep-detail',
    'bundle-campus-duo',
    'bundle-daily-trio',
    'bundle-student-group',
  ];
  db.prepare("DELETE FROM services WHERE category = 'bundle' OR is_bundle = 1").run();
  const deleteLegacy = db.prepare('DELETE FROM services WHERE id = ?');
  for (const legacyId of legacyPlaceholderIds) {
    deleteLegacy.run(legacyId);
  }

  // Ensure the 4 official main service rates are present if not yet seeded
  const baseCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM services').get() as { cnt: number };
  if (baseCountRow.cnt === 0) {
    const insertService = db.prepare(`
      INSERT INTO services (
        id, category, name, description, price, duration_label,
        is_placeholder_price, is_bundle, promo_badge, active, sort_order, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, 1, ?, ?)
    `);

    const officialServices: Array<[string, string, string, string, number, string, number, number]> = [
      [
        'shoes-cleaning',
        'shoes',
        'Shoes Cleaning (Sepatu)',
        'Standard main laundry cleaning for everyday shoes and sneakers.',
        35000,
        '2 Days',
        0,
        1,
      ],
      [
        'bag-cleaning',
        'bag',
        'Bag Cleaning (Tas)',
        'Standard main laundry cleaning for backpacks, tote bags, and everyday bags.',
        30000,
        '2 Days',
        0,
        2,
      ],
      [
        'hat-cleaning',
        'hat',
        'Hat Cleaning (Topi)',
        'Standard main laundry cleaning to maintain the freshness and shape of hats.',
        15000,
        '1-2 Days',
        0,
        3,
      ],
      [
        'helmet-cleaning',
        'helmet',
        'Helmet Cleaning (Helm)',
        'Standard main laundry cleaning and hygiene care for daily commuter helmets.',
        25000,
        '1-2 Days',
        0,
        4,
      ],
    ];

    for (const row of officialServices) {
      insertService.run(...row, now);
    }
  }

  // Seed Additional Price add-ons if empty
  const addonCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM service_addons').get() as { cnt: number };
  if (addonCountRow.cnt === 0) {
    const insertAddon = db.prepare(`
      INSERT INTO service_addons (id, category, name, price, active, sort_order, updated_at)
      VALUES (?, ?, ?, ?, 1, ?, ?)
    `);

    const officialAddons: Array<[string, string, string, number, number]> = [
      // Sepatu
      ['shoes-deep-cleaning', 'shoes', 'Deep Cleaning', 10000, 1],
      ['shoes-suede-nubuck', 'shoes', 'Suede / Nubuck Care', 15000, 2],
      ['shoes-sole-whitening', 'shoes', 'Sole Whitening', 15000, 3],
      ['shoes-deodorizing', 'shoes', 'Deodorizing', 5000, 4],
      ['shoes-water-repellent', 'shoes', 'Water Repellent', 10000, 5],
      // Tas
      ['bag-leather-care', 'bag', 'Leather Care', 10000, 6],
      ['bag-suede-nubuck', 'bag', 'Suede / Nubuck Care', 15000, 7],
      ['bag-deodorizing', 'bag', 'Deodorizing', 5000, 8],
      ['bag-water-repellent', 'bag', 'Water Repellent', 10000, 9],
      // Topi
      ['hat-deep-cleaning', 'hat', 'Deep Cleaning', 10000, 10],
      ['hat-deodorizing', 'hat', 'Deodorizing', 5000, 11],
      // Helm
      ['helmet-interior-sanitizing', 'helmet', 'Interior Sanitizing', 5000, 12],
      ['helmet-deodorizing', 'helmet', 'Deodorizing', 5000, 13],
    ];

    for (const row of officialAddons) {
      insertAddon.run(...row, now);
    }
  }

  const defaultSettings: Record<string, string> = {
    whatsapp_business_number: '6281200000000',
    instagram_handle: '@purefact.care',
    operating_hours: 'Mon - Sat · 09:00 - 19:00 WIB (Placeholder Schedule)',
    business_address: 'FEB UI Campus Area, Universitas Indonesia, Depok (Placeholder Drop-off Point)',
    promo_notice: 'FEB UI Campus Care · Specialized cleaning for Shoes, Bags, Hats & Helmets + Loyalty Points.',
    is_placeholder_contact: 'true',
  };

  const insertSetting = db.prepare(`
    INSERT OR IGNORE INTO business_settings (key, value) VALUES (?, ?)
  `);
  for (const [key, value] of Object.entries(defaultSettings)) {
    insertSetting.run(key, value);
  }

  // Update old bundle promo_notice if still set to the previous seed value
  db.prepare(`
    UPDATE business_settings
    SET value = ?
    WHERE key = 'promo_notice' AND value LIKE '%Bundle 2+%'
  `).run(defaultSettings.promo_notice);

  db.prepare(`
    UPDATE business_settings
    SET value = '@purefact.care'
    WHERE key = 'instagram_handle' AND value = '@purefact.ui'
  `).run();
}

seedAndMigrateCatalog();

export function normalizeIndonesianPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

export function getPublicSettings(): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM business_settings').all() as Array<{ key: string; value: string }>;
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return map;
}
