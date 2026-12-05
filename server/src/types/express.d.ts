import type { Role } from '@ecommerce/shared';

import type { CartOwner } from './cart-owner.js';

declare module 'express-serve-static-core' {
  interface Request {
    /** Set by the request-id middleware on every request. */
    id: string;
    /** Set by requireAuth. Only id and role: everything else is loaded when needed. */
    user?: { id: string; role: Role };
    /** Set by resolveCartOwner on cart and order routes; absent for a visitor with no cart yet. */
    cartOwner?: CartOwner;
  }
}

export {};
