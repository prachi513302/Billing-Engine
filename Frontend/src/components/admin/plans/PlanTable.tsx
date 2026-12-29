'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Layers,
  PauseCircle,
} from 'lucide-react';
import { formatShortId } from '@/types/admin/admin-business.types';
import { formatINR } from '@/types/admin-dashboard.types';
import {
  formatBillingCycles,
  formatLimit,
  getCategoryLabel,
  type Plan,
} from '@/types/admin/admin-plan.types';
import { PlanStatusBadge } from './PlanStatusBadge';

export interface PlanTableProps {
  plans: Plan[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
  onPageChange: (page: number) => void;
  onToggleStatus: (plan: Plan) => void;
}

export function PlanTable({
  plans,
  pagination,
  isLoading,
  isFetching,
  isError,
  errorMessage,
  onRetry,
  onPageChange,
  onToggleStatus,
}: PlanTableProps) {
  const page = pagination?.page ?? 1;
  const totalPages = pagination?.totalPages ?? 1;
  const total = pagination?.total ?? 0;
  const limit = pagination?.limit ?? 10;
  const startIndex = total === 0 ? 0 : (page - 1) * limit + 1;
  const endIndex = Math.min(page * limit, total);

  if (isLoading) {
    return (
      <div className="p-5 sm:p-6 space-y-3">
        {Array.from({ length: 5 }).map((_, idx) => (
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
          <span>{errorMessage || 'Failed to load plans.'}</span>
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

  if (plans.length === 0) {
    return (
      <div className="px-6 py-14 text-center space-y-2">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <Layers className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold text-[#000000]">No plans found</p>
        <p className="text-xs text-[#000000]">
          Create your first subscription plan or adjust your search and filter criteria.
        </p>
        <div className="pt-2">
          <Link
            href="/dashboard/admin/plans/create"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8]"
          >
            Create Plan
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={isFetching ? 'opacity-75 transition-opacity' : 'transition-opacity'}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1220px] text-left text-sm">
          <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-[#000000] border-y border-slate-100">
            <tr>
              <th className="px-5 py-3">Plan ID</th>
              <th className="px-4 py-3">Plan Name</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Monthly Price</th>
              <th className="px-4 py-3">Annual Price</th>
              <th className="px-4 py-3">Billing Cycles</th>
              <th className="px-4 py-3">Max Users</th>
              <th className="px-4 py-3">Max Clients</th>
              <th className="px-4 py-3">Max Invoices</th>
              <th className="px-4 py-3 text-center">Subscribers</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {plans.map((plan) => (
              <tr key={plan.id} className="transition-colors hover:bg-slate-50/70">
                <td
                  title={plan.id}
                  className="px-5 py-3.5 font-mono text-xs font-semibold text-[#000000] whitespace-nowrap"
                >
                  {formatShortId(plan.id)}
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  <p className="font-semibold text-[#000000]">{plan.displayName}</p>
                  <p className="text-[11px] font-mono text-[#000000]">{plan.name}</p>
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-[#000000]">
                    {getCategoryLabel(plan.businessCategory)}
                  </span>
                </td>
                <td className="px-4 py-3.5 font-semibold text-[#000000] whitespace-nowrap">
                  {plan.allowMonthly ? formatINR(plan.monthlyPrice) : '—'}
                </td>
                <td className="px-4 py-3.5 font-semibold text-[#000000] whitespace-nowrap">
                  {plan.allowAnnual ? formatINR(plan.annualPrice) : '—'}
                </td>
                <td className="px-4 py-3.5 text-xs font-medium text-[#000000] whitespace-nowrap">
                  {formatBillingCycles(plan.allowMonthly, plan.allowAnnual)}
                </td>
                <td className="px-4 py-3.5 text-xs font-medium text-[#000000] whitespace-nowrap">
                  {formatLimit(plan.maxUsers)}
                </td>
                <td className="px-4 py-3.5 text-xs font-medium text-[#000000] whitespace-nowrap">
                  {formatLimit(plan.maxClients)}
                </td>
                <td className="px-4 py-3.5 text-xs font-medium text-[#000000] whitespace-nowrap">
                  {formatLimit(plan.maxInvoices, '/mo')}
                </td>
                <td className="px-4 py-3.5 text-center font-semibold text-[#000000] whitespace-nowrap">
                  {plan.subscribedBusinesses.toLocaleString('en-IN')}
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  <PlanStatusBadge status={plan.status} />
                </td>
                <td className="px-5 py-3.5 text-right whitespace-nowrap">
                  <div className="inline-flex items-center justify-end gap-1.5">
                    <Link
                      href={`/dashboard/admin/plans/${plan.id}`}
                      title="View details"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-[#FFFFFF] text-[#000000] hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <Link
                      href={`/dashboard/admin/plans/${plan.id}/edit`}
                      title="Edit plan"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-[#FFFFFF] text-[#000000] hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => onToggleStatus(plan)}
                      title={plan.status === 'ACTIVE' ? 'Deactivate plan' : 'Activate plan'}
                      className={
                        plan.status === 'ACTIVE'
                          ? 'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 transition-colors'
                          : 'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors'
                      }
                    >
                      {plan.status === 'ACTIVE' ? (
                        <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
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
          <span className="font-semibold">{total.toLocaleString('en-IN')}</span> plans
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
