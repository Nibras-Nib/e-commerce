import { loginBodySchema, signupBodySchema } from '@ecommerce/shared';
import { Router } from 'express';

import {
  loginHandler,
  logoutHandler,
  meHandler,
  signupHandler,
} from '../controllers/auth-controller.js';
import { authRateLimit } from '../middleware/rate-limit.js';
import { requireAuth } from '../middleware/require-auth.js';
import { validate } from '../middleware/validate.js';

/** Mounted at /api/v1/auth. */
export const authRouter = Router();

authRouter.post('/signup', authRateLimit, validate({ body: signupBodySchema }), signupHandler);
authRouter.post('/login', authRateLimit, validate({ body: loginBodySchema }), loginHandler);
authRouter.post('/logout', logoutHandler);
authRouter.get('/me', requireAuth, meHandler);
