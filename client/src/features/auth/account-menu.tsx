import { useState } from 'react';
import type { JSX } from 'react';
import { ChevronDown, LogOut, ShieldCheck } from 'lucide-react';
import { Link, useLocation } from 'react-router';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import { useAuth } from './use-auth';

/** Header account control: a sign-in link for guests, the user's name and a menu once signed in. */
export function AccountMenu(): JSX.Element | null {
  const { user, status, logout } = useAuth();
  const location = useLocation();
  const [loggingOut, setLoggingOut] = useState(false);

  // Avoid flashing "Sign in" while the session is being checked.
  if (status === 'loading') return <span className="h-9 w-16" aria-hidden="true" />;

  if (!user) {
    const redirect = encodeURIComponent(`${location.pathname}${location.search}`);
    return (
      <Link
        to={`/login?redirect=${redirect}`}
        className="text-sm whitespace-nowrap decoration-gold-deep underline-offset-[6px] hover:underline"
      >
        Sign in
      </Link>
    );
  }

  const firstName = user.name.split(/\s+/)[0] ?? user.name;
  const initial = firstName.charAt(0).toUpperCase();

  async function handleLogout(): Promise<void> {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2 rounded-full py-1 pr-2 pl-1 text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
        <span
          aria-hidden="true"
          className="flex size-7 items-center justify-center rounded-full bg-velvet font-heading text-sm text-gold-soft"
        >
          {initial}
        </span>
        <span className="hidden max-w-[10ch] truncate sm:inline">{firstName}</span>
        <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
        <span className="sr-only">Account menu for {user.name}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="flex flex-col gap-0.5 font-normal">
          <span className="truncate font-medium text-foreground">{user.name}</span>
          <span className="truncate text-xs text-muted-foreground">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {/* Display only: the admin API checks the role itself (docs/admin.md). */}
        {user.role === 'ADMIN' ? (
          <>
            <DropdownMenuItem asChild>
              <Link to="/admin">
                <ShieldCheck aria-hidden="true" />
                Admin
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        ) : null}
        <DropdownMenuItem disabled={loggingOut} onSelect={() => void handleLogout()}>
          <LogOut aria-hidden="true" />
          {loggingOut ? 'Logging out…' : 'Log out'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
