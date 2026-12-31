'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Loader2 } from 'lucide-react';
import { z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { AuthInput } from '@/features/auth/components/auth-input';
import { PasswordInput } from '@/features/auth/components/password-input';
import { PasswordStrengthMeter } from '@/features/auth/components/password-strength-meter';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { useStorefrontCustomerRegister } from '@/hooks/useStorefront';
import type { PublicBusinessProfile } from '@/types/storefront.types';
import { getBusinessInitials, sanitizeStoreNextPath } from './format';

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
    email: z.string().trim().email('Please enter a valid email address.').max(255),
    phoneNumber: z
      .string()
      .trim()
      .regex(/^\+?[0-9][0-9\s\-()]{6,18}[0-9]$/, 'Please enter a valid phone number (7–15 digits).'),
    country: z.string().trim().max(100).optional(),
    pincode: z.string().trim().max(20).optional(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters long.')
      .max(72)
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[a-z]/, 'Include at least one lowercase letter.')
      .regex(/[0-9]/, 'Include at least one number.')
      .regex(/[^A-Za-z0-9]/, 'Include at least one special character.'),
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
    acceptTerms: z.boolean().refine((v) => v, 'Please accept the Terms and Conditions.'),
    acceptPrivacyPolicy: z.boolean().refine((v) => v, 'Please accept the Privacy Policy.'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export function StorefrontRegisterView({ business }: { business: PublicBusinessProfile }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setSession = useAuthStore((s) => s.setSession);
  const mutation = useStorefrontCustomerRegister(business.slug);

  const rawNext = searchParams.get('next');
  const nextPath = sanitizeStoreNextPath(business.slug, rawNext);
  const redirectTarget = rawNext ? nextPath : '/dashboard/customer';
  const loginHref = rawNext
    ? `/store/${business.slug}/login?next=${encodeURIComponent(nextPath)}`
    : `/store/${business.slug}/login`;

  const [values, setValues] = useState({
    fullName: '',
    email: '',
    phoneNumber: '',
    country: '',
    pincode: '',
    password: '',
    confirmPassword: '',
    acceptTerms: false,
    acceptPrivacyPolicy: false,
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const update = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    if (formError) setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    const parsed = registerSchema.safeParse(values);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    try {
      const result = await mutation.mutateAsync({
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        phoneNumber: parsed.data.phoneNumber,
        ...(parsed.data.country ? { country: parsed.data.country } : {}),
        ...(parsed.data.pincode ? { pincode: parsed.data.pincode } : {}),
        password: parsed.data.password,
        confirmPassword: parsed.data.confirmPassword,
        acceptTerms: parsed.data.acceptTerms,
        acceptPrivacyPolicy: parsed.data.acceptPrivacyPolicy,
      });
      setSession(result.user, result.accessToken);
      router.replace(redirectTarget);
    } catch (err) {
      const { message, fieldErrors: serverFields } = extractAuthError(err);
      setFieldErrors(serverFields);
      setFormError(message);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-220px)] max-w-lg flex-col justify-center px-4 py-14">
      <div className="rounded-3xl border border-slate-200/90 bg-white p-7 shadow-card sm:p-9">
        <div className="text-center">
          <span
            aria-hidden="true"
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-sm font-bold text-white shadow-sm"
          >
            {getBusinessInitials(business.name)}
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-navy-900">
            Create Customer Account
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Register to get started with{' '}
            <span className="font-semibold text-navy-800">{business.name}</span>.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-4">
          {formError && <Alert variant="error">{formError}</Alert>}

          <AuthInput
            id="store-reg-name"
            name="fullName"
            label="Full name"
            autoComplete="name"
            placeholder="Your full name"
            value={values.fullName}
            onChange={(e) => update('fullName', e.target.value)}
            error={fieldErrors.fullName}
            required
          />

          <AuthInput
            id="store-reg-email"
            name="email"
            type="email"
            label="Email address"
            autoComplete="email"
            placeholder="you@example.com"
            value={values.email}
            onChange={(e) => update('email', e.target.value)}
            error={fieldErrors.email}
            required
          />

          <AuthInput
            id="store-reg-phone"
            name="phoneNumber"
            type="tel"
            label="Phone number"
            autoComplete="tel"
            placeholder="+91 98765 43210"
            value={values.phoneNumber}
            onChange={(e) => update('phoneNumber', e.target.value)}
            error={fieldErrors.phoneNumber}
            required
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <AuthInput
              id="store-reg-country"
              name="country"
              label="Country (optional)"
              autoComplete="country-name"
              placeholder="India"
              value={values.country}
              onChange={(e) => update('country', e.target.value)}
              error={fieldErrors.country}
            />
            <AuthInput
              id="store-reg-pincode"
              name="pincode"
              label="Postal / Pincode (optional)"
              autoComplete="postal-code"
              placeholder="400001"
              value={values.pincode}
              onChange={(e) => update('pincode', e.target.value)}
              error={fieldErrors.pincode}
            />
          </div>

          <div className="space-y-2">
            <PasswordInput
              id="store-reg-password"
              name="password"
              label="Password"
              autoComplete="new-password"
              placeholder="Create a strong password"
              value={values.password}
              onChange={(e) => update('password', e.target.value)}
              error={fieldErrors.password}
              required
            />
            {values.password && <PasswordStrengthMeter password={values.password} />}
          </div>

          <PasswordInput
            id="store-reg-confirm-password"
            name="confirmPassword"
            label="Confirm password"
            autoComplete="new-password"
            placeholder="Re-enter your password"
            value={values.confirmPassword}
            onChange={(e) => update('confirmPassword', e.target.value)}
            error={fieldErrors.confirmPassword}
            required
          />

          <div className="space-y-2 pt-1 text-sm text-slate-600">
            <label className="flex items-start gap-2.5">
              <input
                type="checkbox"
                checked={values.acceptTerms}
                onChange={(e) => update('acceptTerms', e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-600/30"
              />
              <span>I accept the Terms and Conditions.</span>
            </label>
            {fieldErrors.acceptTerms && (
              <p className="text-xs font-medium text-rose-600">{fieldErrors.acceptTerms}</p>
            )}

            <label className="flex items-start gap-2.5">
              <input
                type="checkbox"
                checked={values.acceptPrivacyPolicy}
                onChange={(e) => update('acceptPrivacyPolicy', e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-600/30"
              />
              <span>I accept the Privacy Policy.</span>
            </label>
            {fieldErrors.acceptPrivacyPolicy && (
              <p className="text-xs font-medium text-rose-600">
                {fieldErrors.acceptPrivacyPolicy}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={mutation.isPending}
            className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(37,99,235,0.6)] transition-colors hover:bg-brand-700 disabled:opacity-60"
          >
            {mutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Creating account...</span>
              </>
            ) : (
              <>
                <span>Create Account &amp; Continue</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link href={loginHref} className="font-semibold text-brand-600 hover:text-brand-700">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
