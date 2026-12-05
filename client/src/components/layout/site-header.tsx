import type { JSX } from 'react';
import { ShoppingBag } from 'lucide-react';
import { Link, NavLink } from 'react-router';

import { Button } from '@/components/ui/button';
import { AccountMenu } from '@/features/auth/account-menu';
import { useCart } from '@/features/cart/use-cart';
import { MyOrdersNavLink } from '@/features/orders/my-orders-nav-link';
import { cn } from '@/lib/utils';

export function SiteHeader(): JSX.Element {
  const { cart } = useCart();
  const count = cart.itemCount;
  const cartLabel =
    count === 0 ? 'Cart, empty' : `Cart, ${count} ${count === 1 ? 'item' : 'items'}`;

  return (
    <header className="border-b border-border">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <nav aria-label="Main" className="flex flex-1 items-center gap-4 sm:gap-6">
          <NavLink
            to="/products"
            className={({ isActive }) =>
              cn(
                'text-sm decoration-gold-deep underline-offset-[6px] hover:underline',
                isActive && 'underline',
              )
            }
          >
            Shop
          </NavLink>
          <MyOrdersNavLink />
        </nav>
        <Link to="/" className="font-heading text-2xl font-medium tracking-[0.18em] uppercase">
          Jewelt
        </Link>
        <div className="flex flex-1 items-center justify-end gap-2 sm:gap-4">
          <AccountMenu />
          <Button asChild variant="ghost" size="icon-lg" className="relative">
            <Link to="/cart" aria-label={cartLabel}>
              <ShoppingBag className="size-5" />
              {count > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-velvet px-1 text-[0.6875rem] font-medium text-gold-soft tabular-nums"
                >
                  {count > 99 ? '99+' : count}
                </span>
              )}
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
