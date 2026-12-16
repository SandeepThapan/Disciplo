'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Bell,
  CheckSquare,
  Download,
  Flame,
  LayoutDashboard,
  LayoutGrid,
  ListTodo,
  LogOut,
  Menu,
  MessageCircle,
  Receipt,
  Settings,
  ShieldCheck,
  Smartphone,
  Timer,
  X,
} from 'lucide-react';
import { createAuthRepository, type Profile } from '@consist/shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { usePwa } from '@/components/providers/PwaProvider';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/habits', label: 'Habits', icon: Flame },
  { href: '/routines', label: 'Routines', icon: CheckSquare },
  { href: '/tasks', label: 'Tasks', icon: ListTodo },
  { href: '/focus', label: 'Focus Timer', icon: Timer },
  { href: '/reminders', label: 'Reminders', icon: Bell },
  { href: '/reports', label: 'Analytics & Reports', icon: BarChart3 },
  { href: '/expenses', label: 'Expenses', icon: Receipt },
  { href: '/chat', label: 'Private Chat', icon: MessageCircle },
  { href: '/digital-wellbeing', label: 'Digital Wellbeing', icon: Smartphone },
  { href: '/settings', label: 'Profile & Settings', icon: Settings },
];

const MOBILE_TABS: NavItem[] = [
  { href: '/dashboard', label: 'Today', icon: LayoutDashboard },
  { href: '/habits', label: 'Habits', icon: Flame },
  { href: '/focus', label: 'Focus', icon: Timer },
  { href: '/tasks', label: 'Tasks', icon: ListTodo },
];

export function AppShell({
  userEmail,
  profile,
  children,
}: {
  userEmail: string;
  profile: Profile | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { canInstall, triggerInstall } = usePwa();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const displayName = profile?.fullName || profile?.username || userEmail;
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const authRepo = createAuthRepository(supabase);
      await authRepo.signOut();
      router.push('/login');
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const navItems: NavItem[] = [
    ...NAV_ITEMS,
    ...(profile?.role === 'admin'
      ? [{ href: '/admin', label: 'Admin Console', icon: ShieldCheck }]
      : []),
  ];

  const activeNavItem = navItems.find(
    ({ href }) => pathname === href || pathname.startsWith(`${href}/`)
  );
  const isMoreTabActive =
    mobileOpen ||
    (activeNavItem != null &&
      !MOBILE_TABS.some((tab) => tab.href === activeNavItem.href));

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between overflow-y-auto">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-border px-5">
          <Link
            href="/dashboard"
            className="flex items-center gap-3 text-base font-bold tracking-tight text-foreground"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-accent-hover text-xs font-bold text-accent-foreground shadow-sm shadow-accent/25">
              D
            </span>
            <div className="leading-none">
              <span className="block">Disciplo</span>
              <span className="text-[10px] font-medium tracking-wide text-muted">
                DISCIPLINE OS
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-foreground-secondary transition-colors hover:bg-surface-muted lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1 p-3">
          {navItems.map(({ href, label, icon: Icon, badge }) => {
            const isActive =
              !href.includes('#') &&
              (pathname === href || pathname.startsWith(`${href}/`));
            return (
              <Link
                key={label}
                href={href}
                onClick={() => setMobileOpen(false)}
                className={`group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-accent-subtle text-accent shadow-sm shadow-accent/5'
                    : 'text-foreground-secondary hover:bg-surface-muted/80 hover:text-foreground'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
                      isActive ? 'scale-105' : 'group-hover:scale-105'
                    }`}
                  />
                  <span>{label}</span>
                </span>
                {badge ? (
                  <span className="rounded-full border border-border bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-muted">
                    {badge}
                  </span>
                ) : isActive ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-border p-4 space-y-2.5">
        {canInstall ? (
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              triggerInstall();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent-subtle px-3 py-2.5 text-xs font-semibold text-accent transition-all duration-150 hover:bg-accent hover:text-accent-foreground active:scale-[0.98]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Install App Shortcut</span>
          </button>
        ) : null}
        <div className="flex items-center gap-3 rounded-xl bg-surface-muted/50 p-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-subtle text-xs font-semibold text-accent">
            {initials || 'U'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-sm font-medium text-foreground">
                {displayName}
              </p>
              {profile?.role === 'admin' ? (
                <span className="rounded bg-accent-subtle px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-accent">
                  Admin
                </span>
              ) : null}
            </div>
            <p className="truncate text-xs text-muted">{userEmail}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground-secondary transition-all duration-150 hover:border-border-strong hover:bg-surface-muted hover:text-foreground active:scale-[0.98] disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-border bg-surface/95 backdrop-blur-md lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 border-r border-border bg-surface animate-fade-in-up">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-surface/85 px-3.5 pt-[env(safe-area-inset-top)] backdrop-blur-lg sm:h-16 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-foreground-secondary transition-colors hover:bg-surface-muted active:scale-95 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 items-center gap-2 lg:hidden">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-accent to-accent-hover text-[11px] font-bold text-accent-foreground shadow-sm shadow-accent/25">
                D
              </span>
              <span className="truncate text-sm font-semibold text-foreground">
                {activeNavItem?.label ?? 'Disciplo'}
              </span>
            </div>
            <span className="hidden rounded-full border border-border bg-surface-muted/60 px-2.5 py-1 text-xs font-medium text-foreground-secondary lg:inline-flex">
              {profile?.timezone ?? 'UTC'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {canInstall ? (
              <button
                type="button"
                onClick={triggerInstall}
                title="Add App Shortcut"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-accent/25 bg-accent-subtle px-2.5 text-xs font-semibold text-accent transition-colors hover:bg-accent hover:text-accent-foreground active:scale-95"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Install</span>
              </button>
            ) : null}
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-3.5 pb-24 pt-5 sm:px-6 sm:pt-8 lg:pb-8 animate-fade-in-up">
          {children}
        </main>

        {/* Mobile App-Style Bottom Navigation Bar */}
        <nav
          aria-label="Mobile navigation"
          className="fixed bottom-0 left-0 right-0 z-30 border-t border-border bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
        >
          <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-1">
            {MOBILE_TABS.map(({ href, label, icon: Icon }) => {
              const isActive =
                pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-all duration-150 active:scale-95 ${
                    isActive
                      ? 'text-accent'
                      : 'text-foreground-secondary hover:text-foreground'
                  }`}
                >
                  <span
                    className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                      isActive ? 'bg-accent-subtle' : ''
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="leading-none">{label}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-all duration-150 active:scale-95 ${
                isMoreTabActive
                  ? 'text-accent'
                  : 'text-foreground-secondary hover:text-foreground'
              }`}
            >
              <span
                className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                  isMoreTabActive ? 'bg-accent-subtle' : ''
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </span>
              <span className="leading-none">More</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
