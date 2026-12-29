'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, Building2, Eye, X } from 'lucide-react';
import { cn } from '@/components/ui/cn';
import {
  formatDate,
  type BusinessStatus,
  type RecentBusiness,
} from '@/types/admin-dashboard.types';

export interface RecentBusinessesProps {
  businesses: RecentBusiness[];
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

const BUSINESS_STATUS_META: Record<
  BusinessStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  ACTIVE: {
    label: 'Active',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  PENDING_VERIFICATION: {
    label: 'Pending',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  SUSPENDED: {
    label: 'Suspended',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    dotClass: 'bg-red-500',
  },
};

export function RecentBusinesses({
  businesses,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}: RecentBusinessesProps) {
  const [selectedBusiness, setSelectedBusiness] = useState<RecentBusiness | null>(null);

  return (
    <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 px-5 sm:px-6 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
            <Building2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-[#000000]">Recent Businesses</h2>
            <p className="text-xs text-[#000000]">Latest 10 registered business accounts</p>
          </div>
        </div>
        <Link
          href="/dashboard/admin/businesses"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition-colors w-fit"
        >
          <span>View All</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {isLoading ? (
        <div className="p-5 sm:p-6 space-y-3">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="h-10 w-full rounded-lg bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="m-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{errorMessage || 'Failed to load recent businesses.'}</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="rounded-lg border border-red-200 bg-white px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              Retry
            </button>
          )}
        </div>
      ) : businesses.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-medium text-[#000000]">No businesses registered yet</p>
          <p className="mt-1 text-xs text-[#000000]">
            Newly registered business accounts will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-[#000000] border-b border-slate-100">
              <tr>
                <th className="px-5 sm:px-6 py-3">Business Name</th>
                <th className="px-4 py-3">Business Email</th>
                <th className="px-4 py-3">Registration Date</th>
                <th className="px-4 py-3">Subscription Plan</th>
                <th className="px-4 py-3">Business Status</th>
                <th className="px-5 sm:px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {businesses.map((biz) => {
                const statusMeta =
                  BUSINESS_STATUS_META[biz.status] ?? BUSINESS_STATUS_META.PENDING_VERIFICATION;
                return (
                  <tr
                    key={biz.id}
                    className="transition-colors hover:bg-slate-50/70"
                  >
                    <td className="px-5 sm:px-6 py-3.5 font-semibold text-[#000000] whitespace-nowrap">
                      {biz.name}
                    </td>
                    <td className="px-4 py-3.5 text-[#000000] whitespace-nowrap">{biz.email}</td>
                    <td className="px-4 py-3.5 text-[#000000] whitespace-nowrap">
                      {formatDate(biz.registeredAt)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {biz.subscriptionPlan ? (
                        <span className="inline-flex items-center rounded-md bg-[#EFF6FF] border border-[#DBEAFE] px-2 py-0.5 text-xs font-medium text-[#2563EB]">
                          {biz.subscriptionPlan}
                        </span>
                      ) : (
                        <span className="text-xs text-[#000000]">No plan</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                          statusMeta.badgeClass,
                        )}
                      >
                        <span
                          className={cn('h-1.5 w-1.5 rounded-full', statusMeta.dotClass)}
                          aria-hidden="true"
                        />
                        {statusMeta.label}
                      </span>
                    </td>
                    <td className="px-5 sm:px-6 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedBusiness(biz)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-semibold text-[#000000] hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>View Details</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Lightweight Details Modal */}
      {selectedBusiness && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="biz-details-title"
          onClick={() => setSelectedBusiness(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-[#FFFFFF] p-6 shadow-xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="biz-details-title" className="text-lg font-bold text-[#000000]">
                  {selectedBusiness.name}
                </h3>
                <p className="text-xs text-[#000000] mt-0.5">{selectedBusiness.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBusiness(null)}
                aria-label="Close details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#0F172A] transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <dt className="text-[11px] font-medium text-[#000000]">Registered Date</dt>
                <dd className="mt-1 font-semibold text-[#000000]">
                  {formatDate(selectedBusiness.registeredAt)}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <dt className="text-[11px] font-medium text-[#000000]">Subscription Plan</dt>
                <dd className="mt-1 font-semibold text-[#000000]">
                  {selectedBusiness.subscriptionPlan ?? 'No plan assigned'}
                </dd>
              </div>
              <div className="col-span-2 rounded-xl border border-slate-100 bg-slate-50 p-3">
                <dt className="text-[11px] font-medium text-[#000000]">Business Status</dt>
                <dd className="mt-1">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                      (
                        BUSINESS_STATUS_META[selectedBusiness.status] ??
                        BUSINESS_STATUS_META.PENDING_VERIFICATION
                      ).badgeClass,
                    )}
                  >
                    {
                      (
                        BUSINESS_STATUS_META[selectedBusiness.status] ??
                        BUSINESS_STATUS_META.PENDING_VERIFICATION
                      ).label
                    }
                  </span>
                </dd>
              </div>
            </dl>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedBusiness(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-[#000000] hover:bg-slate-50"
              >
                Close
              </button>
              <Link
                href="/dashboard/admin/businesses"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8]"
              >
                <span>Open Businesses</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
