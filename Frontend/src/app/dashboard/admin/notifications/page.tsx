'use client';

import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, Loader2, X } from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { NotificationDetailsModal } from '@/components/admin/notifications/NotificationDetailsModal';
import { NotificationInbox } from '@/components/admin/notifications/NotificationInbox';
import { NotificationFilters } from '@/components/admin/notifications/NotificationFilters';
import { NotificationStats } from '@/components/admin/notifications/NotificationStats';
import { NotificationTable } from '@/components/admin/notifications/NotificationTable';
import {
  ADMIN_NOTIFICATION_QUERY_KEYS,
  useAdminNotifications,
  useCheckExpiries,
  useRetryAdminNotification,
} from '@/hooks/admin/use-admin-notifications';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type {
  AdminNotification,
  NotificationStatusFilter,
} from '@/types/admin/admin-notification.types';

function NotificationsContent({ isAuthorized }: { isAuthorized: boolean }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<NotificationStatusFilter>('ALL');
  const [type, setType] = useState('ALL');
  const [selected, setSelected] = useState<AdminNotification | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const notificationsQuery = useAdminNotifications(
    {
      page,
      limit: 15,
      status,
      type: type !== 'ALL' ? type : undefined,
      search: search || undefined,
    },
    isAuthorized,
  );
  const retryMutation = useRetryAdminNotification();
  const checkExpiriesMutation = useCheckExpiries();

  const hasActiveFilters = Boolean(search.trim() || status !== 'ALL' || type !== 'ALL');

  const handleReset = () => {
    setSearch('');
    setStatus('ALL');
    setType('ALL');
    setPage(1);
  };

  const handleRetry = async (id: string) => {
    setRetryingId(id);
    try {
      const result = await retryMutation.mutateAsync(id);
      setToast(result.message);
      setSelected(null);
    } catch (err) {
      setToast(extractAuthError(err).message);
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Notifications &amp; Delivery Queue
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            View notification delivery history and run scheduled expiry checks.
          </p>
        </div>

        <button
          type="button"
          disabled={checkExpiriesMutation.isPending}
          onClick={async () => {
            try {
              const res = await checkExpiriesMutation.mutateAsync();
              setToast(res.message);
            } catch (err) {
              setToast(extractAuthError(err).message);
            }
          }}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-60 transition-colors"
        >
          {checkExpiriesMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Clock className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{checkExpiriesMutation.isPending ? 'Checking...' : 'Check Expiries'}</span>
        </button>
      </div>

      {/* Inline Feedback Banner */}
      {toast && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-[#1D4ED8]"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
            <span>{toast}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss message"
            className="rounded-lg p-1 hover:bg-blue-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <NotificationInbox isAuthorized={isAuthorized} />

      {/* Delivery Summary KPIs */}
      <NotificationStats
        stats={notificationsQuery.data?.stats}
        isLoading={notificationsQuery.isLoading}
      />

      {/* Notification Logs Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)]">
        <NotificationFilters
          search={search}
          status={status}
          type={type}
          availableTypes={notificationsQuery.data?.availableTypes ?? []}
          hasActiveFilters={hasActiveFilters}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          onStatusChange={(next) => {
            setStatus(next);
            setPage(1);
          }}
          onTypeChange={(next) => {
            setType(next);
            setPage(1);
          }}
          onReset={handleReset}
        />

        <NotificationTable
          notifications={notificationsQuery.data?.notifications ?? []}
          pagination={notificationsQuery.data?.pagination}
          isLoading={notificationsQuery.isLoading}
          isFetching={notificationsQuery.isFetching}
          isError={notificationsQuery.isError}
          errorMessage={
            notificationsQuery.error
              ? extractAuthError(notificationsQuery.error).message
              : undefined
          }
          retryingId={retryingId}
          onViewDetails={setSelected}
          onRetryNotification={(id) => void handleRetry(id)}
          onReload={() => {
            void notificationsQuery.refetch();
          }}
          onPageChange={setPage}
        />
      </section>

      <NotificationDetailsModal
        notification={selected}
        isRetrying={Boolean(selected && retryingId === selected.id)}
        onClose={() => setSelected(null)}
        onRetry={(id) => void handleRetry(id)}
      />
    </div>
  );
}

export default function AdminNotificationsPage() {
  const queryClient = useQueryClient();

  return (
    <AdminLayoutShell
      onRefresh={() => {
        void queryClient.invalidateQueries({ queryKey: ADMIN_NOTIFICATION_QUERY_KEYS.all });
      }}
    >
      {({ isAuthorized }) => <NotificationsContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}
