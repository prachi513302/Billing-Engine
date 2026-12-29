'use client';

import React from 'react';
import { Ban, Building2, CheckCircle2, PauseCircle } from 'lucide-react';
import { StatCard } from '@/components/admin/dashboard/StatCard';
import type { BusinessStats as BusinessStatsData } from '@/types/admin/admin-business.types';

export interface BusinessStatsProps {
  stats?: BusinessStatsData;
  isLoading: boolean;
}

export function BusinessStats({ stats, isLoading }: BusinessStatsProps) {
  return (
    <section
      aria-label="Business Management Statistics"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
    >
      <StatCard
        title="Total Businesses"
        value={stats ? stats.total.toLocaleString('en-IN') : '0'}
        description="All registered business accounts"
        icon={<Building2 className="h-5 w-5" />}
        tone="blue"
        isLoading={isLoading}
      />

      <StatCard
        title="Active Businesses"
        value={stats ? stats.active.toLocaleString('en-IN') : '0'}
        description="Businesses with active platform access"
        icon={<CheckCircle2 className="h-5 w-5" />}
        tone="green"
        statusIndicator="Active"
        isLoading={isLoading}
      />

      <StatCard
        title="Inactive Businesses"
        value={stats ? stats.inactive.toLocaleString('en-IN') : '0'}
        description="Inactive or pending verification"
        icon={<PauseCircle className="h-5 w-5" />}
        tone="orange"
        isLoading={isLoading}
      />

      <StatCard
        title="Suspended Businesses"
        value={stats ? stats.suspended.toLocaleString('en-IN') : '0'}
        description="Restricted from platform access"
        icon={<Ban className="h-5 w-5" />}
        tone="red"
        isLoading={isLoading}
      />
    </section>
  );
}
