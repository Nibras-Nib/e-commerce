import { useState } from 'react';
import type { FormEvent, JSX } from 'react';
import { adminProductListQuerySchema } from '@ecommerce/shared';
import type { AdminProductListQueryInput, AdminProductState } from '@ecommerce/shared';
import { Plus, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';

import { TablePager } from '@/components/admin/table-pager';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ProductsTable } from '@/features/admin-products/products-table';
import { useAdminProducts, useCategoryOptions } from '@/features/admin-products/use-admin-products';
import { cn } from '@/lib/utils';

const STATES: { id: AdminProductState; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'In store' },
  { id: 'archived', label: 'Hidden' },
];

const ALL_CATEGORIES = 'all';

function readQuery(params: URLSearchParams): AdminProductListQueryInput {
  const parsed = adminProductListQuerySchema.safeParse(Object.fromEntries(params));
  return parsed.success ? parsed.data : {};
}

export function AdminProductsPage(): JSX.Element {
  const [params, setParams] = useSearchParams();
  const query = readQuery(params);
  const products = useAdminProducts(query);
  const categories = useCategoryOptions();
  const [text, setText] = useState(query.q ?? '');

  function update(next: AdminProductListQueryInput): void {
    const search = new URLSearchParams();
    if (next.q) search.set('q', next.q);
    if (next.categoryId) search.set('categoryId', next.categoryId);
    if (next.state && next.state !== 'all') search.set('state', next.state);
    if (next.page !== undefined && Number(next.page) > 1) search.set('page', String(next.page));
    setParams(search);
  }

  function handleSearch(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    update({ ...query, q: text.trim(), page: 1 });
  }

  const filtered = Boolean(query.q || query.categoryId || (query.state && query.state !== 'all'));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl">Products</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Everything in the catalog, hidden pieces included, with exact stock.
          </p>
        </div>
        <Button asChild>
          <Link to="/admin/products/new">
            <Plus aria-hidden="true" />
            New product
          </Link>
        </Button>
      </header>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div role="tablist" aria-label="Visibility" className="flex gap-1">
            {STATES.map((state) => {
              const selected = (query.state ?? 'all') === state.id;
              return (
                <button
                  key={state.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => update({ ...query, state: state.id, page: 1 })}
                  className={cn(
                    'rounded-full border px-3 py-1 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    selected
                      ? 'border-velvet bg-velvet text-gold-soft'
                      : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground',
                  )}
                >
                  {state.label}
                </button>
              );
            })}
          </div>
          <Select
            value={query.categoryId ?? ALL_CATEGORIES}
            onValueChange={(value) =>
              update({
                ...query,
                categoryId: value === ALL_CATEGORIES ? undefined : value,
                page: 1,
              })
            }
          >
            <SelectTrigger className="h-9 w-48" aria-label="Category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_CATEGORIES}>All categories</SelectItem>
              {categories.status === 'success'
                ? categories.data.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))
                : null}
            </SelectContent>
          </Select>
        </div>
        <form role="search" onSubmit={handleSearch} className="flex w-full gap-2 lg:w-80">
          <label htmlFor="product-search" className="sr-only">
            Search products
          </label>
          <Input
            id="product-search"
            type="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Name, slug or SKU"
            className="h-9"
          />
          <Button type="submit" variant="outline" size="icon" aria-label="Search">
            <Search aria-hidden="true" />
          </Button>
        </form>
      </div>

      {products.status === 'loading' ? (
        <div aria-busy="true" className="flex flex-col gap-2">
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      ) : null}

      {products.status === 'error' ? (
        <div role="alert" className="rounded-lg border p-6 text-sm">
          <p>{products.error.message}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={products.reload}>
            Try again
          </Button>
        </div>
      ) : null}

      {products.status === 'success' ? (
        products.data.items.length === 0 ? (
          <div className="rounded-lg border border-dashed p-10 text-center text-sm">
            <p className="font-medium">{filtered ? 'No products match.' : 'No products yet.'}</p>
            {filtered ? (
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setText('');
                  update({});
                }}
              >
                Clear filters
              </Button>
            ) : (
              <Button asChild size="sm" className="mt-4">
                <Link to="/admin/products/new">Create the first product</Link>
              </Button>
            )}
          </div>
        ) : (
          <div>
            <div className="rounded-lg border">
              <ProductsTable products={products.data.items} />
            </div>
            <TablePager
              page={products.data.page}
              pageSize={products.data.pageSize}
              total={products.data.total}
              onPageChange={(page) => update({ ...query, page })}
            />
          </div>
        )
      ) : null}
    </div>
  );
}
