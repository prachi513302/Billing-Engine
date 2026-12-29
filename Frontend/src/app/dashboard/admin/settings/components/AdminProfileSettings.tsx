'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Loader2,
  Mail,
  Phone,
  Save,
  Trash2,
  User,
} from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import {
  resolveUploadUrl,
  validateImageFile,
  type AdminProfile,
  type SettingsToast,
} from '../types/settings.types';

export interface AdminProfileSettingsProps {
  isAuthorized: boolean;
  onNotify: (toast: SettingsToast) => void;
}

export function AdminProfileSettings({
  isAuthorized,
  onNotify,
}: AdminProfileSettingsProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const currentUser = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [existingPhotoUrl, setExistingPhotoUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isAuthorized) return;
    let active = true;

    async function loadProfile() {
      setIsLoading(true);
      try {
        const res = await apiRequest<{ profile: AdminProfile }>('/admin/settings/profile', {
          method: 'GET',
        });
        if (!active) return;
        const p = res.data.profile;
        setFullName(p.fullName);
        setEmail(p.email);
        setPhoneNumber(p.phoneNumber ?? '');
        setExistingPhotoUrl(p.profilePhotoUrl);
      } catch (err) {
        if (!active) return;
        onNotify({ type: 'error', message: extractAuthError(err).message });
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadProfile();
    return () => {
      active = false;
    };
  }, [isAuthorized, onNotify]);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  const activePhotoSrc = removePhoto
    ? null
    : previewUrl ?? resolveUploadUrl(existingPhotoUrl);

  const initials = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'SA';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      setFieldErrors((prev) => ({ ...prev, profilePhoto: validationError }));
      onNotify({ type: 'error', message: validationError });
      e.target.value = '';
      return;
    }

    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.profilePhoto;
      return next;
    });
    setSelectedFile(file);
    setRemovePhoto(false);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errors: Record<string, string> = {};

    if (fullName.trim().length < 2) {
      errors.fullName = 'Full name must be at least 2 characters.';
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
    if (
      phoneNumber.trim() !== '' &&
      !/^\+?[0-9][0-9\s\-()]{6,18}[0-9]$/.test(phoneNumber.trim())
    ) {
      errors.phoneNumber = 'Please enter a valid mobile number (7–15 digits).';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSaving(true);

    try {
      const formData = new FormData();
      formData.append('fullName', fullName.trim());
      formData.append('email', email.trim());
      formData.append('phoneNumber', phoneNumber.trim());
      if (selectedFile) {
        formData.append('profilePhoto', selectedFile);
      } else if (removePhoto) {
        formData.append('removePhoto', 'true');
      }

      const res = await apiRequest<{ profile: AdminProfile }>('/admin/settings/profile', {
        method: 'PUT',
        body: formData,
      });

      const updated = res.data.profile;
      setFullName(updated.fullName);
      setEmail(updated.email);
      setPhoneNumber(updated.phoneNumber ?? '');
      setExistingPhotoUrl(updated.profilePhotoUrl);
      setSelectedFile(null);
      setRemovePhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';

      if (currentUser) {
        setUser({
          ...currentUser,
          fullName: updated.fullName,
          email: updated.email,
          phoneNumber: updated.phoneNumber,
        });
      }

      onNotify({ type: 'success', message: 'Admin profile updated successfully.' });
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
        <h3 className="text-base font-bold text-[#0F172A]">Admin Profile</h3>
        <p className="mt-1 text-xs sm:text-sm text-slate-500">
          Update your personal Super Admin account details and profile photo.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-5 animate-pulse">
          <div className="flex items-center gap-4">
            <div className="h-20 w-20 rounded-full bg-slate-200" />
            <div className="space-y-2">
              <div className="h-4 w-36 rounded bg-slate-200" />
              <div className="h-3 w-48 rounded bg-slate-200" />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="h-11 rounded-xl bg-slate-200" />
            <div className="h-11 rounded-xl bg-slate-200" />
            <div className="h-11 rounded-xl bg-slate-200" />
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {/* Profile Photo */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-[#BFDBFE] bg-[#EFF6FF] flex items-center justify-center">
              {activePhotoSrc ? (
                <img
                  src={activePhotoSrc}
                  alt="Admin profile photo preview"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-xl font-bold text-[#2563EB]">{initials}</span>
              )}
            </div>

            <div className="space-y-2">
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">Profile Photo</p>
                <p className="text-xs text-slate-500">
                  PNG, JPEG, WebP, or GIF. Maximum size 2 MB.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  id="admin-profile-photo"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="sr-only"
                  onChange={handleFileChange}
                  disabled={isSaving}
                />
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#2563EB] transition-colors hover:bg-[#EFF6FF] disabled:opacity-60"
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{activePhotoSrc ? 'Change Photo' : 'Upload Photo'}</span>
                </button>
                {activePhotoSrc && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => {
                      setSelectedFile(null);
                      setRemovePhoto(true);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-[#FFFFFF] px-3 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
              {fieldErrors.profilePhoto && (
                <p className="text-xs font-medium text-red-600" role="alert">
                  {fieldErrors.profilePhoto}
                </p>
              )}
            </div>
          </div>

          {/* Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-full-name" className="block text-sm font-medium text-[#0F172A]">
                Full Name <span className="text-[#2563EB]">*</span>
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="admin-full-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, fullName: '' }));
                  }}
                  disabled={isSaving}
                  placeholder="Super Admin"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] pl-10 pr-3.5 text-sm text-[#0F172A] placeholder:text-slate-400 transition-colors focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 disabled:bg-slate-50"
                />
              </div>
              {fieldErrors.fullName && (
                <p className="text-xs font-medium text-red-600" role="alert">
                  {fieldErrors.fullName}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-email" className="block text-sm font-medium text-[#0F172A]">
                Email Address <span className="text-[#2563EB]">*</span>
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="admin-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, email: '' }));
                  }}
                  disabled={isSaving}
                  placeholder="admin@billsphere.com"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] pl-10 pr-3.5 text-sm text-[#0F172A] placeholder:text-slate-400 transition-colors focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 disabled:bg-slate-50"
                />
              </div>
              {fieldErrors.email && (
                <p className="text-xs font-medium text-red-600" role="alert">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div className="space-y-1.5 md:col-span-2 lg:col-span-1">
              <label htmlFor="admin-mobile" className="block text-sm font-medium text-[#0F172A]">
                Mobile Number
              </label>
              <div className="relative">
                <Phone
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="admin-mobile"
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => {
                    setPhoneNumber(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, phoneNumber: '' }));
                  }}
                  disabled={isSaving}
                  placeholder="+91 98765 43210"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] pl-10 pr-3.5 text-sm text-[#0F172A] placeholder:text-slate-400 transition-colors focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 disabled:bg-slate-50"
                />
              </div>
              {fieldErrors.phoneNumber && (
                <p className="text-xs font-medium text-red-600" role="alert">
                  {fieldErrors.phoneNumber}
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 text-sm font-semibold text-[#FFFFFF] shadow-[0_6px_16px_-6px_rgba(37,99,235,0.55)] transition-colors hover:bg-[#1D4ED8] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isSaving ? 'Saving Profile...' : 'Save Profile'}</span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
