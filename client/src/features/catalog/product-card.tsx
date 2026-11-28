import type { JSX } from 'react';
import type { ProductSummary } from '@ecommerce/shared';
import { Link } from 'react-router';

import { formatPrice } from '@/lib/format-price';
import { cn } from '@/lib/utils';

type ProductCardProps = {
  product: ProductSummary;
  className?: string;
};

export function ProductCard({ product, className }: ProductCardProps): JSX.Element {
  return (
    <article className={cn('group', className)}>
      <Link
        to={`/products/${product.slug}`}
        className="flex flex-col gap-3 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/60"
      >
        <div className="overflow-hidden bg-muted">
          <img
            src={product.imageUrl}
            alt={product.imageAlt}
            loading="lazy"
            className="aspect-[4/5] w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </div>
        <div className="flex flex-col gap-1">
          <h3 className="font-heading text-lg leading-snug font-medium group-hover:underline group-hover:decoration-gold-deep group-hover:underline-offset-4">
            {product.name}
          </h3>
          <p className="text-sm text-muted-foreground tabular-nums">
            {formatPrice(product.priceCents)}
          </p>
        </div>
      </Link>
    </article>
  );
}
