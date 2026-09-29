# 03 — worked change: from cart input to committed order

Before the change, POST `/api/cart` relied on coercive `Number(...)` checks and checkout read cart and stock before entering its write sequence. A request such as `{ "productId": "1", "quantity": "2" }` could pass even though the API meant JSON numbers; a fractional or hostile pre-existing row could reach checkout. The staged change introduces `server/src/services/cartValidation.js`. `positiveSafeInteger` accepts `2` and rejects strings, booleans, zero, fractions, non-finite values, and values above `Number.MAX_SAFE_INTEGER`. `validateCartLine` combines that rule with stock. `totalForCart` applies it to every persisted row.

The cart insertion context is the first handler in `routes/cart.js`:

```js
let parsedProductId;
let parsedQuantity;
try {
  parsedProductId = positiveSafeInteger(productId, 'productId');
  parsedQuantity = positiveSafeInteger(quantity, 'quantity');
} catch (error) {
  return res.status(400).json({ error: error.message });
}
```

The handler then checks the product and accumulated existing quantity before writing. PATCH follows the same boundary and checks the requested quantity against stock. The response query remains scoped to `req.user.id`.

Checkout’s insertion context is a transaction callback. It selects cart rows inside the callback, computes `totalForCart(cartItems)`, inserts the order and lines, and runs the conditional stock update. A zero `changes` count throws. The final cart delete is reached only after all lines pass. For example, stock 3 and cart quantity 2 creates one order, one line, stock 1, and an empty cart. Stock 1 and quantity 2 creates no order and leaves the cart and stock unchanged.

`createDatabase(path)` makes a temp SQLite file possible, and `index.js` separates app construction, schema initialization, and listening. The default executable still initializes and serves the demo database when started normally, while an import only constructs middleware. This is a bounded correctness repair: the schema, dollar-valued total contract, feature flag routes, demo JWT fallback, and payment boundary remain as they were. It does not claim a complete checkout system.

## Failure ordering review

The important review question is not whether a `try` block exists; it is which statements have run when an exception is raised. Input errors happen before any SQL. Product-not-found happens after one read but before a write. Checkout errors happen inside the transaction callback. The response lookup happens only after the callback returns. This ordering gives a reviewer a concrete table of outcomes: malformed cart input has no writes; insufficient cart stock has no writes; second-line checkout failure rolls back first-line writes; success commits all four table effects.

A future refactor should preserve the synchronous callback. Introducing an `await` into better-sqlite3’s transaction body would change the guarantee and requires a different database API. Similarly, moving the cart SELECT outside the callback would recreate the stale-read window this patch addresses. These are useful code-review traps to include in a regression checklist.
