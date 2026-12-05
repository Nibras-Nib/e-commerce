import type { JSX } from 'react';
import { Navigate, createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { AdminLayout } from '@/components/layout/admin-layout';
import { StorefrontLayout } from '@/components/layout/storefront-layout';
import { RequireAdmin } from '@/features/admin/require-admin';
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
import { AdminOrderDetailPage } from '@/pages/admin/admin-order-detail-page';
import { AdminOrdersPage } from '@/pages/admin/admin-orders-page';
import { AdminProductEditPage } from '@/pages/admin/admin-product-edit-page';
import { AdminProductNewPage } from '@/pages/admin/admin-product-new-page';
import { AdminProductsPage } from '@/pages/admin/admin-products-page';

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
  {
    // The admin area has its own shell. RequireAdmin is display only; the API enforces the role.
    path: '/admin',
    element: (
      <RequireAdmin>
        <AdminLayout />
      </RequireAdmin>
    ),
    children: [
      { index: true, element: <Navigate to="orders" replace /> },
      { path: 'orders', Component: AdminOrdersPage },
      { path: 'orders/:orderNumber', Component: AdminOrderDetailPage },
      { path: 'products', Component: AdminProductsPage },
      { path: 'products/new', Component: AdminProductNewPage },
      { path: 'products/:id', Component: AdminProductEditPage },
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
