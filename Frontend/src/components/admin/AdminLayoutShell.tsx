'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useIsFetching, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { DashboardHeader } from '@/components/admin/dashboard/DashboardHeader';
import { DashboardSidebar } from '@/components/admin/dashboard/DashboardSidebar';
import { useLogout } from '@/features/auth/hooks/use-auth';
import { authService } from '@/features/auth/services/auth.service';
import { useAuthStore } from '@/features/auth/store/auth.store';
import type { AuthUser } from '@/features/auth/types/auth.types';
import { getDashboardPathForAccountType } from '@/features/auth/utils/auth.utils';
import { REPORT_QUERY_KEYS } from '@/hooks/useReports';

export interface AdminLayoutShellProps {
  onRefresh?: () => void;
  isRefreshing?: boolean;
  children: (ctx: { user: AuthUser; isAuthorized: boolean }) => React.ReactNode;
}

/**
 * Shared Super Admin layout reusing the existing dark-blue DashboardSidebar
 * and DashboardHeader across all Super Admin pages.
 */
export function AdminLayoutShell({
  onRefresh,
  isRefreshing = false,
  children,
}: AdminLayoutShellProps) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const setSession = useAuthStore((s) => s.setSession);
  const logoutMutation = useLogout();
  const queryClient = useQueryClient();
  const isReportPage = usePathname().startsWith('/dashboard/admin/reports');
  // Every report query key starts with this prefix.
  const reportsKey = REPORT_QUERY_KEYS.businesses.slice(0, 2);
  const fetchingReports = useIsFetching({ queryKey: reportsKey });

  const [checkingSession, setCheckingSession] = useState(!user || !accessToken);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const authCheckStartedRef = useRef(false);

  useEffect(() => {
    if (authCheckStartedRef.current) return;
    authCheckStartedRef.current = true;

    let active = true;

    async function verifySuperAdmin() {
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

      if (currentUser.accountType !== 'SUPER_ADMIN' || currentUser.role !== 'SUPER_ADMIN') {
        router.replace(getDashboardPathForAccountType(currentUser.accountType));
        return;
      }

      setCheckingSession(false);
    }

    void verifySuperAdmin();

    return () => {
      active = false;
    };
  }, [router, setSession]);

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

  if (
    checkingSession ||
    !user ||
    !accessToken ||
    user.accountType !== 'SUPER_ADMIN' ||
    user.role !== 'SUPER_ADMIN'
  ) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-[#2563EB]" aria-hidden="true" />
        <p className="text-sm font-medium text-[#000000]">Verifying Super Admin access...</p>
      </div>
    );
  }

  const isAuthorized = Boolean(
    user && accessToken && user.accountType === 'SUPER_ADMIN' && user.role === 'SUPER_ADMIN',
  );

  // Report pages pass no handler of their own, so refetch their queries here.
  const refreshHandler =
    onRefresh ??
    (isReportPage
      ? () => void queryClient.invalidateQueries({ queryKey: reportsKey })
      : undefined);

  return (
    <div className="h-screen w-full bg-[#F8FAFC] flex overflow-hidden">
      <DashboardSidebar
        user={user}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLogout={handleLogout}
        isLoggingOut={logoutMutation.isPending}
      />

      <div className="flex-1 min-w-0 h-screen overflow-y-auto flex flex-col">
        <DashboardHeader
          user={user}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onRefresh={refreshHandler}
          isRefreshing={isRefreshing || (isReportPage && fetchingReports > 0)}
          onLogout={handleLogout}
          isLoggingOut={logoutMutation.isPending}
        />

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {children({ user, isAuthorized })}
        </main>
      </div>
    </div>
  );
}
