'use client';

import React from 'react';
import { RotateCcw, Search, X } from 'lucide-react';
import type { InvoiceStatus } from '@/types/invoice.types';

export interface InvoiceFiltersState {
  search: string;
  status: 'ALL' | InvoiceStatus;
  paymentStatus: 'ALL' | 'PAID' | 'UNPAID' | 'PARTIALLY_PAID';
  startDate: string;
  endDate: string;
  billingPeriodStart: string;
  billingPeriodEnd: string;
  minAmount: string;
  maxAmount: string;
  sortBy: 'createdAt' | 'invoiceDate' | 'dueDate' | 'totalAmount' | 'balanceDue' | 'invoiceNumber';
  sortOrder: 'asc' | 'desc';
}

export const DEFAULT_INVOICE_FILTERS: InvoiceFiltersState = {
  search: '',
  status: 'ALL',
  paymentStatus: 'ALL',
  startDate: '',
  endDate: '',
  billingPeriodStart: '',
  billingPeriodEnd: '',
  minAmount: '',
  maxAmount: '',
  sortBy: 'createdAt',
  sortOrder: 'desc',
};

export function InvoiceFilters({
  filters,
  hideStatus = false,
  onChange,
  onReset,
}: {
  filters: InvoiceFiltersState;
  hideStatus?: boolean;
  onChange: (patch: Partial<InvoiceFiltersState>) => void;
  onReset: () => void;
}) {
  const hasFilters = Boolean(
    filters.search.trim() ||
      (!hideStatus && filters.status !== 'ALL') ||
      filters.paymentStatus !== 'ALL' ||
      filters.startDate ||
      filters.endDate ||
      filters.billingPeriodStart ||
      filters.billingPeriodEnd ||
      filters.minAmount ||
      filters.maxAmount,
  );

  return (
    <div className="p-4 sm:p-5 space-y-3 border-b border-slate-100">
      <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onChange({ search: e.target.value })}
            placeholder="Search by invoice number or business name..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] pl-10 pr-9 text-sm text-[#000000] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => onChange({ search: '' })}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!hideStatus && (
            <select
              value={filters.status}
              onChange={(e) => onChange({ status: e.target.value as 'ALL' | InvoiceStatus })}
              aria-label="Filter by invoice status"
              className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-[#000000]"
            >
              <option value="ALL">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="ISSUED">Issued</option>
              <option value="PAID">Paid</option>
              <option value="UNPAID">Unpaid</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
              <option value="OVERDUE">Overdue</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          )}

          <select
            value={filters.paymentStatus}
            onChange={(e) =>
              onChange({
                paymentStatus: e.target.value as 'ALL' | 'PAID' | 'UNPAID' | 'PARTIALLY_PAID',
              })
            }
            aria-label="Filter by payment status"
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-[#000000]"
          >
            <option value="ALL">All Payment States</option>
            <option value="PAID">Paid</option>
            <option value="PARTIALLY_PAID">Partially Paid</option>
            <option value="UNPAID">Unpaid</option>
          </select>

          <select
            value={`${filters.sortBy}:${filters.sortOrder}`}
            onChange={(e) => {
              const [sortBy, sortOrder] = e.target.value.split(':') as [
                InvoiceFiltersState['sortBy'],
                'asc' | 'desc',
              ];
              onChange({ sortBy, sortOrder });
            }}
            aria-label="Sort invoices"
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-[#000000]"
          >
            <option value="createdAt:desc">Newest First</option>
            <option value="invoiceDate:desc">Invoice Date (Latest)</option>
            <option value="dueDate:asc">Due Date (Earliest)</option>
            <option value="totalAmount:desc">Amount (High → Low)</option>
            <option value="balanceDue:desc">Balance Due (High → Low)</option>
            <option value="invoiceNumber:asc">Invoice Number (A–Z)</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-slate-700">Invoice Date:</span>
          <input
            type="date"
            value={filters.startDate}
            onChange={(e) => onChange({ startDate: e.target.value })}
            aria-label="Invoice date from"
            className="h-9 rounded-xl border border-slate-200 px-2.5"
          />
          <span className="text-slate-400">to</span>
          <input
            type="date"
            value={filters.endDate}
            onChange={(e) => onChange({ endDate: e.target.value })}
            aria-label="Invoice date to"
            className="h-9 rounded-xl border border-slate-200 px-2.5"
          />

          <span className="font-semibold text-slate-700 ml-2">Amount:</span>
          <input
            type="number"
            min={0}
            value={filters.minAmount}
            onChange={(e) => onChange({ minAmount: e.target.value })}
            placeholder="Min"
            className="h-9 w-24 rounded-xl border border-slate-200 px-2.5"
          />
          <input
            type="number"
            min={0}
            value={filters.maxAmount}
            onChange={(e) => onChange({ maxAmount: e.target.value })}
            placeholder="Max"
            className="h-9 w-24 rounded-xl border border-slate-200 px-2.5"
          />
        </div>

        {hasFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 font-semibold text-[#000000] hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear Filters
          </button>
        )}
      </div>
    </div>
  );
}
