'use client';

import React from 'react';
import { Loader2, RotateCw, X } from 'lucide-react';
import type { AdminNotification } from '@/types/admin/admin-notification.types';
import { NotificationStatusBadge } from './NotificationStatusBadge';

export interface NotificationDetailsModalProps {
  notification: AdminNotification | null;
  isRetrying: boolean;
  onClose: () => void;
  onRetry: (id: string) => void;
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN');
}

export function NotificationDetailsModal({
  notification,
  isRetrying,
  onClose,
  onRetry,
}: NotificationDetailsModalProps) {
  if (!notification) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notification-detail-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                id="notification-detail-title"
                className="text-lg font-bold text-slate-900"
              >
                Notification Details
              </h3>
              <NotificationStatusBadge status={notification.status} />
            </div>
            <p className="font-mono text-xs text-slate-500 break-all">{notification.id}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5 text-sm">
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <dt className="text-xs font-medium text-slate-500">Type</dt>
              <dd className="mt-1 font-mono text-xs font-semibold text-slate-900">
                {notification.type}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Recipient</dt>
              <dd className="mt-1 font-medium text-slate-900 break-all">
                {notification.recipientName
                  ? `${notification.recipientName} <${notification.recipientEmail}>`
                  : notification.recipientEmail}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-slate-500">Subject</dt>
              <dd className="mt-1 font-medium text-slate-900">{notification.subject}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Attempts</dt>
              <dd className="mt-1 font-semibold text-slate-900">{notification.attempts}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Created At</dt>
              <dd className="mt-1 text-xs text-slate-800">
                {formatDate(notification.createdAt)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Sent At</dt>
              <dd className="mt-1 text-xs text-slate-800">
                {formatDate(notification.sentAt)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Failed At</dt>
              <dd className="mt-1 text-xs text-slate-800">
                {formatDate(notification.failedAt)}
              </dd>
            </div>
          </dl>

          {notification.lastError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3.5">
              <p className="text-xs font-semibold text-red-800">Last Error</p>
              <p className="mt-1 font-mono text-xs text-red-700 break-words">
                {notification.lastError}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
          {notification.canRetry && (
            <button
              type="button"
              onClick={() => onRetry(notification.id)}
              disabled={isRetrying}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              {isRetrying ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Retry Notification</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
