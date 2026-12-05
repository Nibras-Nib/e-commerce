import { useContext } from 'react';

import type { CartContextValue } from './cart-context';
import { CartContext } from './cart-context';

/** The visitor's cart (guest or signed in), kept in sync with the server. */
export function useCart(): CartContextValue {
  const value = useContext(CartContext);
  if (!value) throw new Error('useCart must be used inside <CartProvider>');
  return value;
}
