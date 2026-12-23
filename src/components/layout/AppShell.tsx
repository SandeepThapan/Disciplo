'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  CheckSquare,
  Download,
  Flame,
  House,
  ListTodo,
  LogOut,
  Menu,
  MessageCircle,
  NotebookPen,
  NotebookText,
  Receipt,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { createAuthRepository, type Profile } from '@consist/shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { usePwa } from '@/components/providers/PwaProvider';
import { LogoMark } from '@/components/ui/Logo';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

interface NavItem {
  href: string;
  label: string;
  icon: typeof House;
}

const MAIN_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Today', icon: House },
  { href: '/activity', label: 'Activity', icon: NotebookText },
  { href: '/notes', label: 'Notes', icon: NotebookPen },
  { href: '/expenses', label: 'Expenses', icon: Receipt },
  { href: '/chat', label: 'Chat', icon: MessageCircle },
];

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  { title: 'Main', items: MAIN_ITEMS },
  {
    title: 'Other',
    items: [
      { href: '/habits', label: 'Habits', icon: Flame },
      { href: '/tasks', label: 'Tasks', icon: ListTodo },
      { href: '/routines', label: 'Routines', icon: CheckSquare },
    ],
  },
];

const SETTINGS_ITEM: NavItem = {
  href: '/settings',
  label: 'Settings',
  icon: Settings,
};

const ADMIN_ITEM: NavItem = {
  href: '/admin',
  label: 'Admin console',
  icon: ShieldCheck,
};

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

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const navGroups = [
    ...NAV_GROUPS,
    {
      title: 'Account',
      items:
        profile?.role === 'admin' ? [SETTINGS_ITEM, ADMIN_ITEM] : [SETTINGS_ITEM],
    },
  ];
  const isActiveHref = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);
  const activeNavItem = navGroups
    .flatMap((group) => group.items)
    .find(({ href }) => isActiveHref(href));
  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center justify-between pl-5 pr-3">
        <Link
          href="/dashboard"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-foreground"
        >
          <LogoMark />
          Disciplo
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="flex h-10 w-10 items-center justify-center rounded-full text-foreground-secondary transition-colors hover:bg-surface-muted lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {navGroups.map((group) => (
          <div key={group.title} className="mt-4 first:mt-1">
            <p className="px-3 pb-1 text-xs font-medium text-muted">
              {group.title}
            </p>
            {group.items.map(({ href, label, icon: Icon }) => {
              const isActive = isActiveHref(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={`flex min-h-[2.75rem] items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors lg:min-h-[2.25rem] ${
                    isActive
                      ? 'bg-accent-subtle text-accent'
                      : 'text-foreground-secondary hover:bg-surface-muted hover:text-foreground'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  {label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="shrink-0 space-y-3 border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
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
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-subtle text-xs font-semibold text-accent">
            {initials || 'U'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">
              {displayName}
            </p>
            <p className="truncate text-xs text-muted">{userEmail}</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <ThemeToggle iconOnly />
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-[13px] font-medium text-foreground-secondary transition-colors hover:bg-surface-muted hover:text-foreground disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
            {signingOut ? 'Signing out...' : 'Sign out'}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-border bg-surface lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] border-r border-border bg-surface pt-[env(safe-area-inset-top)] animate-drawer">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-surface/90 pt-[env(safe-area-inset-top)] backdrop-blur-lg lg:hidden">
          <div className="flex h-14 items-center justify-between gap-3 px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <LogoMark className="h-7 w-7" />
              <span className="truncate text-base font-semibold tracking-tight text-foreground">
                {activeNavItem?.label ?? 'Disciplo'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {canInstall ? (
                <button
                  type="button"
                  onClick={triggerInstall}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-accent-subtle px-3.5 text-[13px] font-medium text-accent"
                >
                  <Download className="h-3.5 w-3.5" />
                  Install
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
                className="flex h-10 w-10 items-center justify-center rounded-full text-foreground-secondary hover:bg-surface-muted"
              >
                <Menu className="h-5 w-5" />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pt-8 lg:px-10 lg:pb-12 lg:pt-10 animate-fade-in-up">
          {children}
        </main>

        {/* Mobile App-Style Bottom Navigation Bar */}
        <nav
          aria-label="Mobile navigation"
          className="fixed bottom-0 left-0 right-0 z-30 border-t border-border bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
        >
          <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-1">
            {MAIN_ITEMS.map(({ href, label, icon: Icon }) => {
              const isActive =
                pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-colors ${
                    isActive
                      ? 'text-accent'
                      : 'text-foreground-secondary hover:text-foreground'
                  }`}
                >
                  <span
                    className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                      isActive ? 'bg-accent-subtle' : ''
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="leading-none">{label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
