'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useIsFetching, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useLogout } from '@/features/auth/hooks/use-auth';
import { authService } from '@/features/auth/services/auth.service';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { getDashboardPathForAccountType } from '@/features/auth/utils/auth.utils';
import { CUSTOMER_PORTAL_QUERY_KEYS } from '@/hooks/customer/useCustomerPortal';
import { CustomerHeader } from './CustomerHeader';
import { CustomerSidebar } from './CustomerSidebar';

export function CustomerPortalLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const setSession = useAuthStore((s) => s.setSession);
  const logoutMutation = useLogout();

  const [checkingSession, setCheckingSession] = useState(!user || !accessToken);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const authCheckStartedRef = useRef(false);

  const fetchingCount = useIsFetching({ queryKey: CUSTOMER_PORTAL_QUERY_KEYS.all });

  useEffect(() => {
    // Prevent duplicate refresh calls under React Strict Mode (refresh tokens are single-use rotated).
    if (authCheckStartedRef.current) return;
    authCheckStartedRef.current = true;

    let active = true;

    async function verifyCustomerAccess() {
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

      if (currentUser.accountType !== 'CUSTOMER' || currentUser.role !== 'CUSTOMER') {
        router.replace(getDashboardPathForAccountType(currentUser.accountType));
        return;
      }

      setCheckingSession(false);
    }

    void verifyCustomerAccess();

    return () => {
      active = false;
    };
  }, [router, setSession]);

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

  const handleRefreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: CUSTOMER_PORTAL_QUERY_KEYS.all });
  };

  if (
    checkingSession ||
    !user ||
    !accessToken ||
    user.accountType !== 'CUSTOMER' ||
    user.role !== 'CUSTOMER'
  ) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-[#2563EB]" aria-hidden="true" />
        <p className="text-sm font-medium text-[#000000]">Verifying Customer Portal access...</p>
      </div>
    );
  }

  return (
    <div className="h-screen w-full bg-[#F8FAFC] flex overflow-hidden">
      <CustomerSidebar
        user={user}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLogout={handleLogout}
        isLoggingOut={logoutMutation.isPending}
      />

      <div className="flex-1 min-w-0 h-screen overflow-y-auto flex flex-col">
        <CustomerHeader
          user={user}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onRefresh={handleRefreshAll}
          isRefreshing={fetchingCount > 0}
          onLogout={handleLogout}
          isLoggingOut={logoutMutation.isPending}
        />

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
}
