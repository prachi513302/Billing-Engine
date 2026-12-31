'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  IndianRupee,
  Loader2,
  Repeat,
  Users,
} from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { BusinessStatusBadge } from '@/components/admin/businesses/BusinessStatusBadge';
import { StatCard } from '@/components/admin/dashboard/StatCard';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import {
  ADMIN_COMPANY_SUBSCRIPTION_QUERY_KEYS,
  useCompanySubscriptionDetails,
} from '@/hooks/admin/use-admin-company-subscriptions';
import { formatINR } from '@/types/admin-dashboard.types';
import type { CompanyPlan } from '@/types/admin/admin-company-subscription.types';

const count = (value: number) => value.toLocaleString('en-IN');

function priceLabel(plan: CompanyPlan): string {
  const price = formatINR(plan.price);
  if (!plan.billingIntervalUnit) return price;
  const unit = plan.billingIntervalUnit === 'YEAR' ? 'year' : 'month';
  const every = plan.billingIntervalCount ?? 1;
  return every === 1 ? `${price} / ${unit}` : `${price} / ${every} ${unit}s`;
}

function DetailsContent({
  businessId,
  isAuthorized,
}: {
  businessId: string;
  isAuthorized: boolean;
}) {
  const query = useCompanySubscriptionDetails(businessId, isAuthorized);

  const back = (
    <Link
      href="/dashboard/admin/company-subscriptions"
      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
    >
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
      Back to Company Subscription Overview
    </Link>
  );

  if (query.isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-7 w-7 animate-spin text-[#2563EB]" aria-label="Loading" />
      </div>
    );
  }

  if (!query.data) {
    return (
      <div className="space-y-4">
        {back}
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
        >
          <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          {query.error ? extractAuthError(query.error).message : 'Company not found.'}
        </div>
      </div>
    );
  }

  const { company, plans } = query.data;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        {back}
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-2xl font-bold tracking-tight text-[#000000]">
            {company.companyName}
          </h2>
          <BusinessStatusBadge status={company.status} />
        </div>
        <p className="text-sm text-[#000000]">{company.email}</p>
      </div>

      <section
        aria-label="Company totals"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <StatCard
          title="Total Customers"
          value={count(company.totalCustomers)}
          description="Unique customers who bought a plan"
          icon={<Users className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          title="Active Subscriptions"
          value={count(company.activeSubscriptions)}
          description="Running now"
          icon={<Repeat className="h-5 w-5" />}
          tone="green"
        />
        <StatCard
          title="Expired Subscriptions"
          value={count(company.expiredSubscriptions)}
          description="Ended and not renewed"
          icon={<Clock className="h-5 w-5" />}
          tone="orange"
        />
        <StatCard
          title="Revenue"
          value={formatINR(company.revenue)}
          description="Plans and one-time services"
          icon={<IndianRupee className="h-5 w-5" />}
          tone="slate"
        />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] overflow-hidden">
        <h3 className="p-5 text-base font-bold text-[#000000]">Plans and services</h3>
        {plans.length === 0 ? (
          <p className="px-6 pb-10 text-center text-sm text-[#000000]">
            This company does not offer any plans or services yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-[#000000] border-y border-slate-100">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Customers</th>
                  <th className="px-4 py-3 text-right">Purchases</th>
                  <th className="px-4 py-3 text-right">Active</th>
                  <th className="px-4 py-3 text-right">Expired</th>
                  <th className="px-5 py-3 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[#000000]">
                {plans.map((plan) => (
                  <tr key={plan.offeringId} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-semibold">{plan.name}</td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {plan.type === 'SUBSCRIPTION' ? 'Subscription' : 'One-time service'}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">{priceLabel(plan)}</td>
                    <td className="px-4 py-3.5 capitalize">{plan.status.toLowerCase()}</td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      {count(plan.totalCustomers)}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      {count(plan.customerPurchases)}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      {plan.type === 'SUBSCRIPTION' ? count(plan.activeSubscriptions) : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      {plan.type === 'SUBSCRIPTION' ? count(plan.expiredSubscriptions) : '—'}
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold tabular-nums">
                      {formatINR(plan.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default function AdminCompanySubscriptionDetailsPage() {
  const params = useParams<{ businessId: string }>();
  const queryClient = useQueryClient();
  const businessId = typeof params?.businessId === 'string' ? params.businessId : '';

  return (
    <AdminLayoutShell
      onRefresh={() => {
        void queryClient.invalidateQueries({
          queryKey: ADMIN_COMPANY_SUBSCRIPTION_QUERY_KEYS.all,
        });
      }}
    >
      {({ isAuthorized }) => (
        <DetailsContent businessId={businessId} isAuthorized={isAuthorized} />
      )}
    </AdminLayoutShell>
  );
}
