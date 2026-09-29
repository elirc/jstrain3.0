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

**Accumulated-total overflow.** Two cart lines whose quantities are each valid but whose product of price and quantity, summed, exceeds `Number.MAX_SAFE_INTEGER`. Skeleton:

```js
test('checkout refuses a cart whose total is not a safe integer', () => {
  // arrange: a product priced 9_007_199_254 (cents) and a cart line with quantity 1_000_000, plus a second line
  // act: totalForCart(lines)  -> expect it to throw or return a rejection, never a float
  // assert: the order table is empty and stock is unchanged
});
```

**Forced zero-row conditional UPDATE.** Make the `UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?` match no row (set stock below the quantity between the read and the write, using a second prepared statement inside the same test), and assert the checkout reports the conflict and rolls back the order row it already inserted. Skeleton:

```js
test('a zero-row stock update rolls back the whole checkout', () => {
  // arrange: seed product stock 5, cart quantity 5; then run UPDATE products SET stock = 4 WHERE id = ? before calling checkout
  // act: createOrder.immediate(userId)
  // assert: orders count is 0, cart_items unchanged, stock still 4
});
```

Write the prediction for each before running; the second one is the proof that the conditional write, not the earlier read, is the guard.

## Review extension exercise

10. Read the original `server__src__routes__orders.js.txt` snapshot and compare it with the current route. Mark each moved line as read, validate, write, conditional write, or cleanup. Explain why the cart SELECT moved into the transaction and why the response SELECT stayed outside it. Then write a proposed cross-connection test using two temporary database connections. Do not call it passing until the fixture creates both connections and controls teardown.
