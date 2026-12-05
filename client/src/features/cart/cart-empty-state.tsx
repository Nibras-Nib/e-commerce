import type { JSX } from 'react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/button';

export function CartEmptyState(): JSX.Element {
  return (
    <div className="flex flex-col items-center gap-5 py-24 text-center">
      <p className="font-heading text-3xl">Your cart is empty.</p>
      <p className="max-w-sm text-muted-foreground">
        Pick a piece and a size, and it will wait for you here.
      </p>
      <Button asChild className="rounded-full">
        <Link to="/products">Browse jewelry</Link>
      </Button>
    </div>
  );
}
