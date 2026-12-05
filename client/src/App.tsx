import type { JSX } from 'react';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { StorefrontLayout } from '@/components/layout/storefront-layout';
import { AuthProvider } from '@/features/auth/auth-provider';
import { CartProvider } from '@/features/cart/cart-provider';
import { CartPage } from '@/pages/cart-page';
import { RequireSignedIn } from '@/features/orders/require-signed-in';
import { MyOrdersPage } from '@/pages/my-orders-page';
import { OrderDetailPage } from '@/pages/order-detail-page';
import { CatalogPage } from '@/pages/catalog-page';
import { HomePage } from '@/pages/home-page';
import { LoginPage } from '@/pages/login-page';
import { NotFoundPage } from '@/pages/not-found-page';
import { ProductDetailPage } from '@/pages/product-detail-page';
import { SignupPage } from '@/pages/signup-page';

const router = createBrowserRouter([
  {
    path: '/',
    Component: StorefrontLayout,
    children: [
      { index: true, Component: HomePage },
      { path: 'products', Component: CatalogPage },
      { path: 'products/:slug', Component: ProductDetailPage },
      { path: 'cart', Component: CartPage },
      {
        path: 'orders',
        element: (
          <RequireSignedIn>
            <MyOrdersPage />
          </RequireSignedIn>
        ),
      },
      {
        path: 'orders/:orderNumber',
        element: (
          <RequireSignedIn>
            <OrderDetailPage />
          </RequireSignedIn>
        ),
      },
      { path: 'login', Component: LoginPage },
      { path: 'signup', Component: SignupPage },
      { path: '*', Component: NotFoundPage },
    ],
  },
]);

export default function App(): JSX.Element {
  return (
    <AuthProvider>
      <CartProvider>
        <RouterProvider router={router} />
      </CartProvider>
    </AuthProvider>
  );
}
