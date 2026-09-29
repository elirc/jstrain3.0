import express from 'express';
import cors from 'cors';
import { fileURLToPath } from 'node:url';
import db, { initializeDatabase } from './db/connection.js';
import authRoutes from './routes/auth.js';
import flagRoutes from './routes/flags.js';
import experimentRoutes from './routes/experiments.js';
import productRoutes from './routes/products.js';
import { createCartRouter } from './routes/cart.js';
import { createOrderRouter } from './routes/orders.js';

export function createApp({ initialize = true, database = db, authMiddleware } = {}) {
  const app = express();
  app.use(cors());
  app.use(express.json());
  if (initialize) initializeDatabase(database);
  app.use('/api/auth', authRoutes);
  app.use('/api/flags', flagRoutes);
  app.use('/api/experiments', experimentRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/cart', createCartRouter(database, authMiddleware));
  app.use('/api/orders', createOrderRouter(database, authMiddleware));
  app.get('/api/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = Number.isInteger(error?.status) && error.status >= 400 && error.status < 500 ? error.status : 500;
    res.status(status).json({ error: status === 500 ? 'Request failed' : (error.message || 'Invalid request') });
  });
  return app;
}

// Importing the module constructs middleware only. Initialization belongs to the executable path.
export const app = createApp({ initialize: false });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const PORT = process.env.PORT || 3001;
  initializeDatabase();
  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
}
