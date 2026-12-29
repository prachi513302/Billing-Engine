'use client';

import React from 'react';
import { ArrowUpDown, RotateCcw } from 'lucide-react';
import type {
  BusinessStatusFilter,
  SortOrder,
} from '@/types/admin/admin-business.types';

export interface BusinessFiltersProps {
  status: BusinessStatusFilter;
  startDate: string;
  endDate: string;
  sortOrder: SortOrder;
  hasActiveFilters: boolean;
  onStatusChange: (status: BusinessStatusFilter) => void;
  onStartDateChange: (date: string) => void;
  onEndDateChange: (date: string) => void;
  onSortOrderToggle: () => void;
  onReset: () => void;
}

export function BusinessFilters({
  status,
  startDate,
  endDate,
  sortOrder,
  hasActiveFilters,
  onStatusChange,
  onStartDateChange,
  onEndDateChange,
  onSortOrderToggle,
  onReset,
}: BusinessFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <select
        value={status}
        onChange={(e) => onStatusChange(e.target.value as BusinessStatusFilter)}
        aria-label="Filter by business status"
        className="h-10 rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-sm text-[#000000] transition-all hover:border-[#93C5FD] focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
      >
        <option value="ALL">All Statuses</option>
        <option value="ACTIVE">Active</option>
        <option value="INACTIVE">Inactive</option>
        <option value="SUSPENDED">Suspended</option>
      </select>

      <div className="flex items-center gap-1.5">
        <label htmlFor="biz-filter-start" className="text-xs font-medium text-[#000000] sr-only">
          Start Date
        </label>
        <input
          id="biz-filter-start"
          type="date"
          value={startDate}
          max={endDate || undefined}
          onChange={(e) => onStartDateChange(e.target.value)}
          aria-label="Registration start date"
          className="h-10 rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-sm text-[#000000] transition-all hover:border-[#93C5FD] focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
        />
        <span className="text-xs text-[#000000]">to</span>
        <label htmlFor="biz-filter-end" className="text-xs font-medium text-[#000000] sr-only">
          End Date
        </label>
        <input
          id="biz-filter-end"
          type="date"
          value={endDate}
          min={startDate || undefined}
          onChange={(e) => onEndDateChange(e.target.value)}
          aria-label="Registration end date"
          className="h-10 rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-sm text-[#000000] transition-all hover:border-[#93C5FD] focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
        />
      </div>

      <button
        type="button"
        onClick={onSortOrderToggle}
        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-xs font-semibold text-[#000000] hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors"
      >
        <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Date: {sortOrder === 'desc' ? 'Newest' : 'Oldest'}</span>
      </button>

      {hasActiveFilters && (
        <button
          type="button"
          onClick={onReset}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-[#000000] hover:bg-slate-100 transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset Filters</span>
        </button>
      )}
    </div>
  );
}
