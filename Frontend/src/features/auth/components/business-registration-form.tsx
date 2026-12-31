'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Loader2,
  Mail,
  Phone,
} from 'lucide-react';
import { useLogin, useRegisterBusiness } from '../hooks/use-auth';
import { extractAuthError } from '../utils/auth.utils';
import { businessRegisterFormSchema, zodErrorsToRecord } from '../validations/auth.schema';
import { AuthInput } from './auth-input';
import { PasswordInput } from './password-input';

export function BusinessRegistrationForm({ checkoutPath }: { checkoutPath?: string }) {
  const router = useRouter();
  const registerMutation = useRegisterBusiness();
  const loginMutation = useLogin();

  const [businessName, setBusinessName] = useState('');
  const [businessEmail, setBusinessEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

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

    const parsed = businessRegisterFormSchema.safeParse({
      businessName,
      businessEmail,
      phoneNumber,
      password,
      confirmPassword,
    });

    if (!parsed.success) {
      setFieldErrors(zodErrorsToRecord(parsed.error.issues));
      setFormError('Please review and fix the highlighted fields.');
      return;
    }

    setFieldErrors({});

    try {
      await registerMutation.mutateAsync(parsed.data);
      if (!checkoutPath) {
        router.replace('/login?registered=business');
        return;
      }
      // A plan was chosen: sign in and go straight to paying for it.
      try {
        await loginMutation.mutateAsync({
          email: parsed.data.businessEmail,
          password: parsed.data.password,
          rememberMe: false,
        });
        router.replace(checkoutPath);
      } catch {
        router.replace(`/login?registered=business&next=${encodeURIComponent(checkoutPath)}`);
      }
    } catch (err) {
      const { message, fieldErrors: serverFields } = extractAuthError(err);
      setFieldErrors(serverFields);
      setFormError(message);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <AuthInput
        id="business-name"
        name="businessName"
        label="Business Name"
        placeholder="Acme Cloud Solutions"
        autoComplete="organization"
        required
        value={businessName}
        onChange={(e) => {
          setBusinessName(e.target.value);
          clearError('businessName');
        }}
        error={fieldErrors.businessName}
        disabled={registerMutation.isPending}
        icon={<Building2 className="h-4 w-4" />}
      />

      <AuthInput
        id="business-email"
        name="businessEmail"
        type="email"
        label="Business Email"
        placeholder="billing@acmecloud.com"
        autoComplete="email"
        required
        value={businessEmail}
        onChange={(e) => {
          setBusinessEmail(e.target.value);
          clearError('businessEmail');
          clearError('email');
        }}
        error={fieldErrors.businessEmail || fieldErrors.email}
        disabled={registerMutation.isPending}
        icon={<Mail className="h-4 w-4" />}
      />

      <AuthInput
        id="business-phone"
        name="phoneNumber"
        type="tel"
        label="Phone Number"
        placeholder="+91 98765 43210"
        autoComplete="tel"
        required
        value={phoneNumber}
        onChange={(e) => {
          setPhoneNumber(e.target.value);
          clearError('phoneNumber');
          clearError('businessPhone');
        }}
        error={fieldErrors.phoneNumber || fieldErrors.businessPhone}
        disabled={registerMutation.isPending}
        icon={<Phone className="h-4 w-4" />}
      />

      <PasswordInput
        id="business-password"
        name="password"
        label="Password"
        placeholder="Create a strong password"
        autoComplete="new-password"
        required
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          clearError('password');
        }}
        hint="At least 8 characters with uppercase, lowercase, number & symbol."
        error={fieldErrors.password}
        disabled={registerMutation.isPending}
      />

      <PasswordInput
        id="business-confirm-password"
        name="confirmPassword"
        label="Confirm Password"
        placeholder="Re-enter your password"
        autoComplete="new-password"
        required
        value={confirmPassword}
        onChange={(e) => {
          setConfirmPassword(e.target.value);
          clearError('confirmPassword');
        }}
        error={fieldErrors.confirmPassword}
        disabled={registerMutation.isPending}
      />

      <button
        type="submit"
        disabled={registerMutation.isPending}
        className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 text-sm font-semibold text-[#FFFFFF] shadow-[0_8px_20px_-8px_rgba(37,99,235,0.55)] transition-all duration-150 hover:bg-[#1D4ED8] hover:shadow-[0_10px_24px_-8px_rgba(29,78,216,0.5)] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2563EB]/25"
      >
        {registerMutation.isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : null}
        <span>
          {registerMutation.isPending ? 'Creating Account...' : 'Register Business'}
        </span>
        {!registerMutation.isPending && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
      </button>
    </form>
  );
}
