import { useEffect } from 'react';
import type { JSX } from 'react';
import { ClipboardList, Gem, Store } from 'lucide-react';
import { Link, Outlet, useLocation } from 'react-router';

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar';
import { Toaster } from '@/components/ui/sonner';
import { useAuth } from '@/features/auth/use-auth';
import { ADMIN_ACCESS_LOST } from '@/lib/admin-fetch';

const NAV = [
  { to: '/admin/orders', label: 'Orders', icon: ClipboardList },
  { to: '/admin/products', label: 'Products', icon: Gem },
] as const;

/**
 * The admin shell: a velvet sidebar and a dense work area. The sidebar's colour comes from
 * overriding the shadcn `--sidebar-*` variables here, so the storefront keeps its own.
 */
export function AdminLayout(): JSX.Element {
  const { pathname } = useLocation();
  const { user } = useAuth();

  // If an admin call returns 401/403 (session ended, role removed), leave with a full reload so
  // the current user is fetched again and the Admin link disappears.
  useEffect(() => {
    function leave(): void {
      window.location.assign('/');
    }
    window.addEventListener(ADMIN_ACCESS_LOST, leave);
    return () => window.removeEventListener(ADMIN_ACCESS_LOST, leave);
  }, []);

  return (
    <SidebarProvider className="[--sidebar-accent-foreground:var(--gold-soft)] [--sidebar-accent:oklch(1_0_0/8%)] [--sidebar-border:oklch(1_0_0/12%)] [--sidebar-foreground:oklch(0.93_0.02_100)] [--sidebar-ring:var(--gold)] [--sidebar:var(--velvet-deep)]">
      <Sidebar>
        <SidebarHeader className="px-4 pt-6 pb-4">
          <Link to="/admin/orders" className="flex items-baseline gap-2 outline-none">
            <span className="font-heading text-2xl tracking-tight text-gold-soft">Jewelt</span>
            <span className="text-sm text-sidebar-foreground/70">Admin</span>
          </Link>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {NAV.map(({ to, label, icon: Icon }) => {
                  const active = pathname.startsWith(to);
                  return (
                    <SidebarMenuItem key={to}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        className="relative data-[active=true]:font-medium data-[active=true]:before:absolute data-[active=true]:before:inset-y-1.5 data-[active=true]:before:left-0 data-[active=true]:before:w-0.5 data-[active=true]:before:rounded-full data-[active=true]:before:bg-gold"
                      >
                        <Link to={to} aria-current={active ? 'page' : undefined}>
                          <Icon aria-hidden="true" />
                          {label}
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="px-2 pb-4">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild>
                <Link to="/">
                  <Store aria-hidden="true" />
                  Back to store
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
          {user ? (
            <p className="truncate px-2 pt-2 text-xs text-sidebar-foreground/60">
              Signed in as {user.name}
            </p>
          ) : null}
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="min-w-0 bg-background">
        <div className="flex h-12 items-center border-b px-4 md:hidden">
          <SidebarTrigger aria-label="Open admin menu" />
          <span className="ml-2 font-heading text-lg">Jewelt Admin</span>
        </div>
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </div>
      </SidebarInset>
      <Toaster position="top-center" />
    </SidebarProvider>
  );
}
