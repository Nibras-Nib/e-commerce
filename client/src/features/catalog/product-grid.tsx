import type { JSX } from 'react';
import type { ProductSummary } from '@ecommerce/shared';

import { Skeleton } from '@/components/ui/skeleton';

import { ProductCard } from './product-card';

const GRID = 'grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 lg:grid-cols-4';

export function ProductGrid({ products }: { products: ProductSummary[] }): JSX.Element {
  return (
    <ul className={GRID}>
      {products.map((product) => (
        <li key={product.id}>
          <ProductCard product={product} />
        </li>
      ))}
    </ul>
  );
}

/** Placeholder cards in the same shape, so the page doesn't jump when products arrive. */
export function ProductGridSkeleton({ count }: { count: number }): JSX.Element {
  return (
    <ul className={GRID} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <li key={index} className="flex flex-col gap-3">
          <Skeleton className="aspect-[4/5] w-full rounded-none" />
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-4 w-1/3" />
        </li>
      ))}
    </ul>
  );
}
