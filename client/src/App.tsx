import type { JSX } from 'react';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { StorefrontLayout } from '@/components/layout/storefront-layout';
import { AuthProvider } from '@/features/auth/auth-provider';
import { CatalogPage } from '@/pages/catalog-page';
import { HomePage } from '@/pages/home-page';
import { LoginPage } from '@/pages/login-page';
import { NotFoundPage } from '@/pages/not-found-page';
import { SignupPage } from '@/pages/signup-page';

const router = createBrowserRouter([
  {
    path: '/',
    Component: StorefrontLayout,
    children: [
      { index: true, Component: HomePage },
      { path: 'products', Component: CatalogPage },
      { path: 'login', Component: LoginPage },
      { path: 'signup', Component: SignupPage },
      { path: '*', Component: NotFoundPage },
    ],
  },
]);

export default function App(): JSX.Element {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}
