import { Router } from 'express';
import db from '../db/connection.js';
import { requireAuth } from '../middleware/auth.js';
import { positiveSafeInteger } from '../services/cartValidation.js';

function requestBody(body, allowedKeys) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  return Object.keys(body).every((key) => allowedKeys.includes(key));
}

function pathId(value, field) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    throw new Error(`${field} must be a positive safe integer`);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error(`${field} must be a positive safe integer`);
  return parsed;
}

export function createCartRouter(database = db, authMiddleware = requireAuth) {
  const router = Router();
  router.use(authMiddleware);

  // GET /api/cart — get current user's cart
  router.get('/', (req, res) => {
    const items = database
      .prepare(
        `SELECT ci.id, ci.quantity, p.id as product_id, p.name, p.price, p.image_url, p.stock
     FROM cart_items ci
     JOIN products p ON p.id = ci.product_id
     WHERE ci.user_id = ?`,
      )
      .all(req.user.id);
    res.json(items);
  });

  // POST /api/cart — add item to cart
  router.post('/', (req, res) => {
    if (!requestBody(req.body, ['productId', 'quantity']))
      return res.status(400).json({ error: 'Invalid request body' });
    const { productId, quantity = 1 } = req.body;

    let parsedProductId;
    let parsedQuantity;
    try {
      parsedProductId = positiveSafeInteger(productId, 'productId');
      parsedQuantity = positiveSafeInteger(quantity, 'quantity');
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }

    const product = database.prepare('SELECT * FROM products WHERE id = ?').get(parsedProductId);
    if (!product) return res.status(404).json({ error: 'Product not found' });

    const existing = database
      .prepare('SELECT * FROM cart_items WHERE user_id = ? AND product_id = ?')
      .get(req.user.id, parsedProductId);

    if (existing) {
      try {
        positiveSafeInteger(existing.quantity, 'quantity');
      } catch (error) {
        return res.status(400).json({ error: error.message });
      }
      const accumulatedQuantity = existing.quantity + parsedQuantity;
      if (!Number.isSafeInteger(accumulatedQuantity))
        return res.status(400).json({ error: 'quantity must be a positive safe integer' });
      if (accumulatedQuantity > product.stock) return res.status(400).json({ error: 'Insufficient stock' });
      database
        .prepare('UPDATE cart_items SET quantity = quantity + ? WHERE id = ?')
        .run(parsedQuantity, existing.id);
    } else {
      if (parsedQuantity > product.stock) return res.status(400).json({ error: 'Insufficient stock' });
      database
        .prepare('INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)')
        .run(req.user.id, parsedProductId, parsedQuantity);
    }

    const items = database
      .prepare(
        `SELECT ci.id, ci.quantity, p.id as product_id, p.name, p.price, p.image_url, p.stock
     FROM cart_items ci JOIN products p ON p.id = ci.product_id WHERE ci.user_id = ?`,
      )
      .all(req.user.id);
    res.json(items);
  });

  // PATCH /api/cart/:id — update quantity
  router.patch('/:id', (req, res) => {
    if (!requestBody(req.body, ['quantity']) || !Object.hasOwn(req.body, 'quantity'))
      return res.status(400).json({ error: 'Invalid request body' });
    const { quantity } = req.body;

    let parsedQuantity;
    try {
      parsedQuantity = positiveSafeInteger(quantity, 'quantity');
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }

    let itemId;
    try {
      itemId = pathId(req.params.id, 'id');
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }

    const item = database
      .prepare(
        `SELECT ci.*, p.stock, p.name
     FROM cart_items ci JOIN products p ON p.id = ci.product_id
     WHERE ci.id = ? AND ci.user_id = ?`,
      )
      .get(itemId, req.user.id);
    if (!item) return res.status(404).json({ error: 'Cart item not found' });

    if (parsedQuantity > item.stock)
      return res.status(400).json({ error: `Insufficient stock for ${item.name}` });
    database.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(parsedQuantity, item.id);

    const items = database
      .prepare(
        `SELECT ci.id, ci.quantity, p.id as product_id, p.name, p.price, p.image_url, p.stock
     FROM cart_items ci JOIN products p ON p.id = ci.product_id WHERE ci.user_id = ?`,
      )
      .all(req.user.id);
    res.json(items);
  });

  // DELETE /api/cart/:id — remove item from cart
  router.delete('/:id', (req, res) => {
    let itemId;
    try {
      itemId = pathId(req.params.id, 'id');
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
    const item = database
      .prepare('SELECT * FROM cart_items WHERE id = ? AND user_id = ?')
      .get(itemId, req.user.id);
    if (!item) return res.status(404).json({ error: 'Cart item not found' });

    database.prepare('DELETE FROM cart_items WHERE id = ?').run(item.id);

    const items = database
      .prepare(
        `SELECT ci.id, ci.quantity, p.id as product_id, p.name, p.price, p.image_url, p.stock
     FROM cart_items ci JOIN products p ON p.id = ci.product_id WHERE ci.user_id = ?`,
      )
      .all(req.user.id);
    res.json(items);
  });

  return router;
}

export default createCartRouter();
