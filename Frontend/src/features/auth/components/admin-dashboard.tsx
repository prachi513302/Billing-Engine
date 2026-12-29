'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { DashboardHeader } from '@/components/admin/dashboard/DashboardHeader';
import { DashboardSidebar } from '@/components/admin/dashboard/DashboardSidebar';
import { DashboardStats } from '@/components/admin/dashboard/DashboardStats';
import { RecentBusinesses } from '@/components/admin/dashboard/RecentBusinesses';
import { RecentTransactions } from '@/components/admin/dashboard/RecentTransactions';
import { RevenueChart } from '@/components/admin/dashboard/RevenueChart';
import { SubscriptionChart } from '@/components/admin/dashboard/SubscriptionChart';
import {
  ADMIN_DASHBOARD_QUERY_KEYS,
  useDashboardOverview,
  useRecentBusinesses,
  useRecentTransactions,
  useRevenueOverview,
  useSubscriptionDistribution,
} from '@/hooks/use-admin-dashboard';
import { authService } from '../services/auth.service';
import { useLogout } from '../hooks/use-auth';
import { useAuthStore } from '../store/auth.store';
import { extractAuthError, getDashboardPathForAccountType } from '../utils/auth.utils';
import type { RevenuePeriod } from '@/types/admin-dashboard.types';

export function AdminDashboard() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const setSession = useAuthStore((s) => s.setSession);
  const logoutMutation = useLogout();

  const [checkingSession, setCheckingSession] = useState(!user || !accessToken);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [revenuePeriod, setRevenuePeriod] = useState<RevenuePeriod>('6months');
  const authCheckStartedRef = useRef(false);

  useEffect(() => {
    // Prevent duplicate refresh calls under React Strict Mode (refresh tokens are single-use rotated).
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

  const isAuthorized = Boolean(
    !checkingSession &&
      user &&
      accessToken &&
      user.accountType === 'SUPER_ADMIN' &&
      user.role === 'SUPER_ADMIN',
  );

  const overviewQuery = useDashboardOverview(isAuthorized);
  const revenueQuery = useRevenueOverview(revenuePeriod, isAuthorized);
  const subscriptionsQuery = useSubscriptionDistribution(isAuthorized);
  const recentBusinessesQuery = useRecentBusinesses(10, isAuthorized);
  const recentTransactionsQuery = useRecentTransactions(10, isAuthorized);

  const isRefreshing =
    overviewQuery.isFetching ||
    revenueQuery.isFetching ||
    subscriptionsQuery.isFetching ||
    recentBusinessesQuery.isFetching ||
    recentTransactionsQuery.isFetching;

  const handleRefreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_QUERY_KEYS.all });
  };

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
          onRefresh={handleRefreshAll}
          isRefreshing={isRefreshing}
          onLogout={handleLogout}
          isLoggingOut={logoutMutation.isPending}
        />

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {/* Welcome Intro */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#000000]">
                Welcome back, {user.fullName}
              </h2>
              <p className="text-sm text-[#000000] mt-0.5">
                Monitor BillSphere businesses, subscriptions, revenue, and platform payments in real time.
              </p>
            </div>
            <p className="text-xs font-medium text-[#000000]">
              Currency: <span className="font-semibold text-[#000000]">INR (₹)</span>
            </p>
          </div>

          {/* 8 Statistics Cards */}
          <DashboardStats
            data={overviewQuery.data}
            isLoading={overviewQuery.isLoading}
            isError={overviewQuery.isError}
            errorMessage={
              overviewQuery.error ? extractAuthError(overviewQuery.error).message : undefined
            }
            onRetry={() => void overviewQuery.refetch()}
          />

          {/* Charts Grid: Revenue Line Chart + Subscription Donut Chart */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 min-w-0">
              <RevenueChart
                period={revenuePeriod}
                onPeriodChange={setRevenuePeriod}
                data={revenueQuery.data}
                isLoading={revenueQuery.isLoading}
                isError={revenueQuery.isError}
                errorMessage={
                  revenueQuery.error ? extractAuthError(revenueQuery.error).message : undefined
                }
                onRetry={() => void revenueQuery.refetch()}
              />
            </div>

            <div className="xl:col-span-1 min-w-0">
              <SubscriptionChart
                data={subscriptionsQuery.data}
                isLoading={subscriptionsQuery.isLoading}
                isError={subscriptionsQuery.isError}
                errorMessage={
                  subscriptionsQuery.error
                    ? extractAuthError(subscriptionsQuery.error).message
                    : undefined
                }
                onRetry={() => void subscriptionsQuery.refetch()}
              />
            </div>
          </div>

          {/* Recent Businesses Table */}
          <RecentBusinesses
            businesses={recentBusinessesQuery.data ?? []}
            isLoading={recentBusinessesQuery.isLoading}
            isError={recentBusinessesQuery.isError}
            errorMessage={
              recentBusinessesQuery.error
                ? extractAuthError(recentBusinessesQuery.error).message
                : undefined
            }
            onRetry={() => void recentBusinessesQuery.refetch()}
          />

          {/* Recent Transactions Table */}
          <RecentTransactions
            transactions={recentTransactionsQuery.data ?? []}
            isLoading={recentTransactionsQuery.isLoading}
            isError={recentTransactionsQuery.isError}
            errorMessage={
              recentTransactionsQuery.error
                ? extractAuthError(recentTransactionsQuery.error).message
                : undefined
            }
            onRetry={() => void recentTransactionsQuery.refetch()}
          />
        </main>
      </div>
    </div>
  );
}
