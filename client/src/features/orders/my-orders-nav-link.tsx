import type { JSX } from 'react';
import { Package } from 'lucide-react';
import { NavLink } from 'react-router';

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useAuth } from '@/features/auth/use-auth';
import { cn } from '@/lib/utils';

const GUEST_HINT = 'Sign in or create an account to track your orders.';

const BASE = 'flex items-center gap-1.5 text-sm whitespace-nowrap underline-offset-[6px]';

/**
 * "My orders" in the header. Signed in: a link to the order history. Guest (or while the
 * session is being checked): shown disabled, with a tooltip on hover and keyboard focus.
 */
export function MyOrdersNavLink(): JSX.Element {
  const { user } = useAuth();

  if (user) {
    return (
      <NavLink
        to="/orders"
        aria-label="My orders"
        className={({ isActive }) =>
          cn(BASE, 'decoration-gold-deep hover:underline', isActive && 'underline')
        }
      >
        <Package aria-hidden="true" className="size-4 sm:hidden" />
        <span className="hidden sm:inline">My orders</span>
      </NavLink>
    );
  }

  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          {/* Not a link and not a disabled <button>: a focusable span keeps the tooltip reachable. */}
          <span
            tabIndex={0}
            role="link"
            aria-disabled="true"
            aria-label={`My orders. ${GUEST_HINT}`}
            className={cn(
              BASE,
              'cursor-not-allowed rounded-sm text-muted-foreground/70 outline-none focus-visible:ring-3 focus-visible:ring-ring/60',
            )}
          >
            <Package aria-hidden="true" className="size-4 sm:hidden" />
            <span className="hidden sm:inline">My orders</span>
          </span>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6}>
          {GUEST_HINT}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
