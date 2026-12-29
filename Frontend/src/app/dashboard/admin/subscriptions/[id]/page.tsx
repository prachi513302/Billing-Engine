'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { SubscriptionDetailsView } from '@/components/subscriptions/SubscriptionDetailsView';
import { SUBSCRIPTION_QUERY_KEYS } from '@/hooks/useSubscriptions';

export default function AdminSubscriptionDetailsPage() {
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const subscriptionId = typeof params?.id === 'string' ? params.id : '';

  return (
    <AdminLayoutShell
      onRefresh={() => {
        void queryClient.invalidateQueries({
          queryKey: SUBSCRIPTION_QUERY_KEYS.details(subscriptionId),
        });
      }}
    >
      {({ isAuthorized }) => (
        <SubscriptionDetailsView subscriptionId={subscriptionId} isAuthorized={isAuthorized} />
      )}
    </AdminLayoutShell>
  );
}
