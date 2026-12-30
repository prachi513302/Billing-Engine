'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  storefrontApi,
  type ServicesQueryParams,
} from '@/lib/storefront-api';
import type {
  StoreContactPayload,
  StoreCustomerRegisterPayload,
  StorefrontServicesData,
} from '@/types/storefront.types';

export function useStorefrontServices(
  slug: string,
  params: ServicesQueryParams,
  initialData?: StorefrontServicesData,
) {
  const isDefaultQuery =
    !params.search?.trim() &&
    !params.category?.trim() &&
    (!params.type || params.type === 'ALL') &&
    (!params.page || params.page === 1);

  return useQuery({
    queryKey: ['storefront', slug, 'services', params],
    queryFn: () => storefrontApi.listServices(slug, params),
    initialData: isDefaultQuery ? initialData : undefined,
    staleTime: 15_000,
  });
}

export function useStorefrontContact(slug: string) {
  return useMutation({
    mutationFn: (payload: StoreContactPayload) =>
      storefrontApi.submitContact(slug, payload),
  });
}

export function useStorefrontCustomerRegister(slug: string) {
  return useMutation({
    mutationFn: (payload: StoreCustomerRegisterPayload) =>
      storefrontApi.registerCustomer(slug, payload),
  });
}

export function useStorefrontMyTrials(slug: string, enabled: boolean) {
  return useQuery({
    queryKey: ['storefront', slug, 'my-trials'],
    queryFn: () => storefrontApi.getMyTrials(slug),
    enabled,
    staleTime: 15_000,
  });
}

export function useStartFreeTrial(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (offeringId: string) =>
      storefrontApi.startFreeTrial(slug, offeringId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['storefront', slug, 'my-trials'],
      });
    },
  });
}
