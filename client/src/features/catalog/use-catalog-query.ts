import {
  categorySlugSchema,
  productSortSchema,
  PRODUCT_PAGE_SIZE_DEFAULT,
} from '@ecommerce/shared';
import type { CategorySlug, ProductListQuery, ProductSort } from '@ecommerce/shared';
import { useSearchParams } from 'react-router';

import { toProductListSearch } from './products-api';

type CatalogQueryState = {
  query: ProductListQuery;
  setCategory: (category: CategorySlug | undefined) => void;
  setSort: (sort: ProductSort) => void;
  /** Link target for a page, keeping the current category and sort. */
  pageHref: (page: number) => string;
};

/** Reads one field; an unknown or malformed value falls back to the default. */
function readPage(raw: string | null): number {
  const page = Number(raw);
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

/**
 * The catalog's filter, sort and page live in the URL (`?category=&sort=&page=`), so links
 * like the home tray's `/products?category=rings` work and every view is shareable.
 */
export function useCatalogQuery(): CatalogQueryState {
  const [searchParams, setSearchParams] = useSearchParams();

  const query: ProductListQuery = {
    category: categorySlugSchema.safeParse(searchParams.get('category')).data,
    sort: productSortSchema.safeParse(searchParams.get('sort')).data ?? 'newest',
    page: readPage(searchParams.get('page')),
    pageSize: PRODUCT_PAGE_SIZE_DEFAULT,
  };

  function navigate(next: Partial<ProductListQuery>): void {
    // A new filter or sort starts again from page 1.
    setSearchParams(toProductListSearch({ category: next.category, sort: next.sort, page: 1 }));
  }

  return {
    query,
    setCategory: (category) => navigate({ category, sort: query.sort }),
    setSort: (sort) => navigate({ category: query.category, sort }),
    pageHref: (page) => {
      const search = toProductListSearch({ category: query.category, sort: query.sort, page });
      return `/products${search.size > 0 ? `?${search.toString()}` : ''}`;
    },
  };
}
