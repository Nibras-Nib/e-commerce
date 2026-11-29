import type { JSX } from 'react';
import { Link } from 'react-router';

import { Skeleton } from '@/components/ui/skeleton';

import { ProductCard } from './product-card';
import { useProducts } from './use-products';

const FEATURED_COUNT = 8;
const FEATURED_QUERY = { pageSize: FEATURED_COUNT } as const;
const ITEM = 'w-[66%] shrink-0 snap-start sm:w-[40%] md:w-auto';

/** The newest pieces from the catalog. If they can't load, the section keeps its "Shop all" link. */
export function FeaturedProducts(): JSX.Element {
  const state = useProducts(FEATURED_QUERY);

  return (
    <section
      aria-labelledby="featured-heading"
      className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 md:pb-24 lg:px-8"
    >
      <div className="mb-8 flex items-baseline justify-between gap-4">
        <h2
          id="featured-heading"
          className="font-heading text-3xl font-medium tracking-[-0.01em] md:text-4xl"
        >
          Featured pieces
        </h2>
        <Link
          to="/products"
          className="shrink-0 text-sm underline decoration-gold-deep underline-offset-[6px] hover:decoration-2"
        >
          Shop all
        </Link>
      </div>
      {state.status !== 'error' && (
        <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-4">
          {state.status === 'loading'
            ? Array.from({ length: 4 }, (_, index) => (
                <li key={index} className={ITEM} aria-hidden="true">
                  <Skeleton className="aspect-[4/5] w-full rounded-none" />
                </li>
              ))
            : state.data.items.map((product) => (
                <li key={product.id} className={ITEM}>
                  <ProductCard product={product} />
                </li>
              ))}
        </ul>
      )}
    </section>
  );
}
