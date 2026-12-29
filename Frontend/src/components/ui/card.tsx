import React from 'react';
import { cn } from './cn';

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'bg-white rounded-2xl border border-slate-200 shadow-card',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  variant = 'blue',
  className,
}: {
  children: React.ReactNode;
  variant?: 'blue' | 'slate' | 'emerald' | 'amber';
  className?: string;
}) {
  const styles = {
    blue: 'bg-brand-50 text-brand-700 border-brand-200',
    slate: 'bg-slate-100 text-navy-700 border-slate-200',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        styles[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
