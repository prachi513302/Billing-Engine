'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Bell,
  Building2,
  CheckCheck,
  ChevronDown,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Menu,
  RefreshCw,
  Repeat,
  Settings,
} from 'lucide-react';
import { cn } from '@/components/ui/cn';
import type { AuthUser } from '@/features/auth/types/auth.types';
import {
  useBusinessNotifications,
  useMarkAllBusinessNotificationsRead,
  useMarkBusinessNotificationRead,
} from '@/hooks/business/useDashboard';
import { formatRelativeTime } from '@/utils/business/format';

export interface BusinessDashboardHeaderProps {
  user: AuthUser;
  onOpenMobileMenu: () => void;
  onRefresh?: () => void;
  isRefreshing: boolean;
  onLogout: () => void;
  isLoggingOut: boolean;
  isAuthorized: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BZ';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function DashboardHeader({
  user,
  onOpenMobileMenu,
  onRefresh,
  isRefreshing,
  onLogout,
  isLoggingOut,
  isAuthorized,
}: BusinessDashboardHeaderProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const notificationsQuery = useBusinessNotifications(10, isAuthorized);
  const markReadMutation = useMarkBusinessNotificationRead();
  const markAllReadMutation = useMarkAllBusinessNotificationsRead();

  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;
  const notifications = notificationsQuery.data?.notifications ?? [];

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    }

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const businessLocation = user.business
    ? [user.business.city, user.business.state, user.business.country].filter(Boolean).join(', ')
    : '';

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

        <div className="flex items-center gap-2.5 min-w-0">
          <h1 className="text-base sm:text-lg font-bold tracking-tight text-[#000000] truncate">
            Business Dashboard
          </h1>
          {user.business && (
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] px-2.5 py-0.5 text-[11px] font-semibold text-[#2563EB] max-w-[200px] truncate shrink-0">
              <Building2 className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{user.business.name}</span>
            </span>
          )}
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

        {/* Notification Bell Dropdown */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              setProfileOpen(false);
            }}
            aria-label="Notifications"
            aria-expanded={notifOpen}
            aria-haspopup="true"
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-[#FFFFFF] text-slate-600 hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {unreadCount > 0 && (
              <span
                data-testid="business-unread-badge"
                className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#2563EB] px-1 text-[10px] font-bold text-[#FFFFFF]"
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div
              role="menu"
              aria-label="Business notifications"
              className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_16px_40px_-12px_rgba(15,23,42,0.2)] overflow-hidden z-40"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <div>
                  <h2 className="text-sm font-semibold text-[#000000]">Notifications</h2>
                  <p className="text-[11px] text-slate-500">
                    {unreadCount > 0
                      ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}`
                      : 'All caught up'}
                  </p>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => markAllReadMutation.mutate()}
                    disabled={markAllReadMutation.isPending}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-[#EFF6FF] disabled:opacity-50"
                  >
                    <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {notificationsQuery.isLoading ? (
                  <div className="p-4 space-y-3">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="space-y-1.5 animate-pulse">
                        <div className="h-3.5 w-3/4 rounded bg-slate-200" />
                        <div className="h-3 w-full rounded bg-slate-100" />
                      </div>
                    ))}
                  </div>
                ) : notificationsQuery.isError ? (
                  <div className="flex items-center gap-2 p-4 text-xs text-red-600">
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Unable to load notifications.</span>
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="px-4 py-8 text-center">
                    <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                      <Bell className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <p className="text-xs font-medium text-[#000000]">No notifications yet</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Updates about your billing activity will appear here.
                    </p>
                  </div>
                ) : (
                  notifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (!item.isRead && !markReadMutation.isPending) {
                          markReadMutation.mutate(item.id);
                        }
                      }}
                      className={cn(
                        'w-full px-4 py-3 text-left transition-colors hover:bg-slate-50',
                        !item.isRead && 'bg-[#EFF6FF]/45',
                      )}
                    >
                      <div className="flex items-start gap-2.5">
                        <span
                          className={cn(
                            'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                            item.outcome === 'FAILED'
                              ? 'bg-red-500'
                              : item.isRead
                                ? 'bg-slate-300'
                                : 'bg-[#2563EB]',
                          )}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-[#000000] truncate">
                              {item.title}
                            </p>
                            <span className="text-[10px] text-slate-500 shrink-0">
                              {formatRelativeTime(item.createdAt)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-600 line-clamp-2">
                            {item.message}
                          </p>
                          {item.reference && (
                            <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                              Ref: {item.reference}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Dropdown */}
        <div className="relative pl-2 border-l border-slate-200" ref={profileRef}>
          <button
            type="button"
            onClick={() => {
              setProfileOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            aria-expanded={profileOpen}
            aria-haspopup="true"
            className="flex items-center gap-2 rounded-xl px-1.5 py-1 hover:bg-slate-50 transition-colors"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1E3A8A] text-xs font-bold text-[#FFFFFF]">
              {getInitials(user.fullName)}
            </span>
            <div className="hidden md:flex flex-col text-left leading-tight">
              <span className="text-xs font-semibold text-[#000000] max-w-[130px] truncate">
                {user.fullName}
              </span>
              <span className="text-[10px] text-slate-500 max-w-[130px] truncate">
                {user.role.replaceAll('_', ' ')}
              </span>
            </div>
            <ChevronDown
              className={cn(
                'hidden md:block h-3.5 w-3.5 text-slate-500 transition-transform',
                profileOpen && 'rotate-180',
              )}
              aria-hidden="true"
            />
          </button>

          {profileOpen && (
            <div
              role="menu"
              aria-label="User profile menu"
              className="absolute right-0 mt-2 w-72 rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_16px_40px_-12px_rgba(15,23,42,0.2)] overflow-hidden z-40"
            >
              <div className="bg-[#F8FAFC] border-b border-slate-100 px-4 py-3.5 space-y-1.5">
                <p className="text-sm font-semibold text-[#000000] truncate">{user.fullName}</p>
                <p className="flex items-center gap-1.5 text-xs text-slate-600 truncate">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                  <span className="truncate">{user.email}</span>
                </p>
                {user.business && (
                  <div className="pt-1.5 mt-1.5 border-t border-slate-200/80 space-y-1">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-[#1E3A8A] truncate">
                      <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{user.business.name}</span>
                    </p>
                    {businessLocation && (
                      <p className="flex items-center gap-1.5 text-[11px] text-slate-500 truncate">
                        <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{businessLocation}</span>
                      </p>
                    )}
                    {user.business.gstin && (
                      <p className="text-[11px] text-slate-500">
                        GSTIN: <span className="font-medium text-slate-700">{user.business.gstin}</span>
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="p-2 space-y-1">
                <Link
                  href="/pricing"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors"
                >
                  <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Manage / Upgrade Plan</span>
                </Link>
                <Link
                  href="/dashboard/business/settings"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors"
                >
                  <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Business Settings</span>
                </Link>
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onLogout();
                  }}
                  disabled={isLoggingOut}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors disabled:opacity-60"
                >
                  {isLoggingOut ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{isLoggingOut ? 'Signing Out...' : 'Logout'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
