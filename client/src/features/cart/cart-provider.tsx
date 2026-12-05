import type { Cart } from '@ecommerce/shared';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { JSX, ReactNode } from 'react';

import { useAuth } from '@/features/auth/use-auth';
import { ApiRequestError } from '@/lib/api-client';

import { addCartItem, getCart, removeCartItem, updateCartItem } from './cart-api';
import type { CartContextValue, CartLoadStatus } from './cart-context';
import { CartContext } from './cart-context';

const EMPTY_CART: Cart = {
  items: [],
  itemCount: 0,
  subtotalCents: 0,
  shippingCents: 0,
  totalCents: 0,
  canCheckout: false,
};

type CartProviderProps = { children: ReactNode };

function loadErrorMessage(error: unknown): string {
  return error instanceof ApiRequestError
    ? error.message
    : 'We could not load your cart. Check your connection and try again.';
}

/**
 * Holds the server cart for the whole app. It reloads whenever the signed-in user changes:
 * logging in merges the guest cart on the server, and logging out leaves a fresh guest cart.
 * Updates wait for the server (no optimistic changes), and only the newest response is applied.
 */
export function CartProvider({ children }: CartProviderProps): JSX.Element {
  const { user, status: authStatus } = useAuth();
  const [cart, setCart] = useState<Cart>(EMPTY_CART);
  const [status, setStatus] = useState<CartLoadStatus>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const latestRequest = useRef(0);

  /** Runs a request; its cart is applied only if no newer request started meanwhile. */
  const run = useCallback(async (request: () => Promise<Cart>): Promise<void> => {
    const id = ++latestRequest.current;
    const next = await request();
    if (id !== latestRequest.current) return;
    setCart(next);
    setStatus('ready');
    setErrorMessage(null);
  }, []);

  /** Reloads the cart from an event handler, e.g. after an order is placed. */
  const refresh = useCallback(async (): Promise<void> => {
    const id = ++latestRequest.current;
    try {
      const next = await getCart();
      if (id !== latestRequest.current) return;
      setCart(next);
      setStatus('ready');
      setErrorMessage(null);
    } catch (error) {
      if (id !== latestRequest.current) return;
      setStatus('error');
      setErrorMessage(loadErrorMessage(error));
    }
  }, []);

  // undefined while auth is still loading, so the cart loads once, for the right owner.
  const ownerKey = authStatus === 'loading' ? undefined : (user?.id ?? 'guest');

  useEffect(() => {
    if (ownerKey === undefined) return;
    const controller = new AbortController();
    const id = ++latestRequest.current;

    async function loadForOwner(): Promise<void> {
      try {
        const next = await getCart(controller.signal);
        if (id !== latestRequest.current) return;
        setCart(next);
        setStatus('ready');
        setErrorMessage(null);
      } catch (error) {
        if (controller.signal.aborted || id !== latestRequest.current) return;
        setStatus('error');
        setErrorMessage(loadErrorMessage(error));
      }
    }

    void loadForOwner();
    return () => controller.abort();
  }, [ownerKey]);

  const add = useCallback(
    (variantId: string, quantity = 1) => run(() => addCartItem({ variantId, quantity })),
    [run],
  );
  const setQuantity = useCallback(
    (itemId: string, quantity: number) => run(() => updateCartItem(itemId, quantity)),
    [run],
  );
  const remove = useCallback((itemId: string) => run(() => removeCartItem(itemId)), [run]);

  const value = useMemo<CartContextValue>(
    () => ({ cart, status, errorMessage, add, setQuantity, remove, refresh }),
    [cart, status, errorMessage, add, setQuantity, remove, refresh],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
