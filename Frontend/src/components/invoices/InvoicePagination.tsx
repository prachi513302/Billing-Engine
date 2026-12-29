'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PaginationMeta } from '@/types/invoice.types';

export function InvoicePagination({
  pagination,
  onPageChange,
  itemLabel = 'invoices',
}: {
  pagination?: PaginationMeta;
  onPageChange: (page: number) => void;
  itemLabel?: string;
}) {
  if (!pagination || pagination.total === 0) return null;
  const { page, limit, total, totalPages } = pagination;
  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5 text-xs">
      <p className="text-slate-600">
        Showing <span className="font-semibold text-[#000000]">{start}</span> to{' '}
        <span className="font-semibold text-[#000000]">{end}</span> of{' '}
        <span className="font-semibold text-[#000000]">{total}</span> {itemLabel}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-[#FFFFFF] px-3 font-semibold text-[#000000] hover:bg-slate-50 disabled:opacity-50"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Previous
        </button>
        <span className="px-1 font-semibold text-[#000000]">
          Page {page} of {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-[#FFFFFF] px-3 font-semibold text-[#000000] hover:bg-slate-50 disabled:opacity-50"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
