'use client';

import React from 'react';
import { Building2, CheckCircle2, Crown, Layers, PauseCircle } from 'lucide-react';
import { StatCard } from '@/components/admin/dashboard/StatCard';
import type { PlanStats as PlanStatsData } from '@/types/admin/admin-plan.types';

export interface PlanStatsProps {
  stats?: PlanStatsData;
  isLoading: boolean;
}

export function PlanStats({ stats, isLoading }: PlanStatsProps) {
  return (
    <section
      aria-label="Plan Management Statistics"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4"
    >
      <StatCard
        title="Total Plans"
        value={stats ? stats.totalPlans.toLocaleString('en-IN') : '0'}
        description="All configured billing plans"
        icon={<Layers className="h-5 w-5" />}
        tone="blue"
        isLoading={isLoading}
      />

      <StatCard
        title="Active Plans"
        value={stats ? stats.activePlans.toLocaleString('en-IN') : '0'}
        description="Available for new subscriptions"
        icon={<CheckCircle2 className="h-5 w-5" />}
        tone="green"
        isLoading={isLoading}
      />

      <StatCard
        title="Inactive Plans"
        value={stats ? stats.inactivePlans.toLocaleString('en-IN') : '0'}
        description="Hidden from new sign-ups"
        icon={<PauseCircle className="h-5 w-5" />}
        tone="orange"
        isLoading={isLoading}
      />

      <StatCard
        title="Subscribed Businesses"
        value={stats ? stats.totalSubscribedBusinesses.toLocaleString('en-IN') : '0'}
        description="Unique businesses on active plans"
        icon={<Building2 className="h-5 w-5" />}
        tone="blue"
        isLoading={isLoading}
      />

      <StatCard
        title="Most Popular Plan"
        value={stats?.mostPopularPlan ? stats.mostPopularPlan.name : '—'}
        description={
          stats?.mostPopularPlan
            ? `${stats.mostPopularPlan.subscribedBusinesses.toLocaleString('en-IN')} active subscribers`
            : 'No active subscriptions yet'
        }
        icon={<Crown className="h-5 w-5" />}
        tone="green"
        isLoading={isLoading}
      />
    </section>
  );
}
