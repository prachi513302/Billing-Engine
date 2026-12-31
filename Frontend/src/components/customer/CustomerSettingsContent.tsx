'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Building2, ExternalLink, Loader2, ShieldCheck } from 'lucide-react';
import { z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { AuthInput } from '@/features/auth/components/auth-input';
import { PasswordInput } from '@/features/auth/components/password-input';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { passwordSchema, zodErrorsToRecord } from '@/features/auth/validations/auth.schema';
import {
  useChangeCustomerPassword,
  useCustomerSettings,
  useUpdateCustomerSettings,
} from '@/hooks/customer/useCustomerPortal';

const SIGN_OUT_DELAY_MS = 2500;

const profileFormSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(120),
  phoneNumber: z
    .string()
    .trim()
    .refine(
      (v) => v === '' || /^\+?[0-9][0-9\s\-()]{6,18}[0-9]$/.test(v),
      'Please enter a valid phone number (7–15 digits).',
    ),
  country: z.string().trim().max(100),
  pincode: z
    .string()
    .trim()
    .refine(
      (v) => v === '' || /^[A-Za-z0-9][A-Za-z0-9\s-]{1,10}[A-Za-z0-9]$/.test(v),
      'Please enter a valid postal code.',
    ),
});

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

export function CustomerSettingsContent() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const clearSession = useAuthStore((s) => s.clearSession);

  const settingsQuery = useCustomerSettings();
  const updateProfile = useUpdateCustomerSettings();
  const changePassword = useChangeCustomerPassword();

  const [profileValues, setProfileValues] = useState({
    fullName: user?.fullName ?? '',
    phoneNumber: user?.phoneNumber ?? '',
    country: user?.customerProfile?.country ?? '',
    pincode: user?.customerProfile?.pincode ?? '',
  });
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  const [pwValues, setPwValues] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const data = settingsQuery.data;
    if (!data) return;
    setProfileValues({
      fullName: data.fullName,
      phoneNumber: data.phoneNumber ?? '',
      country: data.country ?? '',
      pincode: data.pincode ?? '',
    });
  }, [settingsQuery.data]);

  useEffect(() => {
    if (!changePassword.isSuccess) return;
    const timer = window.setTimeout(() => {
      clearSession();
      queryClient.clear();
      router.replace('/login');
    }, SIGN_OUT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [changePassword.isSuccess, clearSession, queryClient, router]);

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSuccess(null);
    const parsed = profileFormSchema.safeParse(profileValues);
    if (!parsed.success) {
      setProfileErrors(zodErrorsToRecord(parsed.error.issues));
      return;
    }
    setProfileErrors({});
    updateProfile.mutate(parsed.data, {
      onSuccess: (updated) => {
        setProfileSuccess('Your profile details have been saved.');
        if (user) {
          setUser({
            ...user,
            fullName: updated.fullName,
            phoneNumber: updated.phoneNumber,
            customerProfile: user.customerProfile
              ? {
                  ...user.customerProfile,
                  country: updated.country,
                  pincode: updated.pincode,
                }
              : null,
          });
        }
      },
      onError: (err) => setProfileErrors(extractAuthError(err).fieldErrors),
    });
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = changePasswordFormSchema.safeParse(pwValues);
    if (!parsed.success) {
      setPwErrors(zodErrorsToRecord(parsed.error.issues));
      return;
    }
    setPwErrors({});
    changePassword.mutate(parsed.data, {
      onSuccess: () =>
        setPwValues({ currentPassword: '', newPassword: '', confirmNewPassword: '' }),
      onError: (err) => setPwErrors(extractAuthError(err).fieldErrors),
    });
  };

  const settings = settingsQuery.data;
  const pwLocked = changePassword.isPending || changePassword.isSuccess;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Settings</h2>
        <p className="mt-1 text-sm text-slate-600">
          Manage your profile information, connected businesses, and password.
        </p>
      </div>

      {settingsQuery.isLoading ? (
        <div className="flex justify-center py-12" role="status" aria-label="Loading settings">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" aria-hidden="true" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {/* Profile Settings */}
          <Card className="p-5 sm:p-6">
            <h3 className="text-base font-bold text-slate-900">Profile Information</h3>
            <p className="mt-1 text-sm text-slate-500">
              Update how your name and contact details appear on receipts and invoices.
            </p>

            <form onSubmit={handleProfileSubmit} noValidate className="mt-5 space-y-4">
              {profileSuccess && <Alert variant="success">{profileSuccess}</Alert>}
              {updateProfile.isError && (
                <Alert variant="error">{extractAuthError(updateProfile.error).message}</Alert>
              )}

              <AuthInput
                id="customer-full-name"
                name="fullName"
                label="Full Name"
                value={profileValues.fullName}
                onChange={(e) => {
                  setProfileValues((p) => ({ ...p, fullName: e.target.value }));
                  setProfileErrors((p) => ({ ...p, fullName: '' }));
                }}
                error={profileErrors.fullName}
                required
              />

              <AuthInput
                id="customer-email"
                name="email"
                type="email"
                label="Email Address"
                value={settings?.email ?? user?.email ?? ''}
                disabled
                onChange={() => {}}
              />

              <AuthInput
                id="customer-phone"
                name="phoneNumber"
                type="tel"
                label="Phone Number"
                placeholder="+91 98765 43210"
                value={profileValues.phoneNumber}
                onChange={(e) => {
                  setProfileValues((p) => ({ ...p, phoneNumber: e.target.value }));
                  setProfileErrors((p) => ({ ...p, phoneNumber: '' }));
                }}
                error={profileErrors.phoneNumber}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <AuthInput
                  id="customer-country"
                  name="country"
                  label="Country"
                  placeholder="India"
                  value={profileValues.country}
                  onChange={(e) => {
                    setProfileValues((p) => ({ ...p, country: e.target.value }));
                    setProfileErrors((p) => ({ ...p, country: '' }));
                  }}
                  error={profileErrors.country}
                />
                <AuthInput
                  id="customer-pincode"
                  name="pincode"
                  label="Postal / Pincode"
                  placeholder="400001"
                  value={profileValues.pincode}
                  onChange={(e) => {
                    setProfileValues((p) => ({ ...p, pincode: e.target.value }));
                    setProfileErrors((p) => ({ ...p, pincode: '' }));
                  }}
                  error={profileErrors.pincode}
                />
              </div>

              <div className="flex justify-end pt-1">
                <Button type="submit" isLoading={updateProfile.isPending}>
                  {updateProfile.isPending ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </Card>

          {/* Security Settings */}
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#2563EB]" aria-hidden="true" />
              <h3 className="text-base font-bold text-slate-900">Security Settings</h3>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Changing your password signs you out on all devices.
            </p>

            <form onSubmit={handlePasswordSubmit} noValidate className="mt-5 space-y-4">
              {changePassword.isSuccess && (
                <Alert variant="success">
                  {changePassword.data} Redirecting to sign in...
                </Alert>
              )}
              {changePassword.isError && (
                <Alert variant="error">{extractAuthError(changePassword.error).message}</Alert>
              )}

              <PasswordInput
                id="customer-current-password"
                name="currentPassword"
                label="Current Password"
                placeholder="Enter your current password"
                autoComplete="current-password"
                hint={
                  settings?.authProvider === 'GOOGLE'
                    ? 'Signed up with Google? Use “Forgot password” on the sign-in page to set one.'
                    : undefined
                }
                value={pwValues.currentPassword}
                onChange={(e) => {
                  setPwValues((p) => ({ ...p, currentPassword: e.target.value }));
                  setPwErrors((p) => ({ ...p, currentPassword: '' }));
                }}
                error={pwErrors.currentPassword}
                disabled={pwLocked}
                required
              />

              <PasswordInput
                id="customer-new-password"
                name="newPassword"
                label="New Password"
                placeholder="Enter a new password"
                autoComplete="new-password"
                hint="At least 8 characters with uppercase, lowercase, a number and a special character."
                value={pwValues.newPassword}
                onChange={(e) => {
                  setPwValues((p) => ({ ...p, newPassword: e.target.value }));
                  setPwErrors((p) => ({ ...p, newPassword: '' }));
                }}
                error={pwErrors.newPassword}
                disabled={pwLocked}
                required
              />

              <PasswordInput
                id="customer-confirm-password"
                name="confirmNewPassword"
                label="Confirm New Password"
                placeholder="Re-enter the new password"
                autoComplete="new-password"
                value={pwValues.confirmNewPassword}
                onChange={(e) => {
                  setPwValues((p) => ({ ...p, confirmNewPassword: e.target.value }));
                  setPwErrors((p) => ({ ...p, confirmNewPassword: '' }));
                }}
                error={pwErrors.confirmNewPassword}
                disabled={pwLocked}
                required
              />

              <div className="flex justify-end pt-1">
                <Button type="submit" isLoading={changePassword.isPending} disabled={pwLocked}>
                  {changePassword.isPending ? 'Changing...' : 'Change Password'}
                </Button>
              </div>
            </form>
          </Card>

          {/* Linked Businesses */}
          {settings && settings.linkedBusinesses.length > 0 && (
            <Card className="p-5 sm:p-6 xl:col-span-2">
              <div className="flex items-center gap-2 mb-3">
                <Building2 className="h-5 w-5 text-[#2563EB]" aria-hidden="true" />
                <h3 className="text-base font-bold text-slate-900">Connected Businesses</h3>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {settings.linkedBusinesses.map((biz) => (
                  <div
                    key={biz.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{biz.name}</p>
                      <p className="text-xs text-slate-500">{biz.status}</p>
                    </div>
                    {biz.slug && (
                      <Link
                        href={`/store/${biz.slug}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] shrink-0"
                      >
                        <span>Visit</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
