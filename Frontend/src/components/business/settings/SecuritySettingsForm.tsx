'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PasswordInput } from '@/features/auth/components/password-input';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { passwordSchema, zodErrorsToRecord } from '@/features/auth/validations/auth.schema';
import { businessSettingsApi } from '@/lib/business-settings-api';

const SIGN_OUT_DELAY_MS = 3000;
const EMPTY = { currentPassword: '', newPassword: '', confirmNewPassword: '' };

const changePasswordFormSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required.'),
    newPassword: passwordSchema,
    confirmNewPassword: z.string().min(1, 'Please confirm your new password.'),
  })
  .refine((d) => d.newPassword === d.confirmNewPassword, {
    message: 'New password and confirmation do not match.',
    path: ['confirmNewPassword'],
  })
  .refine((d) => d.currentPassword !== d.newPassword, {
    message: 'New password must be different from your current password.',
    path: ['newPassword'],
  });

export function SecuritySettingsForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const clearSession = useAuthStore((s) => s.clearSession);
  const [values, setValues] = useState(EMPTY);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const change = useMutation({
    mutationFn: businessSettingsApi.changePassword,
    onSuccess: () => setValues(EMPTY),
    onError: (err) => setFieldErrors(extractAuthError(err).fieldErrors),
  });

  // The server has ended every session, so show the message and then sign out here too.
  useEffect(() => {
    if (!change.isSuccess) return;
    const timer = window.setTimeout(() => {
      clearSession();
      queryClient.clear();
      router.replace('/login');
    }, SIGN_OUT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [change.isSuccess, clearSession, queryClient, router]);

  const locked = change.isPending || change.isSuccess;

  const field = (name: keyof typeof values) => ({
    id: name,
    name,
    value: values[name],
    error: fieldErrors[name],
    disabled: locked,
    required: true,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setValues((prev) => ({ ...prev, [name]: e.target.value }));
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = changePasswordFormSchema.safeParse(values);
    if (!parsed.success) {
      setFieldErrors(zodErrorsToRecord(parsed.error.issues));
      return;
    }
    setFieldErrors({});
    change.mutate(parsed.data);
  };

  return (
    <Card className="p-5 sm:p-6">
      <h3 className="text-base font-bold text-slate-900">Security Settings</h3>
      <p className="mt-1 text-sm text-slate-500">
        Changing your password signs you out on all devices.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
        {change.isSuccess && <Alert variant="success">{change.data} Redirecting to sign in...</Alert>}
        {change.isError && <Alert variant="error">{extractAuthError(change.error).message}</Alert>}

        <PasswordInput
          label="Current Password"
          placeholder="Enter your current password"
          autoComplete="current-password"
          hint="Signed up with Google? Use “Forgot password” on the sign-in page to set one."
          {...field('currentPassword')}
        />
        <PasswordInput
          label="New Password"
          placeholder="Enter a new password"
          autoComplete="new-password"
          hint="At least 8 characters with uppercase, lowercase, a number and a special character."
          {...field('newPassword')}
        />
        <PasswordInput
          label="Confirm New Password"
          placeholder="Re-enter the new password"
          autoComplete="new-password"
          {...field('confirmNewPassword')}
        />

        <div className="flex justify-end">
          <Button type="submit" isLoading={change.isPending} disabled={locked}>
            {change.isPending ? 'Changing...' : 'Change Password'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
