'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Loader2 } from 'lucide-react';
import { AuthLayout } from '@/features/auth/components/auth-layout';
import { AUTH_QUERY_KEYS } from '@/features/auth/hooks/use-auth';
import { authService } from '@/features/auth/services/auth.service';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { extractAuthError, getDashboardPathForAccountType } from '@/features/auth/utils/auth.utils';

export default function GoogleAuthCallbackPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const setSession = useAuthStore((s) => s.setSession);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const hasStartedRef = useRef(false);

  useEffect(() => {
    // Prevent duplicate refresh calls under React Strict Mode (refresh tokens are single-use rotated).
    if (hasStartedRef.current) return;
    hasStartedRef.current = true;

    async function completeGoogleSignIn() {
      try {
        const session = await authService.refresh();
        setSession(session.user, session.accessToken);
        queryClient.setQueryData(AUTH_QUERY_KEYS.currentUser, { user: session.user });
        router.replace(getDashboardPathForAccountType(session.user.accountType));
      } catch (err) {
        const { message } = extractAuthError(err);
        setErrorMessage(
          message || 'We could not complete your Google Sign-In. Please try again.',
        );
      }
    }

    completeGoogleSignIn();
  }, [queryClient, router, setSession]);

  return (
    <AuthLayout maxWidthClass="max-w-[440px]">
      <div className="w-full rounded-2xl border border-[#DBEAFE] bg-[#FFFFFF] p-8 text-center shadow-[0_12px_40px_-16px_rgba(37,99,235,0.16),0_2px_8px_-2px_rgba(37,99,235,0.06)] space-y-5">
        {errorMessage ? (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-bold tracking-tight text-[#2563EB]">
                Google Sign-In Failed
              </h1>
              <p className="text-sm leading-relaxed text-[#000000]">{errorMessage}</p>
            </div>
            <Link
              href="/login"
              className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#2563EB] px-5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#1D4ED8]"
            >
              Back to Sign In
            </Link>
          </>
        ) : (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EFF6FF] text-[#2563EB]">
              <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-bold tracking-tight text-[#2563EB]">
                Completing Sign-In...
              </h1>
              <p className="text-sm text-[#000000]">
                Please wait while we verify your Google account with BillSphere.
              </p>
            </div>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
