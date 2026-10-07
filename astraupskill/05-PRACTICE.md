# 05 — practice exercises

1. Trace `POST /api/cart` for `{productId: 1, quantity: 2}`. Name the middleware, validation helper, product query, stock branch, write, and response query. Then predict the status for quantity `"2"`, `1.5`, `0`, and `Number.MAX_SAFE_INTEGER + 1`.

2. Build a temporary SQLite fixture with one user, one product at stock 3, and an empty cart. Call the real cart handler or an equivalent request. Add quantity 2, then attempt quantity 2 again. Assert the first succeeds and the second is 400 with one cart row still at quantity 2.

3. Seed a cart row with quantity `-2` using SQL. POST checkout and assert 400. Snapshot orders, order_items, products, and cart_items before and after; every snapshot must match.

4. Seed two cart lines, with the second exceeding available stock. Make the first have stock 5 and quantity 2; make the second have stock 1 and quantity 2. Checkout must fail. Assert no order, no order item, unchanged stock for both products, and both cart rows retained. Explain why this is a preflight rejection before the first write. Then use two sellable lines and an AFTER INSERT trigger that aborts only for the second product to demonstrate rollback after the first line and stock update.

5. Make a valid one-line cart with price 10.50, quantity 2, stock 4. Checkout and assert status 201, total 21, one order item, stock 2, and an empty cart. Verify the response is read after the transaction.

6. Import `createApp` in a test without starting `src/index.js` as a process. Use the actual `database` and `authMiddleware` injection seam from this project to call the app directly. Explain why the lazy connection proxy keeps imports side-effect free and why `seed.js` is unsuitable for a test. A real listener/JWT variant is a proposed extension and must be labeled as such.

7. Inspect the conditional decrement. Explain what `changes !== 1` means when another writer has consumed stock. Connect that exception to the transaction rollback and list the four durable tables involved.

8. Propose an idempotency key and payment authorization boundary for checkout. Mark both as proposed: this repository has no payment provider or order idempotency column.

9. Add a client test for an empty cart and a server test for malformed JSON. Keep them separate from the stock invariant and state exactly which layer each test proves.

## Two negative cases the delivered suite names but does not cover

VERIFICATION lists them as limits; they are your next two tests. Both go in `server/tests/cart-validation.test.mjs`, which already builds a temporary database and an app.

**Accumulated-total overflow.** Prices are REAL dollars (`products.price REAL`, `orders.total REAL`), so the total is a float, not an integer count of cents. `totalForCart` (`server/src/services/cartValidation.js:25-37`) rejects only a *non-finite* total. The existing suite already covers that case with `price = 1e308`. What it does not reject is a finite total too large to hold cents exactly. Price 9,007,199,255 × quantity 1,000,000 returns 9,007,199,255,000,000, which is above `Number.MAX_SAFE_INTEGER`, and no error is thrown (checked 2026-10-06 by calling `totalForCart` directly; that file has no imports, so plain `node` runs it). Decide on a business ceiling, for example "an order total must stay below $1,000,000". Enforce it in `totalForCart`, then write the test:

```js
test('checkout refuses a total above the business ceiling', () => {
  // arrange: one product priced 9_007_199_255 with stock 2_000_000; a cart line with quantity 1_000_000
  // act: POST /api/orders through createOrderRouter, as the existing tests do
  // assert: 400 with /Invalid total/, orders and order_items empty, stock and cart unchanged
});
```

**Forced zero-row conditional UPDATE.** The obvious arrangement does *not* reach the conditional write. Lowering stock before checkout is caught by the preflight: the cart `SELECT` inside the transaction (`checkout.js:12-18`) reads the new stock, and `totalForCart` → `validateCartLine` throws at `cartValidation.js:20` before any `INSERT`. To make `UPDATE … WHERE id = ? AND stock >= ?` (`checkout.js:31-33`) match zero rows, stock has to change *between* the line insert and the decrement. A trigger does that inside the same transaction, the same technique the suite already uses for `fail_order_line`:

```js
test('a zero-row stock update rolls back the whole checkout', async () => {
  // arrange: product 1 stock 5, cart quantity 5, then
  // database.exec("CREATE TRIGGER steal AFTER INSERT ON order_items BEGIN UPDATE products SET stock = 0 WHERE id = NEW.product_id; END;");
  // act: POST /api/orders through createOrderRouter
  // assert: 400 /Insufficient stock/, orders and order_items count 0, stock still 5, cart row still present
});
```

Both arrangements were run on 2026-10-06 against the real `checkout.js`, using Node's built-in `node:sqlite` behind a ten-line `transaction()` shim instead of better-sqlite3. Both end with the same rows. They differ in where the error is thrown: `cartValidation.js:20` for the preflight case and `checkout.js:39` for the trigger case. So assert the thrown location or the call path, not only the final state, or the test cannot tell which guard did the work.

Write the prediction for each before running; the second one is the proof that the conditional write, not the earlier read, is the guard.

## Review extension exercise

10. Read the original `server__src__routes__orders.js.txt` snapshot and compare it with the current route. Mark each moved line as read, validate, write, conditional write, or cleanup. Explain why the cart SELECT moved into the transaction and why the response SELECT stayed outside it. Then write a proposed cross-connection test using two temporary database connections. Do not call it passing until the fixture creates both connections and controls teardown.
