'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, LogOut, ShieldCheck } from 'lucide-react';
import { authService } from '../services/auth.service';
import { useLogout } from '../hooks/use-auth';
import { useAuthStore } from '../store/auth.store';
import type { AccountType, AuthUser } from '../types/auth.types';
import { getDashboardPathForAccountType } from '../utils/auth.utils';
import { BillSphereLogo } from './billsphere-logo';

export interface DashboardNavItem {
  label: string;
  active?: boolean;
  icon: React.ReactNode;
}

export interface DashboardShellProps {
  allowedAccountType: AccountType;
  portalLabel: string;
  badgeText: string;
  navItems: DashboardNavItem[];
  children: (user: AuthUser) => React.ReactNode;
}

export function DashboardShell({
  allowedAccountType,
  portalLabel,
  badgeText,
  navItems,
  children,
}: DashboardShellProps) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const setSession = useAuthStore((s) => s.setSession);
  const logoutMutation = useLogout();

  const [checkingSession, setCheckingSession] = useState(!user || !accessToken);

  useEffect(() => {
    let active = true;

    async function verifyAccess() {
      let currentUser = useAuthStore.getState().user;
      const currentToken = useAuthStore.getState().accessToken;

      if (!currentUser || !currentToken) {
        try {
          const refreshed = await authService.refresh();
          setSession(refreshed.user, refreshed.accessToken);
          currentUser = refreshed.user;
        } catch {
          if (active) {
            router.replace('/login');
          }
          return;
        }
      }

      if (!active) return;

      if (currentUser.accountType !== allowedAccountType) {
        router.replace(getDashboardPathForAccountType(currentUser.accountType));
        return;
      }

      setCheckingSession(false);
    }

    void verifyAccess();

    return () => {
      active = false;
    };
  }, [allowedAccountType, router, setSession]);

  // Redirect to login if the session is cleared mid-session (e.g., expired refresh token on 401).
  useEffect(() => {
    if (!checkingSession && (!user || !accessToken)) {
      router.replace('/login');
    }
  }, [checkingSession, user, accessToken, router]);

  const handleLogout = async () => {
    try {
      await logoutMutation.mutateAsync();
    } catch {
      // Session state and cache are cleared in useLogout onSettled even if the network fails.
    } finally {
      router.replace('/login');
    }
  };

  if (checkingSession || !user || !accessToken || user.accountType !== allowedAccountType) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAFCFF] gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-[#2563EB]" aria-hidden="true" />
        <p className="text-sm font-medium text-[#6B7280]">Verifying your session...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#FAFCFF] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 lg:shrink-0 bg-[#FFFFFF] border-b lg:border-b-0 lg:border-r border-[#E5E7EB] flex flex-col">
        <div className="h-16 px-6 flex items-center justify-between border-b border-[#E5E7EB]">
          <BillSphereLogo size="sm" href={null} />
        </div>

        <div className="px-4 py-4 flex-1">
          <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            {portalLabel}
          </p>
          <nav className="flex lg:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => (
              <div
                key={item.label}
                className={
                  item.active
                    ? 'inline-flex lg:flex items-center gap-2.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-2.5 text-sm font-semibold text-[#2563EB] whitespace-nowrap'
                    : 'inline-flex lg:flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[#6B7280] hover:bg-[#F9FAFB] hover:text-[#111827] transition-colors whitespace-nowrap'
                }
              >
                <span className="shrink-0" aria-hidden="true">
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </div>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-[#E5E7EB] hidden lg:block">
          <button
            type="button"
            onClick={handleLogout}
            disabled={logoutMutation.isPending}
            className="w-full inline-flex items-center justify-center gap-2 h-10 rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] px-4 text-sm font-semibold text-[#111827] hover:bg-[#EFF6FF] hover:border-[#BFDBFE] hover:text-[#2563EB] transition-colors disabled:opacity-60"
          >
            {logoutMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-[#FFFFFF] border-b border-[#E5E7EB] px-5 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-1 text-xs font-semibold text-[#2563EB] shrink-0">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {badgeText}
            </span>
          </div>

          <div className="flex items-center gap-3 min-w-0">
            <div className="text-right min-w-0 hidden sm:block">
              <p className="text-sm font-semibold text-[#111827] truncate">
                {user.fullName}
              </p>
              <p className="text-xs text-[#6B7280] truncate">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={logoutMutation.isPending}
              className="lg:hidden inline-flex items-center gap-1.5 h-9 rounded-lg border border-[#E5E7EB] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#111827] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
          {children(user)}
        </main>
      </div>
    </div>
  );
}
