'use client';

import React from 'react';
import {
  ArrowUpDown,
  Filter,
  RotateCcw,
  Search,
} from 'lucide-react';

export type TransactionStatusFilter = 'ALL' | 'SUCCESS' | 'PENDING' | 'FAILED' | 'REFUNDED';
export type TransactionSortBy = 'date' | 'amount';
export type SortOrder = 'asc' | 'desc';

export interface PlanOption {
  name: string;
  displayName: string;
}

export interface TransactionFilterValues {
  search: string;
  status: TransactionStatusFilter;
  paymentMethod: string;
  plan: string;
  startDate: string;
  endDate: string;
  sortBy: TransactionSortBy;
  sortOrder: SortOrder;
}

export interface TransactionFiltersProps {
  values: TransactionFilterValues;
  plans: PlanOption[];
  onChange: (patch: Partial<TransactionFilterValues>) => void;
  onReset: () => void;
}

const PAYMENT_METHODS = [
  { value: 'ALL', label: 'All Methods' },
  { value: 'UPI', label: 'UPI' },
  { value: 'CARD', label: 'Card' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'NET_BANKING', label: 'Net Banking' },
  { value: 'UNSPECIFIED', label: 'Unspecified' },
];

export function TransactionFilters({
  values,
  plans,
  onChange,
  onReset,
}: TransactionFiltersProps) {
  const hasFilters = Boolean(
    values.search.trim() ||
      values.status !== 'ALL' ||
      values.paymentMethod !== 'ALL' ||
      values.plan !== 'ALL' ||
      values.startDate ||
      values.endDate ||
      values.sortBy !== 'date' ||
      values.sortOrder !== 'desc',
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-4 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.04)] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
          <Filter className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
          <span>Search &amp; Filters</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-600">
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <select
              aria-label="Sort by"
              value={`${values.sortBy}:${values.sortOrder}`}
              onChange={(e) => {
                const [sortBy, sortOrder] = e.target.value.split(':') as [
                  TransactionSortBy,
                  SortOrder,
                ];
                onChange({ sortBy, sortOrder });
              }}
              className="h-8 rounded-lg border border-slate-200 bg-[#FFFFFF] px-2.5 text-xs font-medium text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
            >
              <option value="date:desc">Newest First</option>
              <option value="date:asc">Oldest First</option>
              <option value="amount:desc">Amount: High to Low</option>
              <option value="amount:asc">Amount: Low to High</option>
            </select>
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {/* Search */}
        <div className="relative sm:col-span-2 lg:col-span-1 xl:col-span-2">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={values.search}
            onChange={(e) => onChange({ search: e.target.value })}
            placeholder="Search Transaction ID or Business Name..."
            aria-label="Search Transaction ID or Business Name"
            className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] pl-9 pr-3 text-xs sm:text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
          />
        </div>

        {/* Status */}
        <select
          aria-label="Filter by status"
          value={values.status}
          onChange={(e) =>
            onChange({ status: e.target.value as TransactionStatusFilter })
          }
          className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-xs sm:text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
        >
          <option value="ALL">All Statuses</option>
          <option value="SUCCESS">Success</option>
          <option value="PENDING">Pending</option>
          <option value="FAILED">Failed</option>
          <option value="REFUNDED">Refunded</option>
        </select>

        {/* Payment Method */}
        <select
          aria-label="Filter by payment method"
          value={values.paymentMethod}
          onChange={(e) => onChange({ paymentMethod: e.target.value })}
          className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-xs sm:text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
        >
          {PAYMENT_METHODS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>

        {/* Subscription Plan */}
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

        {/* Date range inline container */}
        <div className="grid grid-cols-2 gap-2 sm:col-span-2 lg:col-span-3 xl:col-span-6">
          <div className="flex items-center gap-2">
            <label htmlFor="tx-start-date" className="shrink-0 text-xs font-medium text-slate-600">
              From
            </label>
            <input
              id="tx-start-date"
              type="date"
              value={values.startDate}
              max={values.endDate || undefined}
              onChange={(e) => onChange({ startDate: e.target.value })}
              className="h-9 w-full sm:w-auto rounded-lg border border-slate-200 bg-[#FFFFFF] px-2.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
            />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="tx-end-date" className="shrink-0 text-xs font-medium text-slate-600">
              To
            </label>
            <input
              id="tx-end-date"
              type="date"
              value={values.endDate}
              min={values.startDate || undefined}
              onChange={(e) => onChange({ endDate: e.target.value })}
              className="h-9 w-full sm:w-auto rounded-lg border border-slate-200 bg-[#FFFFFF] px-2.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
