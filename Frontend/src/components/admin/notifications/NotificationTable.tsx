'use client';

import React from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  Mail,
  RotateCw,
} from 'lucide-react';
import type {
  AdminNotification,
  NotificationPagination,
} from '@/types/admin/admin-notification.types';
import { NotificationStatusBadge } from './NotificationStatusBadge';

export interface NotificationTableProps {
  notifications: AdminNotification[];
  pagination?: NotificationPagination;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage?: string;
  retryingId?: string | null;
  onViewDetails: (notification: AdminNotification) => void;
  onRetryNotification: (id: string) => void;
  onReload: () => void;
  onPageChange: (page: number) => void;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function NotificationTable({
  notifications,
  pagination,
  isLoading,
  isFetching,
  isError,
  errorMessage,
  retryingId,
  onViewDetails,
  onRetryNotification,
  onReload,
  onPageChange,
}: NotificationTableProps) {
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-slate-500">
        <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" aria-hidden="true" />
        <span>Loading notification logs...</span>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
        <AlertCircle className="h-8 w-8 text-red-500" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-slate-900">
            Unable to load notifications
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {errorMessage || 'Please check the server connection and try again.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onReload}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
        >
          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Try Again</span>
        </button>
      </div>
    );
  }

  if (notifications.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB]">
          <Mail className="h-6 w-6" aria-hidden="true" />
        </span>
        <p className="text-sm font-semibold text-slate-900">No notifications found</p>
        <p className="text-xs text-slate-500 max-w-sm">
          Try adjusting your filters to view matching notification records.
        </p>
      </div>
    );
  }

  const page = pagination?.page ?? 1;
  const totalPages = pagination?.totalPages ?? 1;
  const total = pagination?.total ?? notifications.length;

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Recipient</th>
              <th className="px-4 py-3">Subject</th>
              <th className="px-4 py-3 text-center">Attempts</th>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {notifications.map((item) => {
              const isRetrying = retryingId === item.id;

              return (
                <tr
                  key={item.id}
                  className="hover:bg-slate-50/70 transition-colors"
                >
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <NotificationStatusBadge status={item.status} />
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span className="inline-flex rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                      {item.type}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="max-w-[200px]">
                      <p className="truncate font-medium text-slate-900">
                        {item.recipientEmail}
                      </p>
                      {item.recipientName && (
                        <p className="truncate text-xs text-slate-500">
                          {item.recipientName}
                        </p>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="max-w-[240px] truncate text-slate-700" title={item.subject}>
                      {item.subject}
                    </p>
                    {item.lastError && item.status === 'FAILED' && (
                      <p className="max-w-[240px] truncate text-[11px] text-red-600" title={item.lastError}>
                        {item.lastError}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-center font-mono text-xs font-semibold text-slate-700">
                    {item.attempts}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600">
                    {formatDateTime(item.sentAt ?? item.failedAt ?? item.createdAt)}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onViewDetails(item)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        title="View details"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>View</span>
                      </button>

                      {item.canRetry && (
                        <button
                          type="button"
                          onClick={() => onRetryNotification(item.id)}
                          disabled={isRetrying}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#2563EB] px-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                          title="Retry notification"
                        >
                          {isRetrying ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>Retry</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-200 px-4 py-3.5 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <span>
            Showing <strong className="text-slate-900">{notifications.length}</strong> of{' '}
            <strong className="text-slate-900">{total}</strong> records
          </span>
          {isFetching && (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2563EB]" aria-hidden="true" />
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Prev</span>
          </button>
          <span className="font-medium text-slate-700">
            Page {page} of {Math.max(1, totalPages)}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
