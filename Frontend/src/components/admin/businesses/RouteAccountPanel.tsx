'use client';

import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { AuthInput } from '@/features/auth/components/auth-input';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { useRouteSetup } from '@/hooks/useCheckout';
import type { RouteSetup } from '@/types/checkout.types';
import { formatCurrency, formatShortDate } from '@/utils/business/format';

export function RouteAccountPanel({ businessId, isAuthorized }: { businessId: string; isAuthorized: boolean }) {
  const route = useRouteSetup(businessId, isAuthorized);

  return (
    <Card className="space-y-4 p-5 sm:p-6">
      <div>
        <h3 className="text-base font-bold text-slate-900">Razorpay Route</h3>
        <p className="mt-1 text-sm text-slate-500">
          Customer payments to this business go only to its Linked Account.
        </p>
      </div>

      {route.query.data ? (
        <RouteForm key={route.query.data.linkedAccountId ?? ''} setup={route.query.data} route={route} />
      ) : route.query.isError ? (
        <Alert variant="error">{extractAuthError(route.query.error).message}</Alert>
      ) : (
        <div className="flex justify-center py-8" role="status" aria-label="Loading Route setup">
          <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" aria-hidden="true" />
        </div>
      )}
    </Card>
  );
}

function RouteForm({ setup, route }: { setup: RouteSetup; route: ReturnType<typeof useRouteSetup> }) {
  const [accountId, setAccountId] = useState(setup.linkedAccountId ?? '');
  const error = route.saveAccount.error ?? route.setEnabled.error;
  const changed = accountId.trim() !== (setup.linkedAccountId ?? '');

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    route.setEnabled.reset();
    route.saveAccount.mutate(accountId.trim() || null);
  };

  const toggle = () => {
    const enabling = !setup.routeEnabled;
    if (
      enabling &&
      !window.confirm('Have you confirmed in the Razorpay Dashboard that this Linked Account is activated?')
    ) {
      return;
    }
    route.saveAccount.reset();
    route.setEnabled.mutate(enabling);
  };

  return (
    <>
      {error && <Alert variant="error">{extractAuthError(error).message}</Alert>}
      {!setup.platformRouteEnabled && (
        <Alert variant="warning">
          Route is switched off for the whole platform (RAZORPAY_ROUTE_ENABLED), so no customer can pay.
        </Alert>
      )}
      <Alert variant={setup.eligible ? 'success' : 'info'}>
        {setup.eligible ? 'Customers can pay this business.' : setup.reason}
      </Alert>

      <form onSubmit={save} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <AuthInput
          id="linkedAccountId"
          label="Linked Account ID"
          placeholder="acc_..."
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
          containerClassName="flex-1"
        />
        <Button type="submit" disabled={!changed} isLoading={route.saveAccount.isPending}>
          Save
        </Button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p>
          Account status: <strong>{setup.accountStatus ?? 'Not verified'}</strong> · Route:{' '}
          <strong>{setup.routeEnabled ? 'Enabled' : 'Disabled'}</strong>
        </p>
        <Button
          variant="outline"
          size="sm"
          disabled={!setup.linkedAccountId || changed}
          isLoading={route.setEnabled.isPending}
          onClick={toggle}
        >
          {setup.routeEnabled ? 'Disable Route' : 'Enable Route'}
        </Button>
      </div>

      <div>
        <h4 className="text-sm font-bold text-slate-900">Transfer history</h4>
        {setup.transfers.length === 0 ? (
          <p className="mt-1 text-sm text-slate-500">No transfers yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100 text-sm">
            {setup.transfers.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {t.offeringName} · {formatCurrency(t.amount, t.currency)} · {formatShortDate(t.paidAt)}
                  <span className="block break-all text-xs text-slate-500">
                    {t.transferId ?? 'No transfer ID'}
                    {t.failureReason ? ` · ${t.failureReason}` : ''}
                  </span>
                </span>
                <strong>{t.settlementStatus}</strong>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
