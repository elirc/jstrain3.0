import Database from 'better-sqlite3';
import bcrypt from 'bcrypt';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '..', '..', 'data', 'store.db');

// Ensure data directory exists
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

// Remove existing DB for clean seed
if (fs.existsSync(DB_PATH)) {
  fs.unlinkSync(DB_PATH);
}

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize schema
const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
db.exec(schema);

console.log('Seeding database...');

// ── Users ──────────────────────────────────────────────
const users = [
  { email: 'alice@example.com', password: 'password123', name: 'Alice Johnson', plan: 'premium', country: 'US' },
  { email: 'bob@example.com', password: 'password123', name: 'Bob Smith', plan: 'free', country: 'US' },
  { email: 'charlie@example.com', password: 'password123', name: 'Charlie Brown', plan: 'enterprise', country: 'UK' },
  { email: 'diana@example.com', password: 'password123', name: 'Diana Prince', plan: 'premium', country: 'CA' },
  { email: 'admin@example.com', password: 'admin123', name: 'Admin User', plan: 'enterprise', country: 'US' },
];

const insertUser = db.prepare(
  'INSERT INTO users (email, password_hash, name, plan, country) VALUES (?, ?, ?, ?, ?)'
);

for (const u of users) {
  const hash = bcrypt.hashSync(u.password, 10);
  insertUser.run(u.email, hash, u.name, u.plan, u.country);
}
console.log(`  Seeded ${users.length} users`);

// ── Products ───────────────────────────────────────────
const products = [
  // Electronics
  { name: 'Wireless Headphones', description: 'Premium noise-cancelling over-ear headphones with 30hr battery life.', price: 149.99, image_url: '', category: 'electronics', stock: 45 },
  { name: 'Mechanical Keyboard', description: 'Cherry MX Brown switches, RGB backlit, full-size layout.', price: 89.99, image_url: '', category: 'electronics', stock: 30 },
  { name: 'USB-C Hub', description: '7-in-1 adapter with HDMI, USB-A, SD card reader, and PD charging.', price: 39.99, image_url: '', category: 'electronics', stock: 100 },
  { name: '4K Webcam', description: 'Ultra HD webcam with autofocus and built-in microphone.', price: 79.99, image_url: '', category: 'electronics', stock: 25 },
  { name: 'Portable SSD 1TB', description: 'Blazing fast external storage with USB 3.2 Gen 2.', price: 109.99, image_url: '', category: 'electronics', stock: 60 },

  // Clothing
  { name: 'Classic T-Shirt', description: '100% organic cotton, available in multiple colors.', price: 24.99, image_url: '', category: 'clothing', stock: 200 },
  { name: 'Denim Jacket', description: 'Vintage-wash denim jacket, relaxed fit.', price: 69.99, image_url: '', category: 'clothing', stock: 40 },
  { name: 'Running Shoes', description: 'Lightweight mesh with responsive cushioning.', price: 119.99, image_url: '', category: 'clothing', stock: 55 },
  { name: 'Wool Beanie', description: 'Merino wool blend, warm and breathable.', price: 19.99, image_url: '', category: 'clothing', stock: 150 },
  { name: 'Canvas Backpack', description: 'Durable 20L daypack with laptop compartment.', price: 49.99, image_url: '', category: 'clothing', stock: 80 },

  // Home
  { name: 'Desk Lamp', description: 'Adjustable LED desk lamp with touch dimmer.', price: 34.99, image_url: '', category: 'home', stock: 70 },
  { name: 'Ceramic Mug Set', description: 'Set of 4 handcrafted ceramic mugs, 12oz each.', price: 29.99, image_url: '', category: 'home', stock: 90 },
  { name: 'Throw Blanket', description: 'Ultra-soft fleece blanket, 50x60 inches.', price: 39.99, image_url: '', category: 'home', stock: 65 },
  { name: 'Wall Clock', description: 'Minimalist wooden wall clock, silent movement.', price: 44.99, image_url: '', category: 'home', stock: 35 },
  { name: 'Plant Pot Trio', description: 'Set of 3 modern concrete planters in different sizes.', price: 27.99, image_url: '', category: 'home', stock: 120 },

  // Books
  { name: 'Designing Data-Intensive Applications', description: 'By Martin Kleppmann. The big ideas behind reliable, scalable systems.', price: 42.99, image_url: '', category: 'books', stock: 50 },
  { name: 'Clean Code', description: 'By Robert C. Martin. A handbook of agile software craftsmanship.', price: 36.99, image_url: '', category: 'books', stock: 40 },
  { name: 'The Pragmatic Programmer', description: 'By David Thomas & Andrew Hunt. Your journey to mastery.', price: 44.99, image_url: '', category: 'books', stock: 35 },
  { name: 'System Design Interview', description: 'By Alex Xu. An insider guide to system design interviews.', price: 34.99, image_url: '', category: 'books', stock: 75 },
  { name: 'JavaScript: The Good Parts', description: 'By Douglas Crockford. Unearthing the excellence in JavaScript.', price: 26.99, image_url: '', category: 'books', stock: 55 },
  { name: 'Refactoring', description: 'By Martin Fowler. Improving the design of existing code.', price: 49.99, image_url: '', category: 'books', stock: 30 },
];

const insertProduct = db.prepare(
  'INSERT INTO products (name, description, price, image_url, category, stock) VALUES (?, ?, ?, ?, ?, ?)'
);

for (const p of products) {
  insertProduct.run(p.name, p.description, p.price, p.image_url, p.category, p.stock);
}
console.log(`  Seeded ${products.length} products`);

// ── Feature Flags ──────────────────────────────────────
const flags = [
  { key: 'new-checkout-ui', name: 'New Checkout UI', description: 'Redesigned multi-step checkout flow', flag_type: 'rollout', enabled: 1, rollout_percentage: 10 },
  { key: 'recommendation-algo', name: 'Recommendation Algorithm', description: 'A/B test for product recommendation engine', flag_type: 'experiment', enabled: 1, rollout_percentage: 0 },
  { key: 'express-checkout', name: 'Express Checkout', description: 'One-click buy button — can be killed instantly', flag_type: 'boolean', enabled: 1, rollout_percentage: 0 },
  { key: 'new-search-ui', name: 'New Search UI', description: 'Redesigned filter sidebar with better UX', flag_type: 'experiment', enabled: 1, rollout_percentage: 0 },
  { key: 'promo-banner', name: 'Promo Banner', description: 'Show promotional banner to premium users in US', flag_type: 'targeted', enabled: 1, rollout_percentage: 0 },
  { key: 'dark-mode', name: 'Dark Mode', description: 'Toggle dark mode theme', flag_type: 'boolean', enabled: 0, rollout_percentage: 0 },
];

const insertFlag = db.prepare(
  'INSERT INTO flags (key, name, description, flag_type, enabled, rollout_percentage) VALUES (?, ?, ?, ?, ?, ?)'
);

for (const f of flags) {
  insertFlag.run(f.key, f.name, f.description, f.flag_type, f.enabled, f.rollout_percentage);
}
console.log(`  Seeded ${flags.length} feature flags`);

// ── Flag Rules ─────────────────────────────────────────
// Promo banner: only for premium users in US
const promoBannerFlag = db.prepare("SELECT id FROM flags WHERE key = 'promo-banner'").get();
const insertRule = db.prepare(
  'INSERT INTO flag_rules (flag_id, attribute, operator, value) VALUES (?, ?, ?, ?)'
);
insertRule.run(promoBannerFlag.id, 'plan', 'in', 'premium,enterprise');
insertRule.run(promoBannerFlag.id, 'country', 'eq', 'US');
console.log('  Seeded flag targeting rules');

// ── Experiments ────────────────────────────────────────
const insertExperiment = db.prepare(
  "INSERT INTO experiments (key, name, description, status) VALUES (?, ?, ?, ?)"
);
const insertVariant = db.prepare(
  'INSERT INTO experiment_variants (experiment_id, key, name, traffic_percentage) VALUES (?, ?, ?, ?)'
);

// Recommendation algo experiment
const recExp = insertExperiment.run('recommendation-algo', 'Recommendation Algorithm', 'Testing collaborative filtering vs trending vs control', 'running');
insertVariant.run(recExp.lastInsertRowid, 'control', 'Control (Same Category)', 34);
insertVariant.run(recExp.lastInsertRowid, 'collaborative', 'Collaborative Filtering', 33);
insertVariant.run(recExp.lastInsertRowid, 'trending', 'Trending Products', 33);

// New search UI experiment
const searchExp = insertExperiment.run('new-search-ui', 'New Search UI', 'Testing redesigned filter sidebar', 'running');
insertVariant.run(searchExp.lastInsertRowid, 'control', 'Classic Search', 50);
insertVariant.run(searchExp.lastInsertRowid, 'variant_a', 'New Sidebar Search', 50);

console.log('  Seeded 2 experiments with variants');

// ── Sample Experiment Events ───────────────────────────
const insertEvent = db.prepare(
  'INSERT INTO experiment_events (experiment_id, variant_id, user_id, event_type, metadata) VALUES (?, ?, ?, ?, ?)'
);
const insertAssignment = db.prepare(
  'INSERT INTO experiment_assignments (experiment_id, user_id, variant_id) VALUES (?, ?, ?)'
);

// Simulate some assignments and conversions for the recommendation experiment
const recVariants = db.prepare('SELECT * FROM experiment_variants WHERE experiment_id = ?').all(recExp.lastInsertRowid);

// Assign the 5 seed users to rec variants
for (let userId = 1; userId <= 5; userId++) {
  const variantIndex = userId % recVariants.length;
  const variant = recVariants[variantIndex];
  insertAssignment.run(recExp.lastInsertRowid, userId, variant.id);

  // Some users convert (click)
  if (userId <= 3) {
    insertEvent.run(recExp.lastInsertRowid, variant.id, userId, 'click', '{}');
  }
  if (userId <= 2) {
    insertEvent.run(recExp.lastInsertRowid, variant.id, userId, 'conversion', '{}');
  }
}
console.log('  Seeded sample experiment assignments and events');

// ── Audit Log Entries ──────────────────────────────────
const insertAudit = db.prepare(
  'INSERT INTO flag_audit_log (flag_id, action, changed_by, old_value, new_value) VALUES (?, ?, ?, ?, ?)'
);

const allFlags = db.prepare('SELECT * FROM flags').all();
for (const f of allFlags) {
  insertAudit.run(f.id, 'created', 'system', null, JSON.stringify({ key: f.key, enabled: f.enabled }));
}

// Simulate some flag changes
const checkoutFlag = db.prepare("SELECT id FROM flags WHERE key = 'new-checkout-ui'").get();
insertAudit.run(checkoutFlag.id, 'updated', 'admin', JSON.stringify({ rollout_percentage: 0 }), JSON.stringify({ rollout_percentage: 10 }));

const expressFlag = db.prepare("SELECT id FROM flags WHERE key = 'express-checkout'").get();
insertAudit.run(expressFlag.id, 'kill_switch_activated', 'admin', '0', '1');
insertAudit.run(expressFlag.id, 'kill_switch_deactivated', 'admin', '1', '0');

console.log('  Seeded audit log entries');

console.log('\nSeed complete! Demo accounts:');
console.log('  alice@example.com / password123 (premium, US)');
console.log('  bob@example.com / password123 (free, US)');
console.log('  charlie@example.com / password123 (enterprise, UK)');
console.log('  diana@example.com / password123 (premium, CA)');
console.log('  admin@example.com / admin123 (enterprise, US)');

db.close();
