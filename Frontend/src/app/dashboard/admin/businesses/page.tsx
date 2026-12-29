'use client';

import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { BusinessFilters } from '@/components/admin/businesses/BusinessFilters';
import { BusinessSearch } from '@/components/admin/businesses/BusinessSearch';
import { BusinessStats } from '@/components/admin/businesses/BusinessStats';
import { BusinessTable } from '@/components/admin/businesses/BusinessTable';
import {
  ADMIN_BUSINESS_QUERY_KEYS,
  useAdminBusinesses,
} from '@/hooks/admin/use-admin-businesses';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type {
  BusinessStatusFilter,
  SortOrder,
} from '@/types/admin/admin-business.types';

function BusinessesListContent({ isAuthorized }: { isAuthorized: boolean }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<BusinessStatusFilter>('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  const queryParams = {
    page,
    limit: 10,
    search: search || undefined,
    status,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    sortBy: 'createdAt' as const,
    sortOrder,
  };

  const businessesQuery = useAdminBusinesses(queryParams, isAuthorized);

  const hasActiveFilters = Boolean(
    search.trim() || status !== 'ALL' || startDate || endDate || sortOrder !== 'desc',
  );

  const handleResetFilters = () => {
    setSearch('');
    setStatus('ALL');
    setStartDate('');
    setEndDate('');
    setSortOrder('desc');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-[#000000]">
          Business Management
        </h2>
        <p className="mt-1 text-sm text-[#000000]">
          Manage registered businesses, monitor their status, and review their subscription
          information.
        </p>
      </div>

      {/* 4 Statistics Cards */}
      <BusinessStats
        stats={businessesQuery.data?.stats}
        isLoading={businessesQuery.isLoading}
      />

      {/* Search, Filters & Table Card */}
      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] overflow-hidden">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 p-4 sm:p-5">
          <BusinessSearch
            value={search}
            onSearchChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
          />

          <BusinessFilters
            status={status}
            startDate={startDate}
            endDate={endDate}
            sortOrder={sortOrder}
            hasActiveFilters={hasActiveFilters}
            onStatusChange={(next) => {
              setStatus(next);
              setPage(1);
            }}
            onStartDateChange={(next) => {
              setStartDate(next);
              setPage(1);
            }}
            onEndDateChange={(next) => {
              setEndDate(next);
              setPage(1);
            }}
            onSortOrderToggle={() => {
              setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
              setPage(1);
            }}
            onReset={handleResetFilters}
          />
        </div>

        <BusinessTable
          businesses={businessesQuery.data?.businesses ?? []}
          pagination={businessesQuery.data?.pagination}
          isLoading={businessesQuery.isLoading}
          isFetching={businessesQuery.isFetching}
          isError={businessesQuery.isError}
          errorMessage={
            businessesQuery.error ? extractAuthError(businessesQuery.error).message : undefined
          }
          onRetry={() => void businessesQuery.refetch()}
          onPageChange={setPage}
        />
      </section>
    </div>
  );
}

export default function AdminBusinessesPage() {
  const queryClient = useQueryClient();

  return (
    <AdminLayoutShell
      onRefresh={() => {
        void queryClient.invalidateQueries({ queryKey: ADMIN_BUSINESS_QUERY_KEYS.all });
      }}
    >
      {({ isAuthorized }) => <BusinessesListContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}
