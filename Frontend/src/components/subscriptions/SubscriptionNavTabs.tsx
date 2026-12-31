'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeftRight,
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  History,
  LayoutGrid,
  XCircle,
} from 'lucide-react';
import { cn } from '@/components/ui/cn';

const TABS = [
  { label: 'Overview & All', href: '/dashboard/admin/subscriptions', icon: LayoutGrid, exact: true },
  { label: 'Active', href: '/dashboard/admin/subscriptions/active', icon: CheckCircle2 },
  { label: 'Pending', href: '/dashboard/admin/subscriptions/pending', icon: Clock },
  { label: 'Expired', href: '/dashboard/admin/subscriptions/expired', icon: XCircle },
  { label: 'Cancelled', href: '/dashboard/admin/subscriptions/cancelled', icon: Ban },
  { label: 'Renewals', href: '/dashboard/admin/subscriptions/renewals', icon: CalendarClock },
  { label: 'History', href: '/dashboard/admin/subscriptions/history', icon: History },
  { label: 'Upgrades / Downgrades', href: '/dashboard/admin/subscriptions/changes', icon: ArrowLeftRight },
  { label: 'Cancellations', href: '/dashboard/admin/subscriptions/cancellations', icon: Ban },
  { label: 'Payment Review', href: '/dashboard/admin/subscriptions/reconciliations', icon: AlertTriangle },
];

export function SubscriptionNavTabs() {
  const pathname = usePathname();

  return (
    <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-1.5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] overflow-x-auto">
      <nav aria-label="Subscription management views" className="flex items-center gap-1 min-w-max">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = tab.exact
            ? pathname === tab.href
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`);

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap',
                active
                  ? 'bg-[#2563EB] text-[#FFFFFF] shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-[#000000]',
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
