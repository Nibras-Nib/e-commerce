import type { JSX } from 'react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/button';

export function NotFoundPage(): JSX.Element {
  return (
    <section className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 py-24 text-center sm:px-6 lg:px-8">
      <h1 className="text-2xl font-medium">Coming soon</h1>
      <p className="max-w-md text-muted-foreground">
        This page isn&apos;t ready yet, or it doesn&apos;t exist. Head back home to keep browsing.
      </p>
      <Button asChild size="lg" className="mt-2">
        <Link to="/">Back to home</Link>
      </Button>
    </section>
  );
}
