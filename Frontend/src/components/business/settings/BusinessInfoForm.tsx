'use client';

import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { AuthInput } from '@/features/auth/components/auth-input';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { zodErrorsToRecord } from '@/features/auth/validations/auth.schema';
import { businessSettingsApi, type BusinessSettings } from '@/lib/business-settings-api';

const businessInfoSchema = z.object({
  businessName: z.string().trim().min(2, 'Business name must be at least 2 characters.').max(160),
  businessEmail: z
    .string()
    .trim()
    .min(1, 'Business email is required.')
    .email('Please enter a valid email address.')
    .max(255),
  ownerName: z.string().trim().min(2, 'Owner name must be at least 2 characters.').max(120),
});

export function BusinessInfoForm({ settings }: { settings: BusinessSettings }) {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const [values, setValues] = useState({
    businessName: settings.businessName,
    businessEmail: settings.businessEmail,
    ownerName: settings.ownerName,
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const save = useMutation({
    mutationFn: businessSettingsApi.update,
    onSuccess: (saved) => {
      queryClient.setQueryData(['business', 'settings'], saved);
      setValues({
        businessName: saved.businessName,
        businessEmail: saved.businessEmail,
        ownerName: saved.ownerName,
      });
      // Keep the sidebar and header in step without signing in again.
      if (user?.business) {
        setUser({
          ...user,
          fullName: saved.ownerName,
          business: { ...user.business, name: saved.businessName, email: saved.businessEmail },
        });
      }
    },
    onError: (err) => setFieldErrors(extractAuthError(err).fieldErrors),
  });

  const disabled = !settings.canEdit || save.isPending;

  const field = (name: keyof typeof values) => ({
    id: name,
    name,
    value: values[name],
    error: fieldErrors[name],
    disabled,
    required: true,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setValues((prev) => ({ ...prev, [name]: e.target.value }));
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
      save.reset();
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = businessInfoSchema.safeParse(values);
    if (!parsed.success) {
      setFieldErrors(zodErrorsToRecord(parsed.error.issues));
      return;
    }
    setFieldErrors({});
    save.mutate(parsed.data);
  };

  return (
    <Card className="p-5 sm:p-6">
      <h3 className="text-base font-bold text-slate-900">Business Information</h3>
      <p className="mt-1 text-sm text-slate-500">
        {settings.canEdit
          ? 'Update the details of your business.'
          : 'Only the business owner can change these details.'}
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
        {save.isSuccess && <Alert variant="success">Business settings updated successfully.</Alert>}
        {save.isError && <Alert variant="error">{extractAuthError(save.error).message}</Alert>}

        <AuthInput label="Business Name" autoComplete="organization" {...field('businessName')} />
        <AuthInput
          label="Business Email"
          type="email"
          autoComplete="email"
          hint={user ? `Changing this does not change your sign-in email (${user.email}).` : undefined}
          {...field('businessEmail')}
        />
        <AuthInput label="Business Owner Name" autoComplete="name" {...field('ownerName')} />

        {settings.canEdit && (
          <div className="flex justify-end">
            <Button type="submit" isLoading={save.isPending}>
              {save.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        )}
      </form>
    </Card>
  );
}
