import type { JSX } from 'react';
import { Link, useParams } from 'react-router';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { categoryLabels } from '@/features/catalog/catalog-content';
import { ProductGallery } from '@/features/catalog/product-gallery';
import { ProductNotFound } from '@/features/catalog/product-not-found';
import { ProductPurchase } from '@/features/catalog/product-purchase';
import { useProduct } from '@/features/catalog/use-product';
import { useCart } from '@/features/cart/use-cart';

const PAGE = 'mx-auto max-w-7xl px-4 pt-8 pb-20 sm:px-6 md:pt-12 lg:px-8';
const COLUMNS = 'grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14';

export function ProductDetailPage(): JSX.Element {
  const { slug = '' } = useParams();
  const state = useProduct(slug);
  const { add } = useCart();

  if (state.status === 'not-found') return <ProductNotFound />;

  if (state.status === 'error') {
    return (
      <div role="alert" className={`${PAGE} flex flex-col items-center gap-5 py-28 text-center`}>
        <p className="max-w-md text-muted-foreground">{state.message}</p>
        <Button variant="outline" className="rounded-full" onClick={state.retry}>
          Try again
        </Button>
      </div>
    );
  }

  if (state.status === 'loading') {
    return (
      <div className={PAGE} aria-busy="true">
        <div className={COLUMNS}>
          <Skeleton className="aspect-[4/5] w-full rounded-none" />
          <div className="flex flex-col gap-4 lg:pt-10">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-6 w-28" />
            <Skeleton className="mt-6 h-11 w-full rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  const { product } = state;
  const categoryLabel = categoryLabels[product.category];

  return (
    <div className={PAGE}>
      <div className={COLUMNS}>
        {/* Keyed by product, so moving to another piece starts from its first image. */}
        <ProductGallery key={product.id} images={product.images} />

        <div className="flex flex-col gap-6 lg:sticky lg:top-8 lg:self-start lg:pt-10">
          <nav aria-label="Breadcrumb">
            <Link
              to={`/products?category=${product.category}`}
              className="text-sm text-muted-foreground decoration-gold-deep underline-offset-[6px] hover:text-foreground hover:underline"
            >
              {categoryLabel}
            </Link>
          </nav>

          <h1 className="font-heading text-4xl leading-tight font-medium tracking-[-0.01em] md:text-5xl">
            {product.name}
          </h1>

          <ProductPurchase
            key={product.id}
            product={product}
            onAddToCart={(variantId) => add(variantId, 1)}
          />

          {product.description && (
            <section aria-labelledby="description-heading" className="border-t border-border pt-6">
              <h2 id="description-heading" className="mb-2 text-sm font-medium">
                Description
              </h2>
              <p className="max-w-prose leading-relaxed text-muted-foreground">
                {product.description}
              </p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
