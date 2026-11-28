import type { JSX } from 'react';

import { CategoryTray } from '@/features/catalog/category-tray';
import { FeaturedProducts } from '@/features/catalog/featured-products';
import { Hero } from '@/features/home/hero';
import { OrderingSteps } from '@/features/home/ordering-steps';

export function HomePage(): JSX.Element {
  return (
    <>
      <Hero aside={<CategoryTray className="w-full lg:justify-self-end" />} />
      <FeaturedProducts />
      <OrderingSteps />
    </>
  );
}
