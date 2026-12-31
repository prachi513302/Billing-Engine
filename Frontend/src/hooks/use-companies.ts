'use client';

import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api-client';
import type { DirectoryCompany } from '@/types/storefront.types';

export function useCompanies() {
  return useQuery({
    queryKey: ['public', 'companies'],
    queryFn: async () =>
      (await apiRequest<DirectoryCompany[]>('/companies', { skipAuth: true })).data,
  });
}
