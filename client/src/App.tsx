import type { JSX } from 'react';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { StorefrontLayout } from '@/components/layout/storefront-layout';
import { HomePage } from '@/pages/home-page';
import { NotFoundPage } from '@/pages/not-found-page';

const router = createBrowserRouter([
  {
    path: '/',
    Component: StorefrontLayout,
    children: [
      { index: true, Component: HomePage },
      { path: '*', Component: NotFoundPage },
    ],
  },
]);

export default function App(): JSX.Element {
  return <RouterProvider router={router} />;
}
