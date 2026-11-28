import type { JSX } from 'react';
import { Link } from 'react-router';

import { cn } from '@/lib/utils';

import { categories } from './catalog-content';
import { CategoryIcon } from './category-icon';

type CategoryTrayProps = {
  className?: string;
};

// Soft light falling across the velvet from the top left.
const VELVET_SHEEN = 'radial-gradient(120% 80% at 20% 0%, oklch(0.42 0.05 190), transparent 60%)';

// A jeweler's velvet display tray: one recessed slot per category, each a link into the catalog.
export function CategoryTray({ className }: CategoryTrayProps): JSX.Element {
  return (
    <nav
      aria-label="Shop by category"
      className={cn(
        'rounded-[1.75rem] bg-velvet p-3 shadow-[0_30px_60px_-30px_oklch(0.27_0.035_192/0.7)] ring-1 ring-gold/35 sm:p-4',
        className,
      )}
      style={{ backgroundImage: VELVET_SHEEN }}
    >
      <ul className="grid grid-cols-3 gap-2.5 sm:gap-3">
        {categories.map((category, index) => (
          <li key={category.slug}>
            <Link
              to={`/products?category=${category.slug}`}
              className="group flex aspect-[4/5] flex-col items-center justify-center gap-1 rounded-2xl bg-velvet-deep px-2 pt-2 pb-3 text-gold shadow-[inset_0_8px_16px_oklch(0_0_0/0.45),inset_0_-1px_0_oklch(1_0_0/0.06)] transition-colors outline-none hover:bg-[oklch(0.3_0.04_192)] focus-visible:ring-3 focus-visible:ring-gold-soft"
            >
              <span
                className="tray-piece block w-full max-w-32"
                style={{ animationDelay: `${150 + index * 90}ms` }}
              >
                <CategoryIcon
                  slug={category.slug}
                  className="w-full transition-transform duration-300 group-hover:-translate-y-1 motion-reduce:transition-none"
                />
              </span>
              <span className="text-xs text-gold-soft sm:text-sm">{category.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
