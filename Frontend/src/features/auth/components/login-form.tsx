'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { useLogin } from '../hooks/use-auth';
import { authService } from '../services/auth.service';
import { extractAuthError, getDashboardPathForAccountType } from '../utils/auth.utils';
import { loginFormSchema, zodErrorsToRecord } from '../validations/auth.schema';
import { AuthInput } from './auth-input';
import { PasswordInput } from './password-input';
import { WelcomeHeading } from './welcome-animation';

const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    'Google Sign-In is not configured yet. Please add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to the backend environment.',
  google_cancelled: 'Google Sign-In was cancelled. Please try again.',
  google_invalid_state:
    'Your Google Sign-In session expired or could not be verified. Please try again.',
  google_email_unverified:
    'Your Google email address must be verified before signing in.',
  account_disabled:
    'This account is currently inactive. Please contact support.',
  google_auth_failed:
    'Unable to sign in with Google right now. Please try again.',
};

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const loginMutation = useLogin();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const errorCode = searchParams.get('error');
  const registeredType = searchParams.get('registered');
  const resetStatus = searchParams.get('reset');
  const oauthError = errorCode ? GOOGLE_ERROR_MESSAGES[errorCode] ?? null : null;
  const activeError = formError ?? oauthError;
  const statusBanner =
    registeredType === 'business'
      ? 'Business account created successfully! Please sign in to continue.'
      : resetStatus === 'success'
        ? 'Your password has been reset successfully. Please sign in with your new password.'
        : null;

  const clearError = (field: string) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    const parsed = loginFormSchema.safeParse({
      email,
      password,
      rememberMe,
    });

    if (!parsed.success) {
      setFieldErrors(zodErrorsToRecord(parsed.error.issues));
      return;
    }

    setFieldErrors({});

    try {
      const session = await loginMutation.mutateAsync(parsed.data);
      // Only the checkout page may be requested, and only by a business account.
      const next = searchParams.get('next');
      router.replace(
        session.user.accountType === 'BUSINESS' && next?.startsWith('/dashboard/business/checkout')
          ? next
          : getDashboardPathForAccountType(session.user.accountType),
      );
    } catch (err) {
      const { message, fieldErrors: serverFields } = extractAuthError(err);
      setFieldErrors(serverFields);
      setFormError(message);
    }
  };

  const handleGoogleSignIn = () => {
    setIsGoogleLoading(true);
    window.location.assign(authService.getGoogleAuthUrl());
  };

  return (
    <div className="w-full rounded-2xl border border-[#DBEAFE] bg-[#FFFFFF] p-7 sm:p-9 shadow-[0_12px_40px_-16px_rgba(37,99,235,0.16),0_2px_8px_-2px_rgba(37,99,235,0.06)]">
      {/* Header */}
      <div className="mb-7 space-y-2.5 text-center">
        <WelcomeHeading />
        <p className="text-sm leading-relaxed text-[#000000] max-w-xs mx-auto">
          Sign in to your BillSphere account to manage invoices, subscriptions, and payments.
        </p>
      </div>

      {statusBanner && !activeError && (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-sm text-[#1D4ED8]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#2563EB]" aria-hidden="true" />
          <span>{statusBanner}</span>
        </div>
      )}

      {activeError && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
          <span>{activeError}</span>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <AuthInput
          id="login-email"
          name="email"
          type="email"
          label="Email Address"
          placeholder="alex@acmecorp.com"
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            clearError('email');
          }}
          error={fieldErrors.email}
          disabled={loginMutation.isPending}
          icon={<Mail className="h-4 w-4" />}
        />

        <PasswordInput
          id="login-password"
          name="password"
          label="Password"
          placeholder="Enter your password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            clearError('password');
          }}
          error={fieldErrors.password}
          disabled={loginMutation.isPending}
        />

        <div className="flex items-center justify-between gap-3 pt-1">
          <label
            htmlFor="login-remember"
            className="inline-flex items-center gap-2 text-sm text-[#000000] cursor-pointer select-none"
          >
            <input
              id="login-remember"
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              disabled={loginMutation.isPending}
              className="h-4 w-4 rounded border-[#DBEAFE] text-[#2563EB] accent-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/25 cursor-pointer"
            />
            <span>Remember Me</span>
          </label>

          <Link
            href="/forgot-password"
            className="text-sm font-medium text-[#2563EB] hover:text-[#1D4ED8] transition-colors"
          >
            Forgot Password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={loginMutation.isPending}
          className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 text-sm font-semibold text-[#FFFFFF] shadow-[0_8px_20px_-8px_rgba(37,99,235,0.55)] transition-all duration-150 hover:bg-[#1D4ED8] hover:shadow-[0_10px_24px_-8px_rgba(29,78,216,0.5)] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2563EB]/25"
        >
          {loginMutation.isPending && (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          )}
          <span>{loginMutation.isPending ? 'Signing In...' : 'Sign In'}</span>
          {!loginMutation.isPending && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
        </button>
      </form>

      {/* OR Divider */}
      <div className="relative my-6">
        <div className="absolute inset-0 flex items-center" aria-hidden="true">
          <div className="w-full border-t border-[#DBEAFE]" />
        </div>
        <div className="relative flex justify-center text-xs font-medium uppercase tracking-wider">
          <span className="bg-[#FFFFFF] px-3 text-[#000000]">OR</span>
        </div>
      </div>

      {/* Continue with Google */}
      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={isGoogleLoading}
        className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-[#DBEAFE] bg-[#FFFFFF] px-4 text-sm font-semibold text-[#000000] shadow-[0_1px_2px_rgba(37,99,235,0.04)] transition-all duration-150 hover:bg-[#EFF6FF]/40 hover:border-[#93C5FD] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2563EB]/15"
      >
        {isGoogleLoading ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#2563EB]" aria-hidden="true" />
        ) : (
          <GoogleIcon className="h-[18px] w-[18px] shrink-0" />
        )}
        <span>{isGoogleLoading ? 'Redirecting to Google...' : 'Continue with Google'}</span>
      </button>

      {/* Create Account Link */}
      <p className="mt-6 text-center text-sm text-[#000000]">
        Don&apos;t have an account?{' '}
        <Link
          href="/register"
          className="font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition-colors"
        >
          Create Account
        </Link>
      </p>
    </div>
  );
}
