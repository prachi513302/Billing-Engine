'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Loader2, LogOut } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { AuthInput } from '@/features/auth/components/auth-input';
import { PasswordInput } from '@/features/auth/components/password-input';
import { useLogin } from '@/features/auth/hooks/use-auth';
import { authService } from '@/features/auth/services/auth.service';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { loginFormSchema, zodErrorsToRecord } from '@/features/auth/validations/auth.schema';
import type { PublicBusinessProfile } from '@/types/storefront.types';
import { getBusinessInitials, sanitizeStoreNextPath } from './format';

export function StorefrontLoginView({ business }: { business: PublicBusinessProfile }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const loginMutation = useLogin();
  const clearSession = useAuthStore((s) => s.clearSession);

  const rawNext = searchParams.get('next');
  const nextPath = sanitizeStoreNextPath(business.slug, rawNext);
  const redirectTarget = rawNext ? nextPath : '/dashboard/customer';
  const registerHref = rawNext
    ? `/store/${business.slug}/register?next=${encodeURIComponent(nextPath)}`
    : `/store/${business.slug}/register`;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [nonCustomerRole, setNonCustomerRole] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setNonCustomerRole(false);

    const parsed = loginFormSchema.safeParse({ email, password, rememberMe });
    if (!parsed.success) {
      setFieldErrors(zodErrorsToRecord(parsed.error.issues));
      return;
    }

    setFieldErrors({});
    try {
      const session = await loginMutation.mutateAsync(parsed.data);
      if (session.user.accountType !== 'CUSTOMER') {
        await authService.logout().catch(() => {});
        clearSession();
        setNonCustomerRole(true);
        setFormError(
          'This portal is for customer accounts only. Please sign in with a customer account or register a new one.',
        );
        return;
      }
      router.replace(redirectTarget);
    } catch (err) {
      const { message, fieldErrors: serverFields } = extractAuthError(err);
      setFieldErrors(serverFields);
      setFormError(message);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-220px)] max-w-md flex-col justify-center px-4 py-14">
      <div className="rounded-3xl border border-slate-200/90 bg-white p-7 shadow-card sm:p-9">
        <div className="text-center">
          <span
            aria-hidden="true"
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-sm font-bold text-white shadow-sm"
          >
            {getBusinessInitials(business.name)}
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-navy-900">
            Customer Sign In
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Sign in to continue with <span className="font-semibold text-navy-800">{business.name}</span>.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-4">
          {formError && (
            <Alert variant="error">
              <div className="flex flex-col gap-2">
                <span>{formError}</span>
                {nonCustomerRole && (
                  <Link
                    href={registerHref}
                    className="inline-flex items-center gap-1 text-xs font-semibold underline"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Create a customer account instead
                  </Link>
                )}
              </div>
            </Alert>
          )}

          <AuthInput
            id="store-login-email"
            name="email"
            type="email"
            label="Email address"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
            }}
            error={fieldErrors.email}
            required
          />

          <PasswordInput
            id="store-login-password"
            name="password"
            label="Password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
            }}
            error={fieldErrors.password}
            required
          />

          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-600/30"
            />
            <span>Keep me signed in</span>
          </label>

          <button
            type="submit"
            disabled={loginMutation.isPending}
            className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(37,99,235,0.6)] transition-colors hover:bg-brand-700 disabled:opacity-60"
          >
            {loginMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <span>Sign In</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          New customer?{' '}
          <Link
            href={registerHref}
            className="font-semibold text-brand-600 hover:text-brand-700"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
