'use client';

import React from 'react';
import Link from 'next/link';
import { Bell, LogOut, Menu, RefreshCw, ShieldCheck } from 'lucide-react';
import { cn } from '@/components/ui/cn';
import type { AuthUser } from '@/features/auth/types/auth.types';
import { useAdminUnreadCount } from '@/hooks/admin/use-admin-notifications';

export interface DashboardHeaderProps {
  user: AuthUser;
  onOpenMobileMenu: () => void;
  /** The Refresh button is hidden when a page has nothing to refetch. */
  onRefresh?: () => void;
  isRefreshing: boolean;
  onLogout: () => void;
  isLoggingOut: boolean;
}

export function DashboardHeader({
  user,
  onOpenMobileMenu,
  onRefresh,
  isRefreshing,
  onLogout,
  isLoggingOut,
}: DashboardHeaderProps) {
  const unreadCount = useAdminUnreadCount().data ?? 0;

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-[#FFFFFF]/95 px-4 sm:px-6 lg:px-8 backdrop-blur-sm">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-[#000000] hover:bg-slate-50"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-[#000000] truncate">
              Super Admin Dashboard
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] px-2.5 py-0.5 text-[11px] font-semibold text-[#2563EB] shrink-0">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              SUPER ADMIN
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Refresh dashboard data"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-xs font-semibold text-[#000000] hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors disabled:opacity-60"
          >
            <RefreshCw
              className={cn('h-3.5 w-3.5', isRefreshing && 'animate-spin')}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        )}

        <Link
          href="/dashboard/admin/notifications"
          aria-label="Notifications"
          title={`${unreadCount} unread notifications`}
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-[#FFFFFF] text-slate-600 hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {unreadCount > 0 && (
            <span
              data-testid="unread-badge"
              className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#2563EB] px-1 text-[10px] font-bold text-[#FFFFFF]"
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Link>

        <div className="hidden md:flex flex-col text-right pl-2 border-l border-slate-200">
          <span className="text-xs font-semibold text-[#000000] leading-tight">
            {user.fullName}
          </span>
          <span className="text-[11px] text-[#000000] leading-tight">{user.email}</span>
        </div>

        <button
          type="button"
          onClick={onLogout}
          disabled={isLoggingOut}
          aria-label="Logout"
          className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-600 transition-colors"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
