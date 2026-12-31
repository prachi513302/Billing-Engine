'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CreditCard, ExternalLink, Loader2, Search } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { useCustomerPayments } from '@/hooks/customer/useCustomerPortal';
import type { CustomerPaymentStatus } from '@/types/customer/portal.types';
import {
  formatCustomerDateTime,
  formatCustomerMoney,
  formatStatusLabel,
  getStatusBadgeClasses,
} from './customer-format';

const STATUS_TABS: Array<{ value: 'ALL' | CustomerPaymentStatus; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'SUCCESS', label: 'Paid' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'FAILED', label: 'Failed' },
];

export function CustomerPaymentsContent() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<'ALL' | CustomerPaymentStatus>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  const paymentsQuery = useCustomerPayments({ page, limit: 10, status, search });
  const data = paymentsQuery.data;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Payments</h2>
        <p className="mt-1 text-sm text-slate-600">
          Review all payments made across businesses on BillSphere.
        </p>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => {
                  setStatus(tab.value);
                  setPage(1);
                }}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                  status === tab.value
                    ? 'bg-[#2563EB] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search plan, business, order ID..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>
            <Button type="submit" size="sm" variant="outline">
              Search
            </Button>
          </form>
        </div>
      </Card>

      {paymentsQuery.isError ? (
        <div className="space-y-3">
          <Alert variant="error">{extractAuthError(paymentsQuery.error).message}</Alert>
          <Button variant="outline" size="sm" onClick={() => void paymentsQuery.refetch()}>
            Try again
          </Button>
        </div>
      ) : paymentsQuery.isLoading || !data ? (
        <div className="flex justify-center py-16" role="status" aria-label="Loading payments">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" aria-hidden="true" />
        </div>
      ) : data.items.length === 0 ? (
        <Card className="px-6 py-14 text-center">
          <CreditCard className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-slate-900">No payments found</p>
          <p className="mt-1 text-xs text-slate-500">
            {status !== 'ALL' || search
              ? 'Try clearing your filters to see all payment transactions.'
              : 'Your completed and pending payments will appear here.'}
          </p>
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Item / Plan</th>
                <th className="px-4 py-3 font-semibold">Business</th>
                <th className="px-4 py-3 font-semibold">Reference</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold text-right">Amount</th>
                <th className="px-4 py-3 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-slate-900">{p.offeringName}</p>
                    <p className="text-xs text-slate-500">
                      {formatStatusLabel(p.offeringType)}
                      {p.billingPeriod ? ` · ${formatStatusLabel(p.billingPeriod)}` : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-slate-700">
                    {p.businessSlug ? (
                      <Link
                        href={`/store/${p.businessSlug}`}
                        className="inline-flex items-center gap-1 hover:text-[#2563EB]"
                      >
                        <span>{p.businessName}</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    ) : (
                      p.businessName
                    )}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                    {p.razorpayPaymentId ?? p.razorpayOrderId}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-600">
                    {formatCustomerDateTime(p.paidAt ?? p.createdAt)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold text-slate-900 tabular-nums">
                    {formatCustomerMoney(p.amount, p.currency)}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                        getStatusBadgeClasses(p.status),
                      )}
                    >
                      {formatStatusLabel(p.status)}
                    </span>
                    {p.failureReason && (
                      <p className="mt-1 text-[11px] text-rose-600">{p.failureReason}</p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {data && totalPages > 1 && (
        <div className="flex items-center justify-between gap-3 text-sm text-slate-600">
          <span>
            Showing {(data.page - 1) * data.limit + 1}–
            {Math.min(data.page * data.limit, data.total)} of {data.total}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((prev) => prev - 1)}
            >
              Previous
            </Button>
            <span className="px-2 text-xs font-medium">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((prev) => prev + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
