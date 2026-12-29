'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchPublicPlans, type PublicPlan } from '@/lib/public-plans-api';

export const PUBLIC_PLANS_QUERY_KEY = ['public', 'plans'] as const;

export function usePublicPlans(initialPlans?: PublicPlan[]) {
  return useQuery({
    queryKey: PUBLIC_PLANS_QUERY_KEY,
    queryFn: fetchPublicPlans,
    initialData: initialPlans,
    // Always treat as stale so returning to /pricing immediately fetches admin updates.
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    retry: 1,
  });
}
