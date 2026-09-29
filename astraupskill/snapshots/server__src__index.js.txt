import express from 'express';
import cors from 'cors';
import { initializeDatabase } from './db/connection.js';
import authRoutes from './routes/auth.js';
import flagRoutes from './routes/flags.js';
import experimentRoutes from './routes/experiments.js';
import productRoutes from './routes/products.js';
import cartRoutes from './routes/cart.js';
import orderRoutes from './routes/orders.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Initialize database tables
initializeDatabase();

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/flags', flagRoutes);
app.use('/api/experiments', experimentRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
