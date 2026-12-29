'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { PlanDetailsView } from '@/components/admin/plans/PlanDetailsView';
import { ADMIN_PLAN_QUERY_KEYS } from '@/hooks/admin/use-admin-plans';

export default function AdminPlanDetailsPage() {
  const params = useParams<{ planId: string }>();
  const queryClient = useQueryClient();
  const planId = typeof params?.planId === 'string' ? params.planId : '';

  return (
    <AdminLayoutShell
      onRefresh={() => {
        void queryClient.invalidateQueries({ queryKey: ADMIN_PLAN_QUERY_KEYS.all });
      }}
    >
      {({ isAuthorized }) => <PlanDetailsView planId={planId} isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}
