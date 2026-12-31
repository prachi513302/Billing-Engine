'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Building2, Eye, IndianRupee, Repeat, ShoppingBag } from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { BusinessSearch } from '@/components/admin/businesses/BusinessSearch';
import { StatCard } from '@/components/admin/dashboard/StatCard';
import { InvoicePagination } from '@/components/invoices/InvoicePagination';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import {
  ADMIN_COMPANY_SUBSCRIPTION_QUERY_KEYS,
  useCompanySubscriptions,
} from '@/hooks/admin/use-admin-company-subscriptions';
import { formatINR } from '@/types/admin-dashboard.types';

const count = (value: number) => value.toLocaleString('en-IN');

function OverviewContent({ isAuthorized }: { isAuthorized: boolean }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const query = useCompanySubscriptions(
    { page, limit: 10, search: search || undefined },
    isAuthorized,
  );
  const summary = query.data?.summary;
  const companies = query.data?.companies ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-[#000000]">
          Company Subscription Overview
        </h2>
        <p className="mt-1 text-sm text-[#000000]">
          What each company sells to its own customers, and what those customers have paid.
        </p>
      </div>

      <section
        aria-label="Company subscription totals"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <StatCard
          title="Total Companies"
          value={summary ? count(summary.totalCompanies) : '—'}
          description="Total registered businesses"
          icon={<Building2 className="h-5 w-5" />}
          tone="blue"
          isLoading={query.isLoading}
        />
        <StatCard
          title="Total Active Subscriptions"
          value={summary ? count(summary.totalActiveSubscriptions) : '—'}
          description="Customer subscriptions running now"
          icon={<Repeat className="h-5 w-5" />}
          tone="green"
          isLoading={query.isLoading}
        />
        <StatCard
          title="Total Customer Purchases"
          value={summary ? count(summary.totalCustomerPurchases) : '—'}
          description="Paid subscription purchases"
          icon={<ShoppingBag className="h-5 w-5" />}
          tone="orange"
          isLoading={query.isLoading}
        />
        <StatCard
          title="Total Customer Revenue"
          value={summary ? formatINR(summary.totalCustomerRevenue) : '—'}
          description="Plans and one-time services"
          icon={<IndianRupee className="h-5 w-5" />}
          tone="slate"
          isLoading={query.isLoading}
        />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] overflow-hidden">
        <div className="flex p-4 sm:p-5">
          <BusinessSearch
            value={search}
            onSearchChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
          />
        </div>

        {query.isLoading ? (
          <div className="p-5 space-y-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-12 w-full rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : query.isError ? (
          <div
            role="alert"
            className="m-5 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
          >
            <span className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {extractAuthError(query.error).message}
            </span>
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-red-100"
            >
              Retry
            </button>
          </div>
        ) : companies.length === 0 ? (
          <p className="px-6 py-14 text-center text-sm font-semibold text-[#000000]">
            No companies found
          </p>
        ) : (
          <div className={query.isFetching ? 'opacity-75' : undefined}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-[#000000] border-y border-slate-100">
                  <tr>
                    <th className="px-5 py-3">Company</th>
                    <th className="px-4 py-3 text-right">Plans Offered</th>
                    <th className="px-4 py-3 text-right">Total Customers</th>
                    <th className="px-4 py-3 text-right">Active Subscriptions</th>
                    <th className="px-4 py-3 text-right">Revenue</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[#000000]">
                  {companies.map((company) => (
                    <tr key={company.businessId} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-semibold">{company.companyName}</td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        {count(company.plansOffered)}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        {count(company.totalCustomers)}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        {count(company.activeSubscriptions)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums">
                        {formatINR(company.revenue)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href={`/dashboard/admin/company-subscriptions/${company.businessId}`}
                          aria-label={`View ${company.companyName}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <InvoicePagination
              pagination={query.data?.pagination}
              onPageChange={setPage}
              itemLabel="companies"
            />
          </div>
        )}
      </section>
    </div>
  );
}

export default function AdminCompanySubscriptionsPage() {
  const queryClient = useQueryClient();

  return (
    <AdminLayoutShell
      onRefresh={() => {
        void queryClient.invalidateQueries({
          queryKey: ADMIN_COMPANY_SUBSCRIPTION_QUERY_KEYS.all,
        });
      }}
    >
      {({ isAuthorized }) => <OverviewContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}
