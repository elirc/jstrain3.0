# 06 — solutions and review

**1. Request trace.** `requireAuth` verifies the bearer token and sets `req.user`. The POST handler calls `positiveSafeInteger` for the numeric JSON values before the product query. `2` is accepted; the string `"2"`, fraction `1.5`, zero, and an unsafe integer receive 400. The product query then establishes existence and stock. An existing row takes the accumulated-quantity branch; otherwise the handler inserts. The final SELECT is filtered by the authenticated user.

**2. Accumulated stock.** In a temp fixture, insert user 1 and product 1 with stock 3, then POST quantity 2. The response is 200 and the database row is quantity 2. A second POST quantity 2 reads the existing row, sees `2 + 2 > 3`, returns 400, and performs no update. The expected matrix is: first cart count 1/quantity 2; second cart count 1/quantity 2; product stock 3. This exercises the real branch without claiming a separate process.

**3. Hostile legacy row.** Insert `cart_items(user_id, product_id, quantity) = (1, 1, -2)` directly, snapshot the four tables, and call checkout. `totalForCart` calls `validateCartLine`; `positiveSafeInteger(-2)` throws before the order INSERT. The route returns 400 and every snapshot equals its before copy. The lesson is why checkout revalidates persisted state rather than trusting the cart write route.

**4. Rollback.** Insert product A stock 5/quantity 2 and product B stock 1/quantity 2. totalForCart validates the entire cart before the first INSERT, so this case rejects during preflight. It does not prove rollback of earlier writes. The executable trigger case below uses two sellable lines and aborts only the second product’s line INSERT, after the first line and stock decrement have executed; that case proves SQLite restores prior writes. The expected result is no orders, no order_items, product A stock 5, product B stock 1, and both cart rows unchanged. A count-only assertion is insufficient; compare rows and quantities.

**5. Success.** With price 10.5, stock 4, and quantity 2, `totalForCart` returns 21. The transaction inserts total 21, inserts one item at price 10.5, decrements stock to 2, and deletes the user’s cart. After commit the response query finds one order and one item. The schema stores REAL dollars, so this solution preserves the existing contract; a cents migration would require a separate plan.

**6. Import safety.** The executed harness imports `createApp`, creates a disposable `database` with `createDatabase(tempPath)`, and calls `createApp({ initialize: false, database, authMiddleware: authAs(1) })`; it never invokes `listen`. The process guard in `index.js` still listens only when the file is executed directly. The connection module’s default database is a lazy proxy, so route imports do not create `server/data/store.db`; passing the factory result makes the test path explicit. `seed.js` is a destructive demo-data script and is never a fixture builder. A dynamic-import/JWT/listener exercise is a proposed extension, while the recorded evidence proves the direct production app seam and generic 500 middleware.

**7. Conditional update.** `changes === 1` means the product row still satisfied `stock >= quantity` and was decremented. Zero means stale or insufficient stock. Throwing inside the callback rolls back order, order_items, prior stock decrements, and cart deletion. It does not prove external payment rollback or cross-process behavior.

**8–9. Limits.** An idempotency key would need schema and API design; payment authorization needs a provider boundary. A malformed JSON test should assert Express’s 400 parser response, while an empty-cart test should assert the order route’s 400. Both are useful proposed additions and are not represented as passing evidence here.

**10. Review method.** The snapshot comparison should show the original cart and stock reads before the write sequence, while the current version nests them in `db.transaction`. The conditional update is a second line of defense after the application read. A cross-connection test would need two `createDatabase(tempPath)` handles, explicit transaction timing, and a deterministic contention mechanism. Because this handoff does not include that harness, the correct review result is “proposed,” not a fabricated pass.

When extending the code, keep validation errors distinguishable from SQL failures. A user entering a bad quantity should get a stable 400. A broken schema or unexpected driver exception returns the generic 500 response. Structured host logging is a proposed addition; the current middleware does not implement it. That distinction makes the API observable without exposing SQL internals.

## Complete executable production-handler fixture

This is the full current server/tests/cart-validation.test.mjs. It contains all imports, fixture setup, request adapters, assertions and teardown. Modify the existing test file when practicing; do not paste duplicate tests into it. The adapter invokes real Express router/app handlers with an injected actor. It does not exercise a network listener or JWT decoding. Only cart and order routes accept the injected database; other application routes retain their default connection.

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDatabase, initializeDatabase } from '../src/db/connection.js';
import { createCartRouter } from '../src/routes/cart.js';
import { createOrderRouter } from '../src/routes/orders.js';
import { createApp } from '../src/index.js';
import { positiveSafeInteger, validateCartLine, totalForCart } from '../src/services/cartValidation.js';

function fixture() {
  const directory = mkdtempSync(join(tmpdir(), 'jstrain3-real-'));
  const database = createDatabase(join(directory, 'store.sqlite'));
  initializeDatabase(database);
  database.exec(`
    INSERT INTO users (email, password_hash, name) VALUES
      ('one@example.test', 'hash', 'One'), ('two@example.test', 'hash', 'Two');
    INSERT INTO products (name, price, category, stock) VALUES
      ('Book', 10.5, 'books', 4), ('Pen', 2.25, 'stationery', 1);
  `);
  return { database, directory };
}

function dispose({ database, directory }) {
  database.close();
  rmSync(directory, { recursive: true, force: true });
}

function authAs(userId) {
  return (req, _res, next) => {
    req.user = { id: userId };
    next();
  };
}

function responseRecorder() {
  const headers = new Map();
  return {
    statusCode: 200,
    headersSent: false,
    finished: false,
    writableEnded: false,
    body: undefined,
    setHeader(name, value) { headers.set(name.toLowerCase(), value); },
    getHeader(name) { return headers.get(name.toLowerCase()); },
    removeHeader(name) { headers.delete(name.toLowerCase()); },
    get headers() { return Object.fromEntries(headers); },
    status(code) { this.statusCode = code; return this; },
    writeHead(code) { this.statusCode = code; this.headersSent = true; return this; },
    json(value) { this.body = value; this.headersSent = true; this.end(); return this; },
    end() { this.headersSent = true; this.finished = true; this.writableEnded = true; return this; },
  };
}

function request(router, { method, path, body, userId = 1 }) {
  const req = { method, url: path, originalUrl: path, headers: {}, body, user: { id: userId } };
  const res = responseRecorder();
  return new Promise((resolve) => {
    router.handle(req, res, (error) => resolve({ error, response: res }));
    if (res.headersSent) resolve({ response: res });
  });
}

function appRequest(app, { method, path, body, userId = 1 }) {
  const req = { method, url: path, originalUrl: path, headers: {}, body, user: { id: userId } };
  const res = responseRecorder();
  return new Promise((resolve) => {
    app.handle(req, res, (error) => resolve({ error, response: res }));
    if (res.headersSent) resolve({ response: res });
  });
}

test('typed cart quantities reject coercion, fractions, and unsafe values', () => {
  assert.equal(positiveSafeInteger(2, 'quantity'), 2);
  for (const value of [-1, 0, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '2', true, null]) {
    assert.throws(() => positiveSafeInteger(value, 'quantity'), /positive safe integer/);
  }
  assert.throws(() => validateCartLine(3, 2, 'Book'), /Insufficient stock/);
  assert.equal(totalForCart([{ quantity: 2, stock: 4, price: 10.5, name: 'Book' }]), 21);
});

test('cart PATCH invokes the real handler with a joined product stock and ownership scope', async () => {
  const state = fixture();
  try {
    const { database } = state;
    database.prepare('INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)').run(1, 1, 1);
    database.prepare('INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)').run(2, 1, 1);
    const ownId = database.prepare('SELECT id FROM cart_items WHERE user_id = 1').get().id;
    const foreignId = database.prepare('SELECT id FROM cart_items WHERE user_id = 2').get().id;
    const router = createCartRouter(database, authAs(1));
    const valid = await request(router, { method: 'PATCH', path: `/${ownId}`, body: { quantity: 3 } });
    assert.equal(valid.response.statusCode, 200);
    assert.equal(valid.response.body[0].quantity, 3);
    assert.equal(database.prepare('SELECT quantity FROM cart_items WHERE id = ?').get(ownId).quantity, 3);
    const overStock = await request(router, { method: 'PATCH', path: `/${ownId}`, body: { quantity: 5 } });
    assert.equal(overStock.response.statusCode, 400);
    assert.match(overStock.response.body.error, /Insufficient stock/);
    assert.equal(database.prepare('SELECT quantity FROM cart_items WHERE id = ?').get(ownId).quantity, 3);
    const foreign = await request(router, { method: 'PATCH', path: `/${foreignId}`, body: { quantity: 1 } });
    assert.equal(foreign.response.statusCode, 404);
    const malformed = await request(router, { method: 'PATCH', path: `/${ownId}`, body: { quantity: 1, productId: 1 } });
    assert.equal(malformed.response.statusCode, 400);
  } finally { dispose(state); }
});

test('cart POST rejects malformed bodies and protects accumulated quantity', async () => {
  const state = fixture();
  try {
    const { database } = state;
    const router = createCartRouter(database, authAs(1));
    const malformed = await request(router, { method: 'POST', path: '/', body: { productId: '1', quantity: 1 } });
    assert.equal(malformed.response.statusCode, 400);
    const unknown = await request(router, { method: 'POST', path: '/', body: { productId: 1, quantity: 1, admin: true } });
    assert.equal(unknown.response.statusCode, 400);
    const added = await request(router, { method: 'POST', path: '/', body: { productId: 1, quantity: 3 } });
    assert.equal(added.response.statusCode, 200);
    const tooMany = await request(router, { method: 'POST', path: '/', body: { productId: 1, quantity: 2 } });
    assert.equal(tooMany.response.statusCode, 400);
    assert.equal(database.prepare('SELECT quantity FROM cart_items WHERE user_id = 1 AND product_id = 1').get().quantity, 3);
  } finally { dispose(state); }
});

test('real checkout creates order, decrements stock, and clears the user cart', async () => {
  const state = fixture();
  try {
    const { database } = state;
    database.prepare('INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)').run(1, 1, 2);
    const router = createOrderRouter(database, authAs(1));
    const result = await request(router, { method: 'POST', path: '/', body: {} });
    assert.equal(result.response.statusCode, 201);
    assert.equal(result.response.body.total, 21);
    assert.equal(result.response.body.items.length, 1);
    assert.equal(database.prepare('SELECT stock FROM products WHERE id = 1').get().stock, 2);
    assert.equal(database.prepare('SELECT COUNT(*) AS count FROM cart_items WHERE user_id = 1').get().count, 0);
    assert.equal(database.prepare('SELECT COUNT(*) AS count FROM orders WHERE user_id = 1').get().count, 1);
    assert.equal(database.prepare('SELECT quantity FROM order_items WHERE order_id = ?').get(result.response.body.id).quantity, 2);
  } finally { dispose(state); }
});

test('legacy invalid quantity and insufficient stock leave every table unchanged', async () => {
  const state = fixture();
  try {
    const { database } = state;
    database.prepare('INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)').run(1, 1, -2);
    const router = createOrderRouter(database, authAs(1));
    const before = {
      cart: database.prepare('SELECT user_id, product_id, quantity FROM cart_items').all(),
      products: database.prepare('SELECT id, stock, price FROM products').all(),
      orders: database.prepare('SELECT id, total FROM orders').all(),
      lines: database.prepare('SELECT order_id, product_id, quantity FROM order_items').all(),
    };
    const invalid = await request(router, { method: 'POST', path: '/', body: {} });
    assert.equal(invalid.response.statusCode, 400);
    assert.deepEqual({
      cart: database.prepare('SELECT user_id, product_id, quantity FROM cart_items').all(),
      products: database.prepare('SELECT id, stock, price FROM products').all(),
      orders: database.prepare('SELECT id, total FROM orders').all(),
      lines: database.prepare('SELECT order_id, product_id, quantity FROM order_items').all(),
    }, before);
    database.prepare('UPDATE products SET price = 1e308 WHERE id = 1').run();
    database.prepare('UPDATE cart_items SET quantity = 2 WHERE user_id = 1').run();
    const beforeOverflow = {
      cart: database.prepare('SELECT user_id, product_id, quantity FROM cart_items').all(),
      products: database.prepare('SELECT id, stock, price FROM products').all(),
      orders: database.prepare('SELECT id, total FROM orders').all(),
      lines: database.prepare('SELECT order_id, product_id, quantity FROM order_items').all(),
    };
    const overflow = await request(router, { method: 'POST', path: '/', body: {} });
    assert.equal(overflow.response.statusCode, 400);
    assert.match(overflow.response.body.error, /Invalid total/);
    assert.deepEqual({
      cart: database.prepare('SELECT user_id, product_id, quantity FROM cart_items').all(),
      products: database.prepare('SELECT id, stock, price FROM products').all(),
      orders: database.prepare('SELECT id, total FROM orders').all(),
      lines: database.prepare('SELECT order_id, product_id, quantity FROM order_items').all(),
    }, beforeOverflow);

    database.prepare('UPDATE products SET price = 10.5 WHERE id = 1').run();
    database.prepare('UPDATE cart_items SET quantity = 5 WHERE user_id = 1').run();
    const stockBefore = database.prepare('SELECT id, stock, price FROM products').all();
    const insufficient = await request(router, { method: 'POST', path: '/', body: {} });
    assert.equal(insufficient.response.statusCode, 400);
    assert.match(insufficient.response.body.error, /Insufficient stock/);
    assert.equal(database.prepare('SELECT COUNT(*) AS count FROM orders').get().count, 0);
    assert.equal(database.prepare('SELECT COUNT(*) AS count FROM order_items').get().count, 0);
    assert.deepEqual(database.prepare('SELECT id, stock, price FROM products').all(), stockBefore);
    assert.equal(database.prepare('SELECT quantity FROM cart_items WHERE user_id = 1').get().quantity, 5);
  } finally { dispose(state); }
});

test('unknown persistence errors become safe 500 responses and roll back all checkout writes', async () => {
  const state = fixture();
  try {
    const { database } = state;
    database.prepare('INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)').run(1, 1, 1);
    database.prepare('INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)').run(1, 2, 1);
    database.exec(`CREATE TRIGGER fail_order_line AFTER INSERT ON order_items WHEN NEW.product_id = 2 BEGIN SELECT RAISE(ABORT, 'injected line failure'); END;`);
    const app = createApp({ initialize: false, database, authMiddleware: authAs(1) });
    const result = await appRequest(app, { method: 'POST', path: '/api/orders', body: {} });
    assert.equal(result.response.statusCode, 500);
    assert.deepEqual(result.response.body, { error: 'Request failed' });
    assert.equal(database.prepare('SELECT COUNT(*) AS count FROM orders').get().count, 0);
    assert.equal(database.prepare('SELECT COUNT(*) AS count FROM order_items').get().count, 0);
    assert.deepEqual(database.prepare('SELECT id, stock FROM products ORDER BY id').all(), [{ id: 1, stock: 4 }, { id: 2, stock: 1 }]);
    assert.deepEqual(database.prepare('SELECT product_id, quantity FROM cart_items WHERE user_id = 1 ORDER BY product_id').all(), [{ product_id: 1, quantity: 1 }, { product_id: 2, quantity: 1 }]);
  } finally { dispose(state); }
});
```
