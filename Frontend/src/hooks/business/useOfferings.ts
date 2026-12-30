'use client';

import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { offeringService } from '@/services/business/offering.service';
import type { OfferingListParams, OfferingSection } from '@/types/business/offering.types';

const KEY = ['business', 'offerings'] as const;

export function useOfferings(section: OfferingSection, params: OfferingListParams) {
  return useQuery({
    queryKey: [...KEY, section, params],
    queryFn: () => offeringService.list(section, params),
    placeholderData: keepPreviousData,
  });
}

export function useRefreshOfferings() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: KEY });
}
