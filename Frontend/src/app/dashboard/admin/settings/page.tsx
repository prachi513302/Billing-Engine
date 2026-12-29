'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  User,
  X,
} from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { cn } from '@/components/ui/cn';
import { AdminProfileSettings } from './components/AdminProfileSettings';
import { ChangePasswordForm } from './components/ChangePasswordForm';
import type { SettingsToast } from './types/settings.types';

type SettingsTab = 'profile' | 'password';

const TABS: Array<{
  id: SettingsTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'profile', label: 'Admin Profile', icon: User },
  { id: 'password', label: 'Change Password', icon: KeyRound },
];

function SettingsPageContent({ isAuthorized }: { isAuthorized: boolean }) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');
  const [toast, setToast] = useState<SettingsToast | null>(null);

  const handleNotify = useCallback((next: SettingsToast) => {
    setToast(next);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-[#0F172A]">Settings</h2>
        <p className="mt-1 text-sm text-slate-600">
          Manage your admin profile and password.
        </p>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          role={toast.type === 'error' ? 'alert' : 'status'}
          className={cn(
            'flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-sm',
            toast.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700',
          )}
        >
          <div className="flex items-center gap-2.5">
            {toast.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            )}
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="rounded-lg p-1 opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Section Tabs */}
      <div
        role="tablist"
        aria-label="Settings sections"
        className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-[#FFFFFF] p-1.5 shadow-[0_1px_4px_rgba(15,23,42,0.04)]"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-all whitespace-nowrap',
                active
                  ? 'bg-[#2563EB] text-[#FFFFFF] shadow-[0_4px_12px_-4px_rgba(37,99,235,0.45)]'
                  : 'text-slate-600 hover:bg-[#EFF6FF] hover:text-[#2563EB]',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Section */}
      <div role="tabpanel">
        {activeTab === 'profile' && (
          <AdminProfileSettings isAuthorized={isAuthorized} onNotify={handleNotify} />
        )}
        {activeTab === 'password' && <ChangePasswordForm onNotify={handleNotify} />}
      </div>
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <AdminLayoutShell>
      {({ isAuthorized }) => <SettingsPageContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}
