'use client';

import React from 'react';
import { Bell, CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { NotificationStats as NotificationStatsData } from '@/types/admin/admin-notification.types';

export function NotificationStats({
  stats,
  isLoading,
}: {
  stats?: NotificationStatsData;
  isLoading: boolean;
}) {
  const cards = [
    {
      label: 'Total Notifications',
      value: stats?.total ?? 0,
      icon: Bell,
      iconWrap: 'bg-blue-50 text-[#2563EB]',
    },
    {
      label: 'Sent Successfully',
      value: stats?.sent ?? 0,
      icon: CheckCircle2,
      iconWrap: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Pending / Queued',
      value: stats?.pending ?? 0,
      icon: Clock,
      iconWrap: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Failed Deliveries',
      value: stats?.failed ?? 0,
      icon: XCircle,
      iconWrap: 'bg-red-50 text-red-600',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)]"
          >
            <div>
              <p className="text-xs font-medium text-slate-500">{card.label}</p>
              <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
                {isLoading ? '—' : card.value.toLocaleString()}
              </p>
            </div>
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.iconWrap}`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
        );
      })}
    </div>
  );
}
