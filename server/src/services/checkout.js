import { totalForCart, CartValidationError, InsufficientStockError } from './cartValidation.js';

/**
 * Convert one user's cart into an order atomically.
 *
 * Every read which decides whether a line can be sold is inside the same
 * immediate transaction as the order, stock, and cart writes. A malformed
 * legacy cart row therefore fails before any durable write can commit.
 */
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
