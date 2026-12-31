'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ChevronDown,
  Loader2,
  LogOut,
  Mail,
  Menu,
  RefreshCw,
  Settings,
  User,
} from 'lucide-react';
import { cn } from '@/components/ui/cn';
import type { AuthUser } from '@/features/auth/types/auth.types';
import { getUserInitials } from './customer-format';

export interface CustomerHeaderProps {
  user: AuthUser;
  onOpenMobileMenu: () => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  onLogout: () => void;
  isLoggingOut: boolean;
}

function getPageTitle(pathname: string): string {
  if (pathname.startsWith('/dashboard/customer/payments')) return 'Payments';
  if (pathname.startsWith('/dashboard/customer/subscriptions')) return 'Subscriptions';
  if (pathname.startsWith('/dashboard/customer/invoices')) return 'Invoices';
  if (pathname.startsWith('/dashboard/customer/settings')) return 'Settings';
  return 'Customer Dashboard';
}

export function CustomerHeader({
  user,
  onOpenMobileMenu,
  onRefresh,
  isRefreshing,
  onLogout,
  isLoggingOut,
}: CustomerHeaderProps) {
  const pathname = usePathname();
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setProfileOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-[#FFFFFF]/95 px-4 sm:px-6 lg:px-8 backdrop-blur-sm print:hidden">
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
            {getPageTitle(pathname)}
          </h1>
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] px-2.5 py-0.5 text-[11px] font-semibold text-[#2563EB] shrink-0">
            <User className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Customer Portal</span>
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          aria-label="Refresh portal data"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-xs font-semibold text-[#000000] hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors disabled:opacity-60"
        >
          <RefreshCw
            className={cn('h-3.5 w-3.5', isRefreshing && 'animate-spin')}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">Refresh</span>
        </button>

        <div className="relative pl-2 border-l border-slate-200" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileOpen((prev) => !prev)}
            aria-expanded={profileOpen}
            aria-haspopup="true"
            className="flex items-center gap-2 rounded-xl px-1.5 py-1 hover:bg-slate-50 transition-colors"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1E3A8A] text-xs font-bold text-[#FFFFFF]">
              {getUserInitials(user.fullName)}
            </span>
            <div className="hidden md:flex flex-col text-left leading-tight">
              <span className="text-xs font-semibold text-[#000000] max-w-[140px] truncate">
                {user.fullName}
              </span>
              <span className="text-[10px] text-slate-500">Customer</span>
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
              aria-label="Customer profile menu"
              className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_16px_40px_-12px_rgba(15,23,42,0.2)] overflow-hidden z-40"
            >
              <div className="bg-[#F8FAFC] border-b border-slate-100 px-4 py-3.5 space-y-1">
                <p className="text-sm font-semibold text-[#000000] truncate">{user.fullName}</p>
                <p className="flex items-center gap-1.5 text-xs text-slate-600 truncate">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                  <span className="truncate">{user.email}</span>
                </p>
              </div>
              <div className="p-2 space-y-1">
                <Link
                  href="/dashboard/customer/settings"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors"
                >
                  <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Account Settings</span>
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
