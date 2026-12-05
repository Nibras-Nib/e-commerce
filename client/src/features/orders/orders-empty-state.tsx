import type { JSX } from 'react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/button';

type OrdersEmptyStateProps = {
  /** Set when the page number is past the last page, rather than there being no orders. */
  firstPageHref?: string;
};

export function OrdersEmptyState({ firstPageHref }: OrdersEmptyStateProps): JSX.Element {
  if (firstPageHref) {
    return (
      <div className="flex flex-col items-center gap-5 py-24 text-center">
        <p className="font-heading text-2xl">This page is past the end of your orders.</p>
        <Button asChild variant="outline" className="rounded-full">
          <Link to={firstPageHref}>Back to page 1</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-5 py-24 text-center">
      <p className="font-heading text-3xl">You haven't placed an order yet.</p>
      <p className="max-w-sm text-muted-foreground">
        When you do, it will appear here so you can follow it to your door.
      </p>
      <Button asChild className="rounded-full">
        <Link to="/products">Browse jewelry</Link>
      </Button>
    </div>
  );
}
