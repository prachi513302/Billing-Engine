'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  CreditCard,
  FileText,
  IndianRupee,
  Repeat,
  TrendingUp,
} from 'lucide-react';
import { cn } from '@/components/ui/cn';

const REPORT_TABS = [
  { href: '/dashboard/admin/reports', label: 'Overview', icon: BarChart3, exact: true },
  { href: '/dashboard/admin/reports/sales', label: 'Sales', icon: TrendingUp },
  { href: '/dashboard/admin/reports/revenue', label: 'Revenue', icon: IndianRupee },
  { href: '/dashboard/admin/reports/invoices', label: 'Invoices', icon: FileText },
  { href: '/dashboard/admin/reports/payments', label: 'Payments', icon: CreditCard },
  { href: '/dashboard/admin/reports/subscriptions', label: 'Subscriptions', icon: Repeat },
];

export function ReportNavTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Reports navigation"
      className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-[#FFFFFF] p-1.5 shadow-[0_1px_4px_rgba(15,23,42,0.04)]"
    >
      {REPORT_TABS.map((tab) => {
        const Icon = tab.icon;
        const active = tab.exact
          ? pathname === tab.href
          : pathname.startsWith(tab.href);

        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all whitespace-nowrap',
              active
                ? 'bg-[#2563EB] text-[#FFFFFF] shadow-[0_4px_12px_-4px_rgba(37,99,235,0.45)]'
                : 'text-slate-600 hover:bg-[#EFF6FF] hover:text-[#2563EB]',
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
