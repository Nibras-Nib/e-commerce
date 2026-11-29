import type { JSX } from 'react';
import type { CategorySlug, ProductSort } from '@ecommerce/shared';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

import { catalogCategories, categoryLabels } from './catalog-content';

const SORT_LABELS: Record<ProductSort, string> = {
  newest: 'Newest',
  'price-asc': 'Price: low to high',
  'price-desc': 'Price: high to low',
};

// Same soft light as the home page tray, so the filter reads as a strip of that velvet.
const VELVET_SHEEN = 'radial-gradient(140% 120% at 10% 0%, oklch(0.42 0.05 190), transparent 60%)';

type CategoryFilterProps = {
  value: CategorySlug | undefined;
  onChange: (category: CategorySlug | undefined) => void;
};

/** A velvet ribbon of categories; the chosen one sits recessed, like a piece in its slot. */
export function CategoryFilter({ value, onChange }: CategoryFilterProps): JSX.Element {
  const options: { slug: CategorySlug | undefined; label: string }[] = [
    { slug: undefined, label: 'All' },
    ...catalogCategories.map((slug) => ({ slug, label: categoryLabels[slug] })),
  ];

  return (
    <div
      role="group"
      aria-label="Filter by category"
      className="-mx-4 overflow-x-auto bg-velvet px-4 py-2 ring-1 ring-gold/30 sm:mx-0 sm:rounded-full sm:px-2"
      style={{ backgroundImage: VELVET_SHEEN }}
    >
      <ul className="flex w-max gap-1">
        {options.map((option) => {
          const isActive = option.slug === value;
          return (
            <li key={option.label}>
              <button
                type="button"
                aria-pressed={isActive}
                onClick={() => onChange(option.slug)}
                className={cn(
                  'rounded-full px-4 py-2 text-sm whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-gold-soft',
                  isActive
                    ? 'bg-velvet-deep text-gold shadow-[inset_0_4px_10px_oklch(0_0_0/0.45),inset_0_-1px_0_oklch(1_0_0/0.06)]'
                    : 'text-gold-soft/85 hover:bg-white/5 hover:text-gold-soft',
                )}
              >
                {option.label}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

type SortSelectProps = {
  value: ProductSort;
  onChange: (sort: ProductSort) => void;
};

function isProductSort(value: string): value is ProductSort {
  return value in SORT_LABELS;
}

export function SortSelect({ value, onChange }: SortSelectProps): JSX.Element {
  return (
    <div className="flex items-center gap-2">
      <span id="catalog-sort-label" className="text-sm text-muted-foreground">
        Sort
      </span>
      <Select
        value={value}
        onValueChange={(next) => {
          if (isProductSort(next)) onChange(next);
        }}
      >
        <SelectTrigger aria-labelledby="catalog-sort-label" className="min-w-44 bg-card">
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end">
          {Object.entries(SORT_LABELS).map(([sort, label]) => (
            <SelectItem key={sort} value={sort}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
