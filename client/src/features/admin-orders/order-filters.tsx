import { useState } from 'react';
import type { FormEvent, JSX } from 'react';
import type { AdminOrderListQueryInput } from '@ecommerce/shared';
import { Search } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

import { ORDER_VIEWS, matchView } from './order-views';
import type { OrderView } from './order-views';

type OrderFiltersProps = {
  query: AdminOrderListQueryInput;
  onViewChange: (view: OrderView) => void;
  onSearch: (q: string) => void;
};

export function OrderFilters({ query, onViewChange, onSearch }: OrderFiltersProps): JSX.Element {
  const active = matchView(query);
  const [text, setText] = useState(query.q ?? '');

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    onSearch(text.trim());
  }

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div role="tablist" aria-label="Order views" className="flex flex-wrap gap-1">
        {ORDER_VIEWS.map((view) => {
          const selected = active?.id === view.id;
          return (
            <button
              key={view.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onViewChange(view)}
              className={cn(
                'rounded-full border px-3 py-1 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                selected
                  ? 'border-velvet bg-velvet text-gold-soft'
                  : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground',
              )}
            >
              {view.label}
            </button>
          );
        })}
      </div>
      <form role="search" onSubmit={handleSubmit} className="flex w-full gap-2 lg:w-80">
        <label htmlFor="order-search" className="sr-only">
          Search orders
        </label>
        <Input
          id="order-search"
          type="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Order number, phone or name"
          className="h-9"
        />
        <Button type="submit" variant="outline" size="icon" aria-label="Search">
          <Search aria-hidden="true" />
        </Button>
      </form>
    </div>
  );
}
