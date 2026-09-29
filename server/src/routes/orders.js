import { Router } from 'express';
import db from '../db/connection.js';
import { requireAuth } from '../middleware/auth.js';
import { checkout } from '../services/checkout.js';

export function createOrderRouter(database = db, authMiddleware = requireAuth) {
  const router = Router();
  router.use(authMiddleware);

  // POST /api/orders — checkout (convert cart to order)
  router.post('/', (req, res, next) => {
    let orderId;
    try {
      orderId = checkout(database, req.user.id);
    } catch (error) {
      if (error?.status) return res.status(error.status).json({ error: error.message });
      return next(error);
    }
    const order = database.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    const items = database
      .prepare(
        `SELECT oi.*, p.name, p.image_url FROM order_items oi
     JOIN products p ON p.id = oi.product_id WHERE oi.order_id = ?`,
      )
      .all(orderId);

    res.status(201).json({ ...order, items });
  });

  // GET /api/orders — order history
  router.get('/', (req, res) => {
    const orders = database
      .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.user.id);

    const ordersWithItems = orders.map((order) => {
      const items = database
        .prepare(
          `SELECT oi.*, p.name, p.image_url FROM order_items oi
       JOIN products p ON p.id = oi.product_id WHERE oi.order_id = ?`,
        )
        .all(order.id);
      return { ...order, items };
    });

    res.json(ordersWithItems);
  });

  return router;
}

export default createOrderRouter();
