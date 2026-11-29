import type { JSX } from 'react';
import { Outlet, ScrollRestoration } from 'react-router';

import { Toaster } from '@/components/ui/sonner';

import { SiteFooter } from './site-footer';
import { SiteHeader } from './site-header';

export function StorefrontLayout(): JSX.Element {
  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#main"
        className="sr-only z-50 bg-background px-4 py-2 text-sm focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
      <Toaster position="top-center" />
      <ScrollRestoration />
    </div>
  );
}
