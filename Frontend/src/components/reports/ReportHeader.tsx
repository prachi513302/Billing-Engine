'use client';

import React from 'react';
import { ReportNavTabs } from './ReportNavTabs';

export interface ReportHeaderProps {
  title: string;
  description: string;
  actions?: React.ReactNode;
}

export function ReportHeader({ title, description, actions }: ReportHeaderProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#0F172A]">{title}</h2>
          <p className="mt-1 text-sm text-slate-600">{description}</p>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <ReportNavTabs />
    </div>
  );
}
