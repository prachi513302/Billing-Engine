'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { businessSettingsApi } from '@/lib/business-settings-api';
import { BusinessInfoForm } from './BusinessInfoForm';
import { SecuritySettingsForm } from './SecuritySettingsForm';

export function BusinessSettingsContent() {
  // Rendered only after the business layout has verified the session.
  const settings = useQuery({
    queryKey: ['business', 'settings'],
    queryFn: businessSettingsApi.get,
    refetchOnWindowFocus: false,
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Business Settings</h2>
        <p className="mt-1 text-sm text-slate-600">Manage your business details and password.</p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        {settings.data ? (
          <BusinessInfoForm settings={settings.data} />
        ) : settings.isError ? (
          <div className="space-y-3">
            <Alert variant="error">{extractAuthError(settings.error).message}</Alert>
            <Button variant="outline" size="sm" onClick={() => void settings.refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <div className="flex justify-center py-16" role="status" aria-label="Loading settings">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" aria-hidden="true" />
          </div>
        )}
        <SecuritySettingsForm />
      </div>
    </div>
  );
}
