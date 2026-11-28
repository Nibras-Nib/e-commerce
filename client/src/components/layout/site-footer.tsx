import type { JSX } from 'react';
import { Link } from 'react-router';

const FOOTER_LINKS = [
  { to: '/products', label: 'Shop all' },
  { to: '/products?category=rings', label: 'Rings' },
  { to: '/products?category=earrings', label: 'Earrings' },
  { to: '/products?category=necklaces', label: 'Necklaces' },
  { to: '/products?category=bracelets', label: 'Bracelets' },
  { to: '/products?category=belly-chains', label: 'Belly chains' },
  { to: '/products?category=anklets', label: 'Anklets' },
] as const;

export function SiteFooter(): JSX.Element {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-velvet-deep text-primary-foreground">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <Link
            to="/"
            className="font-heading text-xl font-medium tracking-[0.18em] text-gold-soft uppercase"
          >
            Jewelt
          </Link>
          <nav aria-label="Footer">
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-primary-foreground/75">
              {FOOTER_LINKS.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="hover:text-primary-foreground hover:underline hover:underline-offset-4"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="flex flex-col gap-2 border-t border-gold/20 pt-6 text-xs text-primary-foreground/60 sm:flex-row sm:justify-between">
          <p>Cash on delivery. Our team calls to confirm every order.</p>
          <p>© {year} JEWELT.shop</p>
        </div>
      </div>
    </footer>
  );
}
