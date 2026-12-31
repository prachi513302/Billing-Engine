'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileText,
  LayoutDashboard,
  Loader2,
  LogOut,
  Repeat,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { cn } from '@/components/ui/cn';
import { BillSphereLogo } from '@/features/auth/components/billsphere-logo';
import type { AuthUser } from '@/features/auth/types/auth.types';

export interface BusinessDashboardSidebarProps {
  user: AuthUser;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onLogout: () => void;
  isLoggingOut: boolean;
}

const BUSINESS_NAV_ITEMS: Array<{
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
}> = [
  { label: 'Dashboard', href: '/dashboard/business', icon: LayoutDashboard, exact: true },
  { label: 'Invoices', href: '/dashboard/business/invoices', icon: FileText },
  { label: 'Payments Management', href: '/dashboard/business/payments', icon: CreditCard },
  { label: 'Customers Management', href: '/dashboard/business/customers', icon: Users },
  { label: 'Product Services & Subscription', href: '/dashboard/business/offerings', icon: Repeat },
  { label: 'Subscription Plan', href: '/dashboard/business/subscription', icon: BadgeCheck },
  { label: 'Business Settings', href: '/dashboard/business/settings', icon: Settings },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BZ';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function DashboardSidebar({
  user,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onLogout,
  isLoggingOut,
}: BusinessDashboardSidebarProps) {
  const pathname = usePathname();

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const renderContent = (isMobileDrawer: boolean) => {
    const isNarrow = collapsed && !isMobileDrawer;

    return (
      <div className="flex h-full flex-col bg-[#1E3A8A] text-[#FFFFFF]">
        {/* Brand header */}
        <div
          className={cn(
            'flex h-16 shrink-0 items-center border-b border-white/15 px-4',
            isNarrow ? 'justify-center' : 'justify-between',
          )}
        >
          {isNarrow ? (
            <Link
              href="/dashboard/business"
              aria-label="BillSphere Business Dashboard"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFFFFF] text-[#1E3A8A] shadow-sm"
            >
              <span className="text-sm font-bold">B</span>
            </Link>
          ) : (
            <BillSphereLogo size="sm" href="/dashboard/business" theme="dark" />
          )}

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation"
              className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-[#FFFFFF]"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            !isNarrow && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                className="hidden lg:inline-flex rounded-lg p-1.5 text-white/75 hover:bg-white/15 hover:text-[#FFFFFF] transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {/* Business workspace summary */}
        {!isNarrow && user.business && (
          <div className="mx-3 mt-4 rounded-xl border border-white/15 bg-white/10 px-3 py-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-200">
              Active Workspace
            </p>
            <p className="mt-0.5 text-xs font-semibold text-[#FFFFFF] truncate">
              {user.business.name}
            </p>
          </div>
        )}

        {/* Navigation links */}
        <div className="flex-1 overflow-y-auto px-3 py-4">
          {!isNarrow && (
            <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-blue-200">
              Business Menu
            </p>
          )}
          <nav aria-label="Business sidebar navigation" className="space-y-1">
            {BUSINESS_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    if (isMobileDrawer) onCloseMobile();
                  }}
                  title={isNarrow ? item.label : undefined}
                  className={cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors',
                    isNarrow && 'justify-center px-2',
                    isActive
                      ? 'bg-[#FFFFFF] text-[#1E3A8A] font-semibold shadow-sm'
                      : 'text-blue-50 font-medium hover:bg-white/15 hover:text-[#FFFFFF]',
                  )}
                >
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0',
                      isActive ? 'text-[#1E3A8A]' : 'text-blue-200',
                    )}
                    aria-hidden="true"
                  />
                  {!isNarrow && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </nav>

          {!isMobileDrawer && isNarrow && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              className="mt-4 hidden lg:flex mx-auto h-9 w-9 items-center justify-center rounded-xl border border-white/25 text-white hover:bg-white/15"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* User profile & logout */}
        <div className="shrink-0 border-t border-white/15 p-3 space-y-2.5">
          <div
            className={cn(
              'flex items-center gap-2.5 rounded-xl bg-white/10 border border-white/15 p-2.5',
              isNarrow && 'justify-center p-2',
            )}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFFFFF] text-xs font-bold text-[#1E3A8A]">
              {getInitials(user.fullName)}
            </span>
            {!isNarrow && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#FFFFFF] truncate">{user.fullName}</p>
                <p className="text-[11px] text-blue-100 truncate">{user.email}</p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onLogout}
            disabled={isLoggingOut}
            title={isNarrow ? 'Logout' : undefined}
            className={cn(
              'flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-semibold text-[#FFFFFF] transition-colors hover:bg-[#FFFFFF] hover:text-[#1E3A8A] disabled:opacity-60',
              isNarrow && 'px-0',
            )}
          >
            {isLoggingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="h-4 w-4" aria-hidden="true" />
            )}
            {!isNarrow && <span>{isLoggingOut ? 'Signing Out...' : 'Logout'}</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={cn(
          'hidden lg:flex lg:flex-col lg:shrink-0 h-screen bg-[#1E3A8A] shadow-[4px_0_24px_-12px_rgba(30,58,138,0.45)] transition-[width] duration-200',
          collapsed ? 'lg:w-[76px]' : 'lg:w-64',
        )}
      >
        {renderContent(false)}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Business navigation menu"
        >
          <div className="h-full w-64 max-w-[85vw] shadow-xl">{renderContent(true)}</div>
          <div className="flex-1 bg-slate-900/40" onClick={onCloseMobile} aria-hidden="true" />
        </div>
      )}
    </>
  );
}
