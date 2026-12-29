'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  FileEdit,
  FileMinus,
  FileText,
  History,
  LayoutGrid,
  Send,
  Settings,
  Split,
} from 'lucide-react';
import { cn } from '@/components/ui/cn';

const TABS = [
  { label: 'Overview & All', href: '/dashboard/admin/invoices', icon: LayoutGrid, exact: true },
  { label: 'Drafts', href: '/dashboard/admin/invoices/drafts', icon: FileEdit },
  { label: 'Issued', href: '/dashboard/admin/invoices/issued', icon: Send },
  { label: 'Paid', href: '/dashboard/admin/invoices/paid', icon: CheckCircle2 },
  { label: 'Unpaid', href: '/dashboard/admin/invoices/unpaid', icon: Clock },
  { label: 'Partially Paid', href: '/dashboard/admin/invoices/partially-paid', icon: Split },
  { label: 'Overdue', href: '/dashboard/admin/invoices/overdue', icon: AlertTriangle },
  { label: 'Cancelled', href: '/dashboard/admin/invoices/cancelled', icon: Ban },
  { label: 'Credit Notes', href: '/dashboard/admin/invoices/credit-notes', icon: FileMinus },
  { label: 'History', href: '/dashboard/admin/invoices/history', icon: History },
  { label: 'Settings', href: '/dashboard/admin/invoices/settings', icon: Settings },
  { label: 'API Docs', href: 'http://localhost:4000/api/docs', icon: FileText, external: true },
];

export function InvoiceNavTabs() {
  const pathname = usePathname();

  return (
    <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-1.5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] overflow-x-auto">
      <nav aria-label="Invoice management views" className="flex items-center gap-1 min-w-max">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          if (tab.external) {
            return (
              <a
                key={tab.href}
                href={tab.href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-[#2563EB] whitespace-nowrap"
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
              </a>
            );
          }

          const active = tab.exact
            ? pathname === tab.href
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`);

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap',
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
