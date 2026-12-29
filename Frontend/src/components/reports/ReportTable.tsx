'use client';

import React from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Inbox,
} from 'lucide-react';
import { cn } from '@/components/ui/cn';
import type { Pagination, SortOrder } from '@/types/report.types';

export interface ReportTableColumn<T> {
  key: string;
  label: string;
  sortKey?: string;
  align?: 'left' | 'right' | 'center';
  render: (row: T) => React.ReactNode;
}

export interface ReportTableProps<T extends { id: string }> {
  title: string;
  columns: ReportTableColumn<T>[];
  rows: T[];
  pagination?: Pagination;
  isLoading: boolean;
  isFetching?: boolean;
  isError: boolean;
  errorMessage?: string;
  emptyMessage?: string;
  sortBy?: string;
  sortOrder?: SortOrder;
  onSort?: (sortKey: string) => void;
  onPageChange: (page: number) => void;
  onRetry: () => void;
}

export function ReportTable<T extends { id: string }>({
  title,
  columns,
  rows,
  pagination,
  isLoading,
  isFetching = false,
  isError,
  errorMessage,
  emptyMessage = 'No records match the current filters.',
  sortBy,
  sortOrder = 'desc',
  onSort,
  onPageChange,
  onRetry,
}: ReportTableProps<T>) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
        <h3 className="text-sm font-bold text-[#0F172A]">{title}</h3>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          {isFetching && !isLoading && (
            <span className="inline-flex items-center rounded-full bg-[#EFF6FF] px-2 py-0.5 font-medium text-[#2563EB]">
              Updating...
            </span>
          )}
          {pagination && <span>{pagination.total.toLocaleString('en-IN')} records</span>}
        </div>
      </div>

      {isError ? (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-6 text-sm text-red-700 bg-red-50/70"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
            <span>{errorMessage || 'Failed to load report data.'}</span>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="w-fit rounded-lg border border-red-200 bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs sm:text-sm">
            <thead className="bg-slate-50/90">
              <tr>
                {columns.map((col) => {
                  const sortable = Boolean(col.sortKey && onSort);
                  const isSorted = sortable && sortBy === col.sortKey;
                  return (
                    <th
                      key={col.key}
                      scope="col"
                      className={cn(
                        'whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-600',
                        col.align === 'right' && 'text-right',
                        col.align === 'center' && 'text-center',
                      )}
                    >
                      {sortable ? (
                        <button
                          type="button"
                          onClick={() => onSort?.(col.sortKey!)}
                          className={cn(
                            'inline-flex items-center gap-1 hover:text-[#2563EB] transition-colors',
                            col.align === 'right' && 'flex-row-reverse',
                          )}
                        >
                          <span>{col.label}</span>
                          {isSorted ? (
                            sortOrder === 'asc' ? (
                              <ArrowUp className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                            ) : (
                              <ArrowDown className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                            )
                          ) : (
                            <ArrowUpDown className="h-3 w-3 text-slate-400" aria-hidden="true" />
                          )}
                        </button>
                      ) : (
                        col.label
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-[#FFFFFF]">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, rIdx) => (
                  <tr key={rIdx}>
                    {columns.map((col) => (
                      <td key={col.key} className="px-4 py-3.5">
                        <div className="h-4 w-24 animate-pulse rounded bg-slate-200/80" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-12 text-center">
                    <div className="mx-auto flex max-w-xs flex-col items-center gap-2 text-slate-500">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                        <Inbox className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <p className="text-sm font-semibold text-slate-700">No data found</p>
                      <p className="text-xs text-slate-500">{emptyMessage}</p>
                    </div>
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={row.id}
                    className="transition-colors hover:bg-[#EFF6FF]/35"
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          'whitespace-nowrap px-4 py-3 text-slate-800',
                          col.align === 'right' && 'text-right tabular-nums',
                          col.align === 'center' && 'text-center',
                        )}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {pagination && pagination.totalPages > 1 && !isError && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-600 sm:px-5">
          <span>
            Page <strong className="text-[#0F172A]">{pagination.page}</strong> of{' '}
            <strong className="text-[#0F172A]">{pagination.totalPages}</strong> (
            {pagination.total.toLocaleString('en-IN')} total)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={pagination.page <= 1 || isLoading}
              onClick={() => onPageChange(pagination.page - 1)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-[#FFFFFF] px-2.5 font-semibold text-slate-700 transition-colors hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB] disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages || isLoading}
              onClick={() => onPageChange(pagination.page + 1)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-[#FFFFFF] px-2.5 font-semibold text-slate-700 transition-colors hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB] disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
