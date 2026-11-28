import type { CategorySlug, ProductSummary } from '@ecommerce/shared';

// Static landing-page content until the catalog API exists (plans/landing-page.md).

export type CategoryTile = {
  slug: CategorySlug;
  label: string;
  imageUrl: string;
  imageAlt: string;
};

export const categories: CategoryTile[] = [
  {
    slug: 'rings',
    label: 'Rings',
    imageUrl: '/images/categories/rings.svg',
    imageAlt: 'A gold ring',
  },
  {
    slug: 'earrings',
    label: 'Earrings',
    imageUrl: '/images/categories/earrings.svg',
    imageAlt: 'A pair of gold hoop earrings',
  },
  {
    slug: 'necklaces',
    label: 'Necklaces',
    imageUrl: '/images/categories/necklaces.svg',
    imageAlt: 'A gold pendant necklace',
  },
  {
    slug: 'bracelets',
    label: 'Bracelets',
    imageUrl: '/images/categories/bracelets.svg',
    imageAlt: 'A gold bangle bracelet',
  },
  {
    slug: 'belly-chains',
    label: 'Belly chains',
    imageUrl: '/images/categories/belly-chains.svg',
    imageAlt: 'A fine gold belly chain with a drop',
  },
  {
    slug: 'anklets',
    label: 'Anklets',
    imageUrl: '/images/categories/anklets.svg',
    imageAlt: 'A beaded gold anklet',
  },
];

export const featuredProducts: ProductSummary[] = [
  {
    id: '0b6c3f0e-5d1a-4a3e-9a51-1f2d7c0a9e01',
    slug: 'stacking-ring',
    name: 'Thin Stacking Ring',
    category: 'rings',
    priceCents: 180000,
    imageUrl: '/images/products/stacking-ring.svg',
    imageAlt: 'Thin gold stacking ring',
  },
  {
    id: '0b6c3f0e-5d1a-4a3e-9a51-1f2d7c0a9e02',
    slug: 'small-hoops',
    name: 'Small Everyday Hoops',
    category: 'earrings',
    priceCents: 220000,
    imageUrl: '/images/products/small-hoops.svg',
    imageAlt: 'Pair of small gold hoop earrings',
  },
  {
    id: '0b6c3f0e-5d1a-4a3e-9a51-1f2d7c0a9e03',
    slug: 'pendant-necklace',
    name: 'Drop Pendant Necklace',
    category: 'necklaces',
    priceCents: 350000,
    imageUrl: '/images/products/pendant-necklace.svg',
    imageAlt: 'Gold necklace with a round drop pendant',
  },
  {
    id: '0b6c3f0e-5d1a-4a3e-9a51-1f2d7c0a9e04',
    slug: 'chain-bracelet',
    name: 'Fine Chain Bracelet',
    category: 'bracelets',
    priceCents: 240000,
    imageUrl: '/images/products/chain-bracelet.svg',
    imageAlt: 'Fine gold chain bracelet',
  },
  {
    id: '0b6c3f0e-5d1a-4a3e-9a51-1f2d7c0a9e05',
    slug: 'layered-belly-chain',
    name: 'Layered Belly Chain',
    category: 'belly-chains',
    priceCents: 290000,
    imageUrl: '/images/products/layered-belly-chain.svg',
    imageAlt: 'Layered gold belly chain with a small drop',
  },
  {
    id: '0b6c3f0e-5d1a-4a3e-9a51-1f2d7c0a9e06',
    slug: 'bead-anklet',
    name: 'Bead Anklet',
    category: 'anklets',
    priceCents: 160000,
    imageUrl: '/images/products/bead-anklet.svg',
    imageAlt: 'Gold anklet with small beads',
  },
  {
    id: '0b6c3f0e-5d1a-4a3e-9a51-1f2d7c0a9e07',
    slug: 'signet-ring',
    name: 'Oval Signet Ring',
    category: 'rings',
    priceCents: 320000,
    imageUrl: '/images/products/signet-ring.svg',
    imageAlt: 'Gold oval signet ring',
  },
  {
    id: '0b6c3f0e-5d1a-4a3e-9a51-1f2d7c0a9e08',
    slug: 'pearl-studs',
    name: 'Pearl Studs',
    category: 'earrings',
    priceCents: 190000,
    imageUrl: '/images/products/pearl-studs.svg',
    imageAlt: 'Pair of pearl stud earrings set in gold',
  },
];
