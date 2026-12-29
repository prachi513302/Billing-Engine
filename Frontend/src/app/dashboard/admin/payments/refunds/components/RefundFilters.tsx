'use client';

import React from 'react';
import { Filter, RotateCcw, Search } from 'lucide-react';
import type {
  RefundFilterValues,
  RefundPlanOption,
  RefundStatusFilter,
} from '../types/refund.types';

export interface RefundFiltersProps {
  values: RefundFilterValues;
  plans: RefundPlanOption[];
  onChange: (patch: Partial<RefundFilterValues>) => void;
  onReset: () => void;
}

export function RefundFilters({
  values,
  plans,
  onChange,
  onReset,
}: RefundFiltersProps) {
  const hasFilters = Boolean(
    values.search.trim() ||
      values.status !== 'ALL' ||
      values.plan !== 'ALL' ||
      values.startDate ||
      values.endDate,
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-4 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.04)] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
          <Filter className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
          <span>Search &amp; Filters</span>
        </div>

        {hasFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {/* Search */}
        <div className="relative sm:col-span-2 lg:col-span-2">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={values.search}
            onChange={(e) => onChange({ search: e.target.value })}
            placeholder="Search Refund ID, Transaction ID, or Business Name..."
            aria-label="Search Refund ID, Transaction ID, or Business Name"
            className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] pl-9 pr-3 text-xs sm:text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
          />
        </div>

        {/* Status */}
        <select
          aria-label="Filter by refund status"
          value={values.status}
          onChange={(e) => onChange({ status: e.target.value as RefundStatusFilter })}
          className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-xs sm:text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
        >
          <option value="ALL">All Statuses</option>
          <option value="REQUESTED">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="PROCESSING">Processing</option>
          <option value="COMPLETED">Completed</option>
          <option value="REJECTED">Rejected</option>
          <option value="FAILED">Failed</option>
        </select>

        {/* Plan */}
        <select
          aria-label="Filter by subscription plan"
          value={values.plan}
          onChange={(e) => onChange({ plan: e.target.value })}
          className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-xs sm:text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
        >
          <option value="ALL">All Plans</option>
          {plans.map((p) => (
            <option key={p.name} value={p.name}>
              {p.displayName}
            </option>
          ))}
        </select>

        {/* Date range */}
        <div className="grid grid-cols-2 gap-2">
          <input
            type="date"
            aria-label="Start date"
            value={values.startDate}
            max={values.endDate || undefined}
            onChange={(e) => onChange({ startDate: e.target.value })}
            className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-2 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
          />
          <input
            type="date"
            aria-label="End date"
            value={values.endDate}
            min={values.startDate || undefined}
            onChange={(e) => onChange({ endDate: e.target.value })}
            className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-2 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
          />
        </div>
      </div>
    </section>
  );
}
