'use client';

import React from 'react';
import { Calendar, Filter, RotateCcw, Search } from 'lucide-react';
import type { BusinessOption, DatePreset, ReportFilterParams } from '@/types/report.types';

export interface FilterOption {
  value: string;
  label: string;
}

export interface ReportFiltersProps {
  filters: ReportFilterParams;
  preset: DatePreset;
  onPresetChange: (preset: DatePreset, startDate?: string, endDate?: string) => void;
  onFilterChange: (patch: Partial<ReportFilterParams>) => void;
  onReset: () => void;
  businesses?: BusinessOption[];
  statusOptions?: FilterOption[];
  showPaymentMethod?: boolean;
  showSubscriptionScope?: boolean;
  searchPlaceholder?: string;
}

const DATE_PRESETS: Array<{ value: DatePreset; label: string }> = [
  { value: 'all', label: 'All Time' },
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'last7', label: 'Last 7 Days' },
  { value: 'last30', label: 'Last 30 Days' },
  { value: 'thisMonth', label: 'This Month' },
  { value: 'lastMonth', label: 'Last Month' },
  { value: 'thisYear', label: 'This Year' },
  { value: 'custom', label: 'Custom Date Range' },
];

const PAYMENT_METHOD_OPTIONS: FilterOption[] = [
  { value: 'ALL', label: 'All Methods' },
  { value: 'UPI', label: 'UPI' },
  { value: 'CARD', label: 'Card' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'NET_BANKING', label: 'Net Banking' },
  { value: 'CASH', label: 'Cash' },
  { value: 'DIRECT', label: 'Direct / Unallocated' },
];

function toYmd(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function resolveDatePreset(preset: DatePreset): { startDate?: string; endDate?: string } {
  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  switch (preset) {
    case 'today': {
      const s = toYmd(todayUtc);
      return { startDate: s, endDate: s };
    }
    case 'yesterday': {
      const y = new Date(todayUtc.getTime() - 86_400_000);
      const s = toYmd(y);
      return { startDate: s, endDate: s };
    }
    case 'last7': {
      const s = new Date(todayUtc.getTime() - 6 * 86_400_000);
      return { startDate: toYmd(s), endDate: toYmd(todayUtc) };
    }
    case 'last30': {
      const s = new Date(todayUtc.getTime() - 29 * 86_400_000);
      return { startDate: toYmd(s), endDate: toYmd(todayUtc) };
    }
    case 'thisMonth': {
      const s = new Date(Date.UTC(todayUtc.getUTCFullYear(), todayUtc.getUTCMonth(), 1));
      return { startDate: toYmd(s), endDate: toYmd(todayUtc) };
    }
    case 'lastMonth': {
      const s = new Date(Date.UTC(todayUtc.getUTCFullYear(), todayUtc.getUTCMonth() - 1, 1));
      const e = new Date(Date.UTC(todayUtc.getUTCFullYear(), todayUtc.getUTCMonth(), 0));
      return { startDate: toYmd(s), endDate: toYmd(e) };
    }
    case 'thisYear': {
      const s = new Date(Date.UTC(todayUtc.getUTCFullYear(), 0, 1));
      return { startDate: toYmd(s), endDate: toYmd(todayUtc) };
    }
    case 'all':
    default:
      return { startDate: undefined, endDate: undefined };
  }
}

export function ReportFilters({
  filters,
  preset,
  onPresetChange,
  onFilterChange,
  onReset,
  businesses = [],
  statusOptions,
  showPaymentMethod = false,
  showSubscriptionScope = false,
  searchPlaceholder = 'Search records...',
}: ReportFiltersProps) {
  const hasActiveFilters = Boolean(
    preset !== 'all' ||
      filters.startDate ||
      filters.endDate ||
      (filters.businessId && filters.businessId !== 'ALL') ||
      (filters.status && filters.status !== 'ALL') ||
      (filters.paymentMethod && filters.paymentMethod !== 'ALL') ||
      (filters.subscriptionScope && filters.subscriptionScope !== 'all') ||
      filters.search?.trim(),
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-4 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.04)] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
          <Filter className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
          <span>Report Filters</span>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear Filters</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-3">
        {/* Search */}
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filters.search ?? ''}
            onChange={(e) => onFilterChange({ search: e.target.value, page: 1 })}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] pl-9 pr-3 text-xs sm:text-sm text-[#0F172A] placeholder:text-slate-400 transition-colors focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
          />
        </div>

        {/* Date Preset */}
        <div className="relative">
          <Calendar
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <select
            aria-label="Date range preset"
            value={preset}
            onChange={(e) => {
              const nextPreset = e.target.value as DatePreset;
              if (nextPreset === 'custom') {
                onPresetChange(nextPreset, filters.startDate, filters.endDate);
              } else {
                const range = resolveDatePreset(nextPreset);
                onPresetChange(nextPreset, range.startDate, range.endDate);
              }
            }}
            className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] pl-9 pr-3 text-xs sm:text-sm text-[#0F172A] transition-colors focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
          >
            {DATE_PRESETS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        {/* Business Selection */}
        <select
          aria-label="Filter by business"
          value={filters.businessId ?? 'ALL'}
          onChange={(e) =>
            onFilterChange({
              businessId: e.target.value === 'ALL' ? undefined : e.target.value,
              page: 1,
            })
          }
          className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-xs sm:text-sm text-[#0F172A] transition-colors focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
        >
          <option value="ALL">All Businesses</option>
          {businesses.map((biz) => (
            <option key={biz.id} value={biz.id}>
              {biz.name}
            </option>
          ))}
        </select>

        {/* Status Filter */}
        {statusOptions && statusOptions.length > 0 && (
          <select
            aria-label="Filter by status"
            value={filters.status ?? 'ALL'}
            onChange={(e) =>
              onFilterChange({
                status: e.target.value === 'ALL' ? undefined : e.target.value,
                page: 1,
              })
            }
            className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-xs sm:text-sm text-[#0F172A] transition-colors focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
          >
            {statusOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )}

        {/* Payment Method Filter */}
        {showPaymentMethod && (
          <select
            aria-label="Filter by payment method"
            value={filters.paymentMethod ?? 'ALL'}
            onChange={(e) =>
              onFilterChange({
                paymentMethod: e.target.value === 'ALL' ? undefined : e.target.value,
                page: 1,
              })
            }
            className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-xs sm:text-sm text-[#0F172A] transition-colors focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
          >
            {PAYMENT_METHOD_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )}

        {/* Subscription Scope Filter */}
        {showSubscriptionScope && (
          <select
            aria-label="Filter by subscription scope"
            value={filters.subscriptionScope ?? 'all'}
            onChange={(e) =>
              onFilterChange({
                subscriptionScope: e.target.value as 'all' | 'customer' | 'business',
                page: 1,
              })
            }
            className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-xs sm:text-sm text-[#0F172A] transition-colors focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
          >
            <option value="all">All Subscriptions</option>
            <option value="customer">Customer Subscriptions</option>
            <option value="business">Business Tenant Subscriptions</option>
          </select>
        )}
      </div>

      {/* Custom Date Pickers */}
      {preset === 'custom' && (
        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
          <div className="flex items-center gap-2">
            <label htmlFor="report-start-date" className="text-xs font-medium text-slate-600">
              Start Date
            </label>
            <input
              id="report-start-date"
              type="date"
              value={filters.startDate ?? ''}
              max={filters.endDate || undefined}
              onChange={(e) =>
                onFilterChange({ startDate: e.target.value || undefined, page: 1 })
              }
              className="h-9 rounded-lg border border-slate-200 bg-[#FFFFFF] px-2.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
            />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="report-end-date" className="text-xs font-medium text-slate-600">
              End Date
            </label>
            <input
              id="report-end-date"
              type="date"
              value={filters.endDate ?? ''}
              min={filters.startDate || undefined}
              onChange={(e) =>
                onFilterChange({ endDate: e.target.value || undefined, page: 1 })
              }
              className="h-9 rounded-lg border border-slate-200 bg-[#FFFFFF] px-2.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
            />
          </div>
        </div>
      )}
    </section>
  );
}
