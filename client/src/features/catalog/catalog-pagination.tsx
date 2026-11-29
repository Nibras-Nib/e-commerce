import type { JSX } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';

import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
} from '@/components/ui/pagination';
import { cn } from '@/lib/utils';

type CatalogPaginationProps = {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
};

/** Pages to show: the first, the last, and the current page with one neighbour each side. */
function visiblePages(page: number, totalPages: number): (number | 'gap')[] {
  const pages = new Set([1, totalPages, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);

  const result: (number | 'gap')[] = [];
  for (const [index, p] of sorted.entries()) {
    const previous = sorted[index - 1];
    if (previous !== undefined && p - previous > 1) result.push('gap');
    result.push(p);
  }
  return result;
}

const STEP_LINK =
  'inline-flex h-10 items-center gap-1 rounded-full px-3 text-sm outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/60';

export function CatalogPagination({
  page,
  totalPages,
  hrefFor,
}: CatalogPaginationProps): JSX.Element | null {
  if (totalPages <= 1) return null;

  return (
    <Pagination aria-label="Catalog pages" className="mt-14">
      <PaginationContent className="gap-1 sm:gap-2">
        <PaginationItem>
          {page > 1 ? (
            <Link to={hrefFor(page - 1)} className={STEP_LINK} rel="prev">
              <ChevronLeft aria-hidden="true" className="size-4" />
              Previous
            </Link>
          ) : (
            <span className={cn(STEP_LINK, 'pointer-events-none text-muted-foreground/50')}>
              <ChevronLeft aria-hidden="true" className="size-4" />
              Previous
            </span>
          )}
        </PaginationItem>

        {visiblePages(page, totalPages).map((item, index) =>
          item === 'gap' ? (
            <PaginationItem key={`gap-${index}`} className="hidden sm:block">
              <PaginationEllipsis />
            </PaginationItem>
          ) : (
            <PaginationItem key={item} className={item === page ? '' : 'hidden sm:block'}>
              <Link
                to={hrefFor(item)}
                aria-current={item === page ? 'page' : undefined}
                aria-label={`Page ${item}`}
                className={cn(
                  'inline-flex size-10 items-center justify-center rounded-full font-heading text-lg tabular-nums outline-none focus-visible:ring-3 focus-visible:ring-ring/60',
                  item === page
                    ? 'underline decoration-gold-deep decoration-2 underline-offset-[7px]'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {item}
              </Link>
            </PaginationItem>
          ),
        )}

        <PaginationItem>
          {page < totalPages ? (
            <Link to={hrefFor(page + 1)} className={STEP_LINK} rel="next">
              Next
              <ChevronRight aria-hidden="true" className="size-4" />
            </Link>
          ) : (
            <span className={cn(STEP_LINK, 'pointer-events-none text-muted-foreground/50')}>
              Next
              <ChevronRight aria-hidden="true" className="size-4" />
            </span>
          )}
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
