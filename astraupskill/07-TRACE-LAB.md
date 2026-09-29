# 07 — trace lab

Use this trace for a valid checkout with user 1, product 7, price 10.50, stock 4, and cart quantity 2. The HTTP request first enters Express JSON parsing. `requireAuth` reads `Authorization`, verifies the JWT, and queries the user. The order POST handler creates a synchronous `db.transaction` callback. Its first SQL statement joins cart_items to products for `req.user.id`; the row contains product id 7, quantity 2, and stock 4. `totalForCart` validates quantity and price, returning 21.

The callback executes `INSERT INTO orders (user_id,total,status)` with `(1,21,'confirmed')`, then inserts `(order_id,7,2,10.5)` into order_items. It executes `UPDATE products SET stock = stock - 2 WHERE id = 7 AND stock >= 2`. SQLite reports one changed row and the callback continues to `DELETE FROM cart_items WHERE user_id = 1`. The callback returns the order id; better-sqlite3 commits. Only after commit do the route’s SELECT statements load the order and its joined item for the response. The client receives 201 with `{...order, items}`.

Now change the cart quantity to 5 while stock remains 4. The same read occurs, `validateCartLine` throws `Insufficient stock for ...`, and no INSERT runs. The response is 400 and the cart remains. To test a later failure, use two lines and let the second conditional UPDATE report zero. The first INSERT and decrement were in the same transaction and are rolled back. Snapshot orders, order_items, products, and cart_items to observe that all four return to their before state.

Trace malformed input separately. POST cart with quantity `"2"`: the helper rejects it before product SQL and the route returns 400. PATCH with `Infinity` cannot be valid JSON, but a nonfinite JavaScript test value should still be rejected by the helper. Malformed JSON is handled by Express’s parser before a route. These are different boundaries and deserve different assertions. Finally, remember that `seed.js` is a destructive script and that the default demo JWT secret is not a production authentication design.

## The transaction callback the trace walks

This is `server/src/services/checkout.js:10`. Follow the conditional `UPDATE ... AND stock >= ?` and the `changed.changes !== 1` throw: that is the line that turns an oversold cart into a rollback rather than a negative stock value.

```js
export function checkout(database, userId) {
  const createOrder = database.transaction((ownerId) => {
    const cartItems = database.prepare(
      `SELECT ci.id, ci.product_id, ci.quantity, p.price, p.name, p.stock
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       WHERE ci.user_id = ?
       ORDER BY ci.id`
    ).all(ownerId);

    if (cartItems.length === 0) {
      throw new CartValidationError('Cart is empty');
    }

    const total = totalForCart(cartItems);
    const order = database.prepare(
      'INSERT INTO orders (user_id, total, status) VALUES (?, ?, ?)'
    ).run(ownerId, total, 'confirmed');
    const insertItem = database.prepare(
      'INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)'
    );
    const updateStock = database.prepare(
      'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?'
    );

    for (const item of cartItems) {
      insertItem.run(order.lastInsertRowid, item.product_id, item.quantity, item.price);
      const changed = updateStock.run(item.quantity, item.product_id, item.quantity);
      if (changed.changes !== 1) {
        throw new InsufficientStockError(`Insufficient stock for ${item.name}`);
      }
    }

    database.prepare('DELETE FROM cart_items WHERE user_id = ?').run(ownerId);
    return order.lastInsertRowid;
  });

  // better-sqlite3's immediate mode acquires the write lock before the cart
  // snapshot, preventing a second checkout from observing stale stock.
  return createOrder.immediate(userId);
}
```

## Alternate branch: accumulated cart quantity

POST is not just an insert. If a row already exists, the handler first reads its quantity and compares the sum with product stock. With stock 5, existing quantity 3, and requested quantity 2, the result is exactly 5 and the update is valid. A further quantity 1 is rejected. PATCH differs because it replaces the row quantity, so stock 5 permits setting 2 even if the old value was 4. This difference belongs in tests: POST tests accumulation, PATCH tests replacement, and checkout tests persisted-row revalidation.

The trace also explains why ownership is attached to every cart mutation. The user id is supplied as a bound parameter in SELECT, UPDATE, INSERT, and DELETE. The route never accepts a user id from the body. A future administrative cart tool would need a separate authorization policy and should not reuse these customer handlers by quietly adding an unchecked parameter.
