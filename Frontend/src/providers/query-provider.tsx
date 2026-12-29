'use client';

import React, { useRef, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configureApiClientAuth } from '@/lib/api-client';
import { useAuthStore } from '@/features/auth/store/auth.store';

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const authConfiguredRef = useRef(false);
  if (typeof window !== 'undefined' && !authConfiguredRef.current) {
    authConfiguredRef.current = true;
    configureApiClientAuth({
      getAccessToken: () => useAuthStore.getState().accessToken,
      setAccessToken: (token) => useAuthStore.getState().setAccessToken(token),
      onUnauthorized: () => useAuthStore.getState().clearSession(),
    });
  }

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            retry: (failureCount, error) => {
              const status = (error as { status?: number })?.status;
              if (status && status >= 400 && status < 500) {
                return false;
              }
              return failureCount < 1;
            },
            refetchOnWindowFocus: false,
          },
          mutations: {
            retry: false,
          },
        },
      }),
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
