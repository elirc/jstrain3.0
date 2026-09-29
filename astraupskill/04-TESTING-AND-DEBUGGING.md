# 04 — testing and debugging

Use finite, source-local checks. From the project root run `npm test --prefix server` (or, from `server/`, `npm test`, which is `node --test tests/*.test.mjs`); the test imports the pure helper and creates a temporary SQLite file under `os.tmpdir()`. It checks ordinary numeric input, negative/fractional/non-finite/unsafe values, hostile persisted quantities, stock overflow, a valid total, and that the fixture file is independent. No test runs `seed.js`, starts `src/index.js`, or opens the canonical database path.

The focused file now tests the real route handlers without a listener or external auth provider. Its `fixture()` calls `mkdtempSync`, `createDatabase(join(directory, 'store.sqlite'))`, and `initializeDatabase(database)` before inserting users and products. Each router is built with `createCartRouter(database, authAs(1))` or `createOrderRouter(database, authAs(1))`; the injected middleware sets the same `req.user` shape as the real JWT middleware. The small `request()` adapter supplies Express’s method, URL, body, and response methods, then calls `router.handle`, so the assertions execute the production PATCH, POST, and checkout code. The unknown-error test builds `createApp({ initialize: false, database, authMiddleware: authAs(1) })` and sends `/api/orders` through the actual app error middleware. This is the executed seam, not a copied SQL implementation.

The relevant imports are:

```js
import { createDatabase, initializeDatabase } from '../src/db/connection.js';
import { createCartRouter } from '../src/routes/cart.js';
import { createOrderRouter } from '../src/routes/orders.js';
import { createApp } from '../src/index.js';
```

The test does not set `DB_PATH` because the connection module is lazy: importing routes constructs a proxy, and only production initialization or an actual default-database request opens the demo path. Passing a temporary database explicitly makes that guarantee visible and keeps the canonical file out of the fixture. A listener-based JWT test remains a proposed extension; it is not evidence recorded by this project.

For a checkout rollback test, snapshot `SELECT * FROM orders`, `order_items`, `products`, and `cart_items` for the fixture user. Insert a cart line whose quantity exceeds stock, POST `/api/orders`, assert 400 and an error containing `Insufficient stock`, then compare all four snapshots. To exercise rollback after writes, use two sellable products and a SQL trigger that aborts insertion of the second product’s order line; the transaction must remove the first inserted order line and restore the first stock update as well. This is stronger than checking only order count.

Debug in layers. `node --check src/routes/cart.js` catches syntax. The helper test catches input semantics. A temp HTTP test catches middleware and response status. An integration build catches client import errors. If a test unexpectedly creates `server/data/store.db`, stop and inspect whether a default connection was accessed instead of the injected temporary database; do not delete a shared database blindly. If a response includes SQLite text, verify the app error middleware and distinguish a deliberate 400 from an unexpected 500. The evidence for this slice records the finite checks actually run; proposed multi-process and payment tests stay labeled as limits.

## Evidence hygiene

Keep each command’s working directory and exit status beside its output. A blank log can still represent a successful syntax check, but it is weaker evidence than a JSON record containing the exact command and `exitCode: 0`. Never copy a passing summary from another project: the path, label, and project id must all identify `4c54d18d7d97`. Preserve failed or interrupted records so a reviewer can see what was actually rerun. For client verification, run the existing Vite build in `client/` and report its output separately from server tests.

A good rollback fixture is deliberately small. One user, two products, and two cart lines make the invariant visible. Capture rows ordered by primary key, because unordered SQL output makes a byte comparison noisy. Close the database and server in `finally`; if cleanup fails, use a unique temporary directory and record that fact rather than touching the canonical path. Tests should make no network request beyond the ephemeral local listener used by an HTTP fixture.

The corresponding focused harness is [cart-validation.test.mjs](../server/tests/cart-validation.test.mjs). It imports the validator, database factory, route factories, app factory, and production handlers directly. A future HTTP harness may use a real ephemeral listener and JWT, but that extension must be labeled proposed until it has explicit teardown and its own finite evidence record.

The trigger regression does not force the conditional stock UPDATE to return zero and does not coordinate competing processes. The preflight stock test and rollback-after-write test support different claims. In the latter, both cart rows and both original stocks are asserted after the app maps the driver failure to a generic 500. The actual client production build also passed; it checks bundling of the unchanged client, not browser checkout interactions.
