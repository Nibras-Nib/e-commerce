import type { JSX } from 'react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/button';

type CatalogEmptyStateProps = {
  /** "earrings" in "No earrings yet"; undefined when no category is chosen. */
  categoryLabel: string | undefined;
  /** Set when the page number is past the last page, rather than nothing matching. */
  firstPageHref?: string;
};

export function CatalogEmptyState({
  categoryLabel,
  firstPageHref,
}: CatalogEmptyStateProps): JSX.Element {
  if (firstPageHref) {
    return (
      <div className="flex flex-col items-center gap-5 py-24 text-center">
        <p className="font-heading text-2xl">This page is past the end of the list.</p>
        <Button asChild variant="outline" className="rounded-full">
          <Link to={firstPageHref}>Back to page 1</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-5 py-24 text-center">
      <p className="font-heading text-2xl">
        {categoryLabel ? `No ${categoryLabel.toLowerCase()} yet.` : 'No jewelry yet.'}
      </p>
      <p className="max-w-sm text-muted-foreground">Browse the rest of the collection instead.</p>
      <Button asChild className="rounded-full">
        <Link to="/products">Show all jewelry</Link>
      </Button>
    </div>
  );
}
