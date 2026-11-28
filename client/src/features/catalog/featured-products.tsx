import type { JSX } from 'react';
import { Link } from 'react-router';

import { featuredProducts } from './catalog-content';
import { ProductCard } from './product-card';

export function FeaturedProducts(): JSX.Element {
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
      <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-4">
        {featuredProducts.map((product) => (
          <li key={product.id} className="w-[66%] shrink-0 snap-start sm:w-[40%] md:w-auto">
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
    </section>
  );
}
