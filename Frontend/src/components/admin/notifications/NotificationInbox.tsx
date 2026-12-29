'use client';

import React, { useState } from 'react';
import { CheckCheck, Loader2 } from 'lucide-react';
import { cn } from '@/components/ui/cn';
import {
  useAdminInbox,
  useMarkAllInboxRead,
  useMarkInboxRead,
} from '@/hooks/admin/use-admin-notifications';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type { InboxNotification } from '@/types/admin/admin-notification.types';

export function NotificationInbox({ isAuthorized }: { isAuthorized: boolean }) {
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const inbox = useAdminInbox(page, isAuthorized);
  const markRead = useMarkInboxRead();
  const markAll = useMarkAllInboxRead();

  const items = inbox.data?.notifications ?? [];
  const unread = inbox.data?.unreadCount ?? 0;
  const totalPages = inbox.data?.pagination.totalPages ?? 0;
  const error = inbox.error ?? markRead.error ?? markAll.error;

  const toggle = (item: InboxNotification) => {
    setOpenId((current) => (current === item.id ? null : item.id));
    if (!item.readAt) markRead.mutate(item.id);
  };

  return (
    <section
      aria-label="Inbox"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)]"
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <h3 className="text-sm font-bold text-slate-900">
          Inbox <span className="font-medium text-slate-500">({unread} unread)</span>
        </h3>
        <button
          type="button"
          onClick={() => markAll.mutate()}
          disabled={unread === 0 || markAll.isPending}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Mark all as read
        </button>
      </div>

      {error && (
        <p role="alert" className="px-4 py-3 text-sm text-red-600">
          {extractAuthError(error).message}
        </p>
      )}

      {inbox.isLoading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" aria-hidden="true" />
        </div>
      ) : items.length === 0 ? (
        !inbox.isError && (
          <p className="px-4 py-8 text-center text-sm text-slate-500">No notifications yet.</p>
        )
      ) : (
        <ul className="divide-y divide-slate-100">
          {items.map((item) => (
            <li key={item.id} className={cn(!item.readAt && 'bg-blue-50/60')}>
              <button
                type="button"
                onClick={() => toggle(item)}
                aria-expanded={openId === item.id}
                className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-slate-50"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                    item.readAt ? 'bg-transparent' : 'bg-[#2563EB]',
                  )}
                />
                <span className="min-w-0 flex-1">
                  <span className={cn('block text-sm text-slate-900', !item.readAt && 'font-semibold')}>
                    {item.title}
                    {item.reference ? ` · ${item.reference}` : ''}
                    {item.outcome === 'FAILED' && (
                      <span className="ml-2 text-xs font-semibold text-red-600">Email failed</span>
                    )}
                    {!item.readAt && <span className="sr-only"> (unread)</span>}
                  </span>
                  <span className="block text-xs text-slate-500">
                    {new Date(item.createdAt).toLocaleString()}
                  </span>
                  {openId === item.id && (
                    <span className="mt-2 block text-sm text-slate-700">{item.message}</span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-3 border-t border-slate-200 px-4 py-2 text-xs text-slate-600">
          <button
            type="button"
            onClick={() => setPage((p) => p - 1)}
            disabled={page <= 1}
            className="rounded-lg border border-slate-200 px-3 py-1 disabled:opacity-50"
          >
            Newer
          </button>
          <span>
            {page} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => p + 1)}
            disabled={page >= totalPages}
            className="rounded-lg border border-slate-200 px-3 py-1 disabled:opacity-50"
          >
            Older
          </button>
        </div>
      )}
    </section>
  );
}
