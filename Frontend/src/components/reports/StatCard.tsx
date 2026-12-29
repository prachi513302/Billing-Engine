'use client';

import React from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { cn } from '@/components/ui/cn';

export interface StatCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  trend?: number;
  icon: React.ReactNode;
  accent?: 'blue' | 'emerald' | 'amber' | 'red' | 'indigo' | 'slate';
  isLoading?: boolean;
}

const ACCENT_CLASSES: Record<NonNullable<StatCardProps['accent']>, string> = {
  blue: 'bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE]',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
};

export function StatCard({
  label,
  value,
  subtitle,
  trend,
  icon,
  accent = 'blue',
  isLoading = false,
}: StatCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] transition-all hover:border-[#BFDBFE]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 truncate">
            {label}
          </p>
          {isLoading ? (
            <div className="h-7 w-28 animate-pulse rounded-lg bg-slate-200" />
          ) : (
            <p className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] truncate">
              {value}
            </p>
          )}
        </div>
        <span
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
            ACCENT_CLASSES[accent],
          )}
          aria-hidden="true"
        >
          {icon}
        </span>
      </div>

      {(subtitle || typeof trend === 'number') && !isLoading && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          {typeof trend === 'number' && (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-semibold',
                trend >= 0
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-red-50 text-red-700',
              )}
            >
              {trend >= 0 ? (
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {Math.abs(trend).toFixed(1)}%
            </span>
          )}
          {subtitle && <span className="text-slate-500 truncate">{subtitle}</span>}
        </div>
      )}
    </div>
  );
}
