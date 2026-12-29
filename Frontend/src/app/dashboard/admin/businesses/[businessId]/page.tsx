'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { BusinessDetails } from '@/components/admin/businesses/BusinessDetails';
import { ADMIN_BUSINESS_QUERY_KEYS } from '@/hooks/admin/use-admin-businesses';

export default function AdminBusinessDetailsPage() {
  const params = useParams<{ businessId: string }>();
  const queryClient = useQueryClient();
  const businessId = typeof params?.businessId === 'string' ? params.businessId : '';

  return (
    <AdminLayoutShell
      onRefresh={() => {
        void queryClient.invalidateQueries({ queryKey: ADMIN_BUSINESS_QUERY_KEYS.all });
      }}
    >
      {({ isAuthorized }) => (
        <BusinessDetails businessId={businessId} isAuthorized={isAuthorized} />
      )}
    </AdminLayoutShell>
  );
}
