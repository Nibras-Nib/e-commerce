import type { JSX } from 'react';
import type { CategorySlug } from '@ecommerce/shared';

type CategoryIconProps = {
  slug: CategorySlug;
  className?: string;
};

// Gold line drawings of each category, sized to sit in a tray slot. Decorative: the slot's
// label names the category, so the SVG is hidden from assistive tech.
const PATHS: Record<CategorySlug, JSX.Element> = {
  rings: (
    <>
      <circle cx="60" cy="70" r="26" strokeWidth="6" />
      <circle cx="60" cy="38" r="7" strokeWidth="3" />
    </>
  ),
  earrings: (
    <>
      <path d="M40 34v12M80 34v12" strokeWidth="3" />
      <circle cx="40" cy="64" r="18" strokeWidth="5" />
      <circle cx="80" cy="64" r="18" strokeWidth="5" />
    </>
  ),
  necklaces: (
    <>
      <path d="M24 28Q60 98 96 28" strokeWidth="3" />
      <path d="M60 63v6" strokeWidth="2.5" />
      <circle cx="60" cy="76" r="7" strokeWidth="3.5" />
    </>
  ),
  bracelets: (
    <>
      <ellipse cx="60" cy="54" rx="34" ry="17" strokeWidth="5" />
      <ellipse cx="60" cy="72" rx="34" ry="17" strokeWidth="5" />
    </>
  ),
  bangles: (
    <>
      <ellipse cx="60" cy="60" rx="36" ry="22" strokeWidth="9" />
      <ellipse cx="60" cy="60" rx="36" ry="22" strokeWidth="1.5" transform="translate(0 -7)" />
    </>
  ),
  combos: (
    <>
      <path d="M22 26Q50 82 78 26" strokeWidth="2.5" />
      <circle cx="50" cy="60" r="5.5" strokeWidth="3" />
      <circle cx="84" cy="80" r="15" strokeWidth="5" />
      <circle cx="84" cy="61" r="4" strokeWidth="2.5" />
    </>
  ),
  'belly-chains': (
    <>
      <path d="M18 42Q60 72 102 42" strokeWidth="2.5" />
      <path d="M18 50Q60 94 102 50" strokeWidth="2.5" />
      <path d="M60 72v10" strokeWidth="2" />
      <circle cx="60" cy="87" r="5" strokeWidth="3" />
    </>
  ),
  anklets: (
    <>
      <path d="M22 56Q60 84 98 56" strokeWidth="2.5" />
      <circle cx="37.2" cy="65" r="4.5" strokeWidth="3" />
      <circle cx="52.4" cy="69.4" r="4.5" strokeWidth="3" />
      <circle cx="67.6" cy="69.4" r="4.5" strokeWidth="3" />
      <circle cx="82.8" cy="65" r="4.5" strokeWidth="3" />
    </>
  ),
};

export function CategoryIcon({ slug, className }: CategoryIconProps): JSX.Element {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {PATHS[slug]}
    </svg>
  );
}
