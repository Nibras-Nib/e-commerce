import type { JSX } from 'react';

import { Button } from '@/components/ui/button';
import { categoryLabels } from '@/features/catalog/catalog-content';
import { CatalogEmptyState } from '@/features/catalog/catalog-empty-state';
import { CatalogPagination } from '@/features/catalog/catalog-pagination';
import { CategoryFilter, SortSelect } from '@/features/catalog/catalog-toolbar';
import { ProductGrid, ProductGridSkeleton } from '@/features/catalog/product-grid';
import { useCatalogQuery } from '@/features/catalog/use-catalog-query';
import { useProducts } from '@/features/catalog/use-products';

function pieceCount(total: number): string {
  return total === 1 ? '1 piece' : `${total} pieces`;
}

export function CatalogPage(): JSX.Element {
  const { query, setCategory, setSort, pageHref } = useCatalogQuery();
  const state = useProducts(query);
  const categoryLabel = query.category ? categoryLabels[query.category] : undefined;
  const heading = categoryLabel ?? 'All jewelry';

  return (
    <div className="mx-auto max-w-7xl px-4 pt-10 pb-20 sm:px-6 md:pt-14 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="flex items-baseline gap-4">
          <h1 className="font-heading text-4xl font-medium tracking-[-0.01em] md:text-5xl">
            {heading}
          </h1>
          <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
            {state.status === 'success' ? pieceCount(state.data.total) : ' '}
          </p>
        </div>
        <SortSelect value={query.sort} onChange={setSort} />
      </div>

      <CategoryFilter value={query.category} onChange={setCategory} />

      <section aria-label={`${heading} products`} className="mt-8 md:mt-10">
        {state.status === 'loading' && <ProductGridSkeleton count={8} />}

        {state.status === 'error' && (
          <div role="alert" className="flex flex-col items-center gap-5 py-24 text-center">
            <p className="max-w-md text-muted-foreground">{state.message}</p>
            <Button variant="outline" className="rounded-full" onClick={state.retry}>
              Try again
            </Button>
          </div>
        )}

        {state.status === 'success' &&
          (state.data.items.length > 0 ? (
            <ProductGrid products={state.data.items} />
          ) : (
            <CatalogEmptyState
              categoryLabel={categoryLabel}
              firstPageHref={state.data.total > 0 ? pageHref(1) : undefined}
            />
          ))}
      </section>

      {state.status === 'success' && state.data.items.length > 0 && (
        <CatalogPagination
          page={state.data.page}
          totalPages={Math.ceil(state.data.total / state.data.pageSize)}
          hrefFor={pageHref}
        />
      )}
    </div>
  );
}
