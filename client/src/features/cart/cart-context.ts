import type { Cart } from '@ecommerce/shared';
import { createContext } from 'react';

export type CartLoadStatus = 'loading' | 'ready' | 'error';

export type CartContextValue = {
  /** The server's cart. Totals are the server's numbers; the client never computes them. */
  cart: Cart;
  status: CartLoadStatus;
  /** Set when status is 'error'. */
  errorMessage: string | null;
  /** The mutations reject with ApiRequestError (e.g. 409 OUT_OF_STOCK) for the caller to show. */
  add: (variantId: string, quantity?: number) => Promise<void>;
  setQuantity: (itemId: string, quantity: number) => Promise<void>;
  remove: (itemId: string) => Promise<void>;
  /** Reloads the cart, e.g. after an order is placed. */
  refresh: () => Promise<void>;
};

export const CartContext = createContext<CartContextValue | null>(null);
