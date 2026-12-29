'use client';

import React from 'react';
import { cn } from '@/components/ui/cn';

export type StatCardTone = 'blue' | 'green' | 'orange' | 'red' | 'slate';

export interface StatCardProps {
  title: string;
  value: string | number;
  description: string;
  icon: React.ReactNode;
  tone?: StatCardTone;
  statusIndicator?: string;
  isLoading?: boolean;
}

const topBarClasses: Record<StatCardTone, string> = {
  blue: 'bg-[#2563EB]',
  green: 'bg-emerald-500',
  orange: 'bg-amber-500',
  red: 'bg-red-500',
  slate: 'bg-slate-600',
};

const iconToneClasses: Record<StatCardTone, string> = {
  blue: 'bg-[#2563EB] text-[#FFFFFF] shadow-[0_6px_14px_-4px_rgba(37,99,235,0.45)]',
  green: 'bg-emerald-500 text-[#FFFFFF] shadow-[0_6px_14px_-4px_rgba(16,185,129,0.45)]',
  orange: 'bg-amber-500 text-[#FFFFFF] shadow-[0_6px_14px_-4px_rgba(245,158,11,0.45)]',
  red: 'bg-red-500 text-[#FFFFFF] shadow-[0_6px_14px_-4px_rgba(239,68,68,0.45)]',
  slate: 'bg-[#0F172A] text-[#FFFFFF] shadow-[0_6px_14px_-4px_rgba(15,23,42,0.35)]',
};

const hoverBorderClasses: Record<StatCardTone, string> = {
  blue: 'hover:border-[#93C5FD] hover:shadow-[0_12px_28px_-10px_rgba(37,99,235,0.2)]',
  green: 'hover:border-emerald-300 hover:shadow-[0_12px_28px_-10px_rgba(16,185,129,0.2)]',
  orange: 'hover:border-amber-300 hover:shadow-[0_12px_28px_-10px_rgba(245,158,11,0.2)]',
  red: 'hover:border-red-300 hover:shadow-[0_12px_28px_-10px_rgba(239,68,68,0.2)]',
  slate: 'hover:border-slate-300 hover:shadow-[0_12px_28px_-10px_rgba(15,23,42,0.16)]',
};

const badgeToneClasses: Record<StatCardTone, string> = {
  blue: 'bg-[#EFF6FF] text-[#2563EB] border-[#DBEAFE]',
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  orange: 'bg-amber-50 text-amber-700 border-amber-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
};

const dotToneClasses: Record<StatCardTone, string> = {
  blue: 'bg-[#2563EB]',
  green: 'bg-emerald-500',
  orange: 'bg-amber-500',
  red: 'bg-red-500',
  slate: 'bg-slate-500',
};

export function StatCard({
  title,
  value,
  description,
  icon,
  tone = 'blue',
  statusIndicator,
  isLoading = false,
}: StatCardProps) {
  if (isLoading) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_2px_8px_-2px_rgba(15,23,42,0.06)] animate-pulse">
        <div className="h-[3px] w-full bg-slate-200" />
        <div className="p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <div className="h-3.5 w-28 rounded bg-slate-200" />
              <div className="h-8 w-20 rounded bg-slate-200" />
            </div>
            <div className="h-11 w-11 rounded-2xl bg-slate-100" />
          </div>
          <div className="pt-3 border-t border-slate-100">
            <div className="h-3 w-40 rounded bg-slate-100" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-[#FFFFFF] shadow-[0_2px_10px_-3px_rgba(15,23,42,0.07),0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5',
        hoverBorderClasses[tone],
      )}
    >
      {/* Colored accent bar */}
      <div className={cn('h-[3.5px] w-full', topBarClasses[tone])} aria-hidden="true" />

      <div className="flex flex-1 flex-col justify-between p-5 gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <p className="text-[13px] font-semibold text-[#000000] leading-snug truncate">
              {title}
            </p>
            <p className="text-[28px] sm:text-[30px] font-extrabold tracking-tight text-[#000000] leading-none tabular-nums truncate">
              {value}
            </p>
          </div>

          <span
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105',
              iconToneClasses[tone],
            )}
            aria-hidden="true"
          >
            {icon}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <p className="text-xs text-[#000000] leading-snug truncate">{description}</p>
          {statusIndicator && (
            <span
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                badgeToneClasses[tone],
              )}
            >
              <span
                className={cn('h-1.5 w-1.5 rounded-full', dotToneClasses[tone])}
                aria-hidden="true"
              />
              {statusIndicator}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
