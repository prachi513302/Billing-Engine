'use client';

import React from 'react';
import { Ban, CalendarClock, CheckCircle2, Clock, Repeat, XCircle } from 'lucide-react';
import { StatCard } from '@/components/admin/dashboard/StatCard';
import type { SubscriptionDashboardStats } from '@/types/subscription.types';
import { formatMoney } from '@/types/subscription.types';

export interface SubscriptionOverviewCardsProps {
  stats?: SubscriptionDashboardStats;
  isLoading: boolean;
}

export function SubscriptionOverviewCards({ stats, isLoading }: SubscriptionOverviewCardsProps) {
  return (
    <section
      aria-label="Subscription Overview Statistics"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4"
    >
      <StatCard
        title="Total Subscriptions"
        value={stats ? stats.totalSubscriptions.toLocaleString('en-IN') : '0'}
        description={
          stats
            ? `MRR: ${formatMoney(stats.monthlyRecurringRevenue, stats.currency)}`
            : 'All subscription records'
        }
        icon={<Repeat className="h-5 w-5" />}
        tone="blue"
        isLoading={isLoading}
      />

      <StatCard
        title="Active Subscriptions"
        value={stats ? stats.activeSubscriptions.toLocaleString('en-IN') : '0'}
        description="Currently running plans"
        icon={<CheckCircle2 className="h-5 w-5" />}
        tone="green"
        isLoading={isLoading}
      />

      <StatCard
        title="Pending Subscriptions"
        value={stats ? stats.pendingSubscriptions.toLocaleString('en-IN') : '0'}
        description="Awaiting activation"
        icon={<Clock className="h-5 w-5" />}
        tone="orange"
        isLoading={isLoading}
      />

      <StatCard
        title="Expired Subscriptions"
        value={stats ? stats.expiredSubscriptions.toLocaleString('en-IN') : '0'}
        description="Reached end of cycle"
        icon={<XCircle className="h-5 w-5" />}
        tone="slate"
        isLoading={isLoading}
      />

      <StatCard
        title="Cancelled Subscriptions"
        value={stats ? stats.cancelledSubscriptions.toLocaleString('en-IN') : '0'}
        description="Ended or terminated"
        icon={<Ban className="h-5 w-5" />}
        tone="red"
        isLoading={isLoading}
      />

      <StatCard
        title="Upcoming Renewals"
        value={stats ? stats.upcomingRenewals.toLocaleString('en-IN') : '0'}
        description="Due in next 30 days"
        icon={<CalendarClock className="h-5 w-5" />}
        tone="blue"
        isLoading={isLoading}
      />
    </section>
  );
}
