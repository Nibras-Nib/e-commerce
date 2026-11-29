import type { Role } from '@ecommerce/shared';

declare module 'express-serve-static-core' {
  interface Request {
    /** Set by the request-id middleware on every request. */
    id: string;
    /** Set by requireAuth. Only id and role: everything else is loaded when needed. */
    user?: { id: string; role: Role };
  }
}

export {};
