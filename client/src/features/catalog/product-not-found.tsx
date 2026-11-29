import type { JSX } from 'react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/button';

/** Shown for an unknown or archived product slug. */
export function ProductNotFound(): JSX.Element {
  return (
    <section className="mx-auto flex max-w-7xl flex-col items-center gap-5 px-4 py-28 text-center sm:px-6 lg:px-8">
      <h1 className="font-heading text-3xl font-medium md:text-4xl">
        We couldn&apos;t find that piece.
      </h1>
      <p className="max-w-md text-muted-foreground">
        It may have sold out for good, or the link has a typo.
      </p>
      <Button asChild size="lg" className="mt-2 rounded-full">
        <Link to="/products">Browse all jewelry</Link>
      </Button>
    </section>
  );
}
