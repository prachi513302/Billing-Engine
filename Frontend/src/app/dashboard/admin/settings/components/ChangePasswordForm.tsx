'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, KeyRound, Loader2, Lock } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type { ChangePasswordPayload, SettingsToast } from '../types/settings.types';

export interface ChangePasswordFormProps {
  onNotify: (toast: SettingsToast) => void;
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  error,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  autoComplete: string;
  error?: string;
  disabled: boolean;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-[#0F172A]">
        {label} <span className="text-[#2563EB]">*</span>
      </label>
      <div className="relative flex items-center">
        <Lock
          className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400"
          aria-hidden="true"
        />
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          className="h-11 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] pl-10 pr-11 text-sm text-[#0F172A] placeholder:text-slate-400 transition-colors focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 disabled:bg-slate-50"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="absolute right-2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-[#EFF6FF] hover:text-[#2563EB]"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error && (
        <p className="text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function ChangePasswordForm({ onNotify }: ChangePasswordFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const clearSession = useAuthStore((s) => s.clearSession);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errors: Record<string, string> = {};

    if (!currentPassword) {
      errors.currentPassword = 'Current password is required.';
    }
    if (newPassword.length < 8) {
      errors.newPassword = 'Password must be at least 8 characters long.';
    } else if (
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword) ||
      !/[^A-Za-z0-9]/.test(newPassword)
    ) {
      errors.newPassword = 'Include uppercase, lowercase, number, and special character.';
    } else if (currentPassword && newPassword === currentPassword) {
      errors.newPassword = 'New password must be different from your current password.';
    }
    if (!confirmNewPassword) {
      errors.confirmNewPassword = 'Please confirm your new password.';
    } else if (newPassword !== confirmNewPassword) {
      errors.confirmNewPassword = 'New password and confirmation do not match.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSaving(true);

    try {
      const payload: ChangePasswordPayload = {
        currentPassword,
        newPassword,
        confirmNewPassword,
      };
      await apiRequest<null>('/admin/settings/change-password', {
        method: 'PUT',
        body: payload,
      });

      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      onNotify({ type: 'success', message: 'Password updated. Please sign in again.' });
      // The server has ended every session, so sign out here too once the message is seen.
      window.setTimeout(() => {
        clearSession();
        queryClient.clear();
        router.replace('/login');
      }, 1500);
    } catch (err) {
      const { message, fieldErrors: serverErrors } = extractAuthError(err);
      setFieldErrors(serverErrors);
      onNotify({ type: 'error', message });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-6 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)]">
      <div className="mb-6 border-b border-slate-100 pb-4">
        <h3 className="text-base font-bold text-[#0F172A]">Change Password</h3>
        <p className="mt-1 text-xs sm:text-sm text-slate-500">
          Keep your Super Admin account secure with a strong password.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="max-w-xl space-y-4">
        <PasswordField
          id="settings-current-password"
          label="Current Password"
          value={currentPassword}
          onChange={(val) => {
            setCurrentPassword(val);
            setFieldErrors((prev) => ({ ...prev, currentPassword: '' }));
          }}
          placeholder="Enter your current password"
          autoComplete="current-password"
          error={fieldErrors.currentPassword}
          disabled={isSaving}
        />

        <PasswordField
          id="settings-new-password"
          label="New Password"
          value={newPassword}
          onChange={(val) => {
            setNewPassword(val);
            setFieldErrors((prev) => ({ ...prev, newPassword: '' }));
          }}
          placeholder="Enter a strong new password"
          autoComplete="new-password"
          error={fieldErrors.newPassword}
          disabled={isSaving}
        />

        <PasswordField
          id="settings-confirm-new-password"
          label="Confirm New Password"
          value={confirmNewPassword}
          onChange={(val) => {
            setConfirmNewPassword(val);
            setFieldErrors((prev) => ({ ...prev, confirmNewPassword: '' }));
          }}
          placeholder="Re-enter your new password"
          autoComplete="new-password"
          error={fieldErrors.confirmNewPassword}
          disabled={isSaving}
        />

        <p className="rounded-xl border border-[#DBEAFE] bg-[#EFF6FF]/60 px-3.5 py-2.5 text-xs text-slate-600">
          Password must be at least 8 characters and include uppercase, lowercase, a number, and a
          special character.
        </p>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 text-sm font-semibold text-[#FFFFFF] shadow-[0_6px_16px_-6px_rgba(37,99,235,0.55)] transition-colors hover:bg-[#1D4ED8] disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{isSaving ? 'Updating Password...' : 'Update Password'}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
