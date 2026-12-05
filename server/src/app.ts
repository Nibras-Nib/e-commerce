import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import type { Express } from 'express';
import helmet from 'helmet';

import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { requestId } from './middleware/request-id.js';
import { requireJson } from './middleware/require-json.js';
import { adminRouter } from './routes/admin-routes.js';
import { authRouter } from './routes/auth-routes.js';
import { cartRouter } from './routes/cart-routes.js';
import { orderRouter } from './routes/order-routes.js';
import { productRouter } from './routes/product-routes.js';

export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(requestId);
  app.use(helmet());
  // Only the known client origin(s), with credentials so the auth cookie is sent. Never `*`.
  app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
  app.use(requireJson);
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/products', productRouter);
  app.use('/api/v1/cart', cartRouter);
  app.use('/api/v1/orders', orderRouter);
  // Every route in here runs requireAuth + requireAdmin first.
  app.use('/api/v1/admin', adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
