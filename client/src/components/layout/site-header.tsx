import type { JSX } from 'react';
import { ShoppingBag } from 'lucide-react';
import { Link, NavLink } from 'react-router';

import { Button } from '@/components/ui/button';
import { AccountMenu } from '@/features/auth/account-menu';
import { cn } from '@/lib/utils';

export function SiteHeader(): JSX.Element {
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <NavLink
          to="/products"
          className={({ isActive }) =>
            cn(
              'flex-1 text-sm decoration-gold-deep underline-offset-[6px] hover:underline',
              isActive && 'underline',
            )
          }
        >
          Shop
        </NavLink>
        <Link to="/" className="font-heading text-2xl font-medium tracking-[0.18em] uppercase">
          Jewelt
        </Link>
        <div className="flex flex-1 items-center justify-end gap-2 sm:gap-4">
          <AccountMenu />
          <Button asChild variant="ghost" size="icon-lg">
            <Link to="/cart" aria-label="Cart">
              <ShoppingBag className="size-5" />
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
