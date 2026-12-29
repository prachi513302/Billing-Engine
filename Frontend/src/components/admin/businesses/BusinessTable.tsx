'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Building2,
  ChevronLeft,
  ChevronRight,
  Eye,
} from 'lucide-react';
import { formatDate } from '@/types/admin-dashboard.types';
import {
  formatShortId,
  type BusinessListItem,
  type BusinessListPagination,
} from '@/types/admin/admin-business.types';
import { BusinessStatusBadge } from './BusinessStatusBadge';

export interface BusinessTableProps {
  businesses: BusinessListItem[];
  pagination?: BusinessListPagination;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
  onPageChange: (page: number) => void;
}

export function BusinessTable({
  businesses,
  pagination,
  isLoading,
  isFetching,
  isError,
  errorMessage,
  onRetry,
  onPageChange,
}: BusinessTableProps) {
  const page = pagination?.page ?? 1;
  const totalPages = pagination?.totalPages ?? 1;
  const total = pagination?.total ?? 0;
  const limit = pagination?.limit ?? 10;
  const startIndex = total === 0 ? 0 : (page - 1) * limit + 1;
  const endIndex = Math.min(page * limit, total);

  if (isLoading) {
    return (
      <div className="p-5 sm:p-6 space-y-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="h-12 w-full rounded-xl bg-slate-100 animate-pulse" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="m-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
      >
        <div className="flex items-center gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>{errorMessage || 'Failed to load businesses.'}</span>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
        >
          Retry
        </button>
      </div>
    );
  }

  if (businesses.length === 0) {
    return (
      <div className="px-6 py-14 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <Building2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold text-[#000000]">No businesses found</p>
        <p className="mt-1 text-xs text-[#000000]">
          Try adjusting your search query, status filter, or registration date range.
        </p>
      </div>
    );
  }

  return (
    <div className={isFetching ? 'opacity-75 transition-opacity' : 'transition-opacity'}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[920px] text-left text-sm">
          <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-[#000000] border-y border-slate-100">
            <tr>
              <th className="px-5 py-3">Business ID</th>
              <th className="px-4 py-3">Company Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Subscription</th>
              <th className="px-4 py-3">Registration Date</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {businesses.map((biz) => (
              <tr key={biz.id} className="transition-colors hover:bg-slate-50/70">
                <td
                  title={biz.id}
                  className="px-5 py-3.5 font-mono text-xs font-semibold text-[#000000] whitespace-nowrap"
                >
                  {formatShortId(biz.id)}
                </td>
                <td className="px-4 py-3.5 font-semibold text-[#000000] whitespace-nowrap">
                  {biz.companyName}
                </td>
                <td className="px-4 py-3.5 text-[#000000] whitespace-nowrap">{biz.email}</td>
                <td className="px-4 py-3.5 text-[#000000] whitespace-nowrap">{biz.phone}</td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  {biz.subscriptionPlan ? (
                    <span className="inline-flex items-center rounded-md bg-[#EFF6FF] border border-[#DBEAFE] px-2 py-0.5 text-xs font-medium text-[#2563EB]">
                      {biz.subscriptionPlan}
                    </span>
                  ) : (
                    <span className="text-xs text-[#000000]">No plan</span>
                  )}
                </td>
                <td className="px-4 py-3.5 text-[#000000] whitespace-nowrap">
                  {formatDate(biz.registrationDate)}
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  <BusinessStatusBadge status={biz.status} />
                </td>
                <td className="px-5 py-3.5 text-right whitespace-nowrap">
                  <Link
                    href={`/dashboard/admin/businesses/${biz.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#000000] hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>View Details</span>
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5">
        <p className="text-xs text-[#000000]">
          Showing <span className="font-semibold">{startIndex}</span>–
          <span className="font-semibold">{endIndex}</span> of{' '}
          <span className="font-semibold">{total.toLocaleString('en-IN')}</span> businesses
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-[#FFFFFF] px-2.5 text-xs font-semibold text-[#000000] hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Previous</span>
          </button>
          <span className="text-xs font-semibold text-[#000000] px-2">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-[#FFFFFF] px-2.5 text-xs font-semibold text-[#000000] hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
