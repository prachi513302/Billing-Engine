'use client';

import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { formatPlanDate, formatPlanMoney } from '@/components/plans/plan-format';
import { SubscriptionNavTabs } from '@/components/subscriptions/SubscriptionNavTabs';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { reconciliationService } from '@/services/plan-change.service';
import type { Reconciliation } from '@/types/plan-change.types';

const QUERY_KEY = ['admin', 'reconciliations'] as const;

function ReviewContent({ isAuthorized }: { isAuthorized: boolean }) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: QUERY_KEY, queryFn: reconciliationService.list, enabled: isAuthorized });
  const resolve = useMutation({
    mutationFn: (input: { item: Reconciliation; note: string; reference: string }) =>
      reconciliationService.resolve(input.item, input.note, input.reference),
    onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
  });

  const markResolved = (item: Reconciliation) => {
    const note = window.prompt('What was done? (for example: refunded in Razorpay)')?.trim();
    if (!note) return;
    const reference = window.prompt('Refund reference (optional)')?.trim() ?? '';
    resolve.mutate({ item, note, reference });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Payment Review</h2>
        <p className="mt-1 text-sm text-slate-600">
          Plan change payments that were received but could not be applied. Refund or settle each one by
          hand, then mark it resolved.
        </p>
      </div>
      <SubscriptionNavTabs />

      {(query.isError || resolve.isError) && (
        <Alert variant="error">{extractAuthError(query.error ?? resolve.error).message}</Alert>
      )}
      {query.isLoading ? (
        <div className="flex justify-center py-16" role="status" aria-label="Loading payments">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" aria-hidden="true" />
        </div>
      ) : query.data?.length === 0 ? (
        <Card className="p-10 text-center text-sm text-slate-600">No payments need review.</Card>
      ) : (
        <div className="space-y-3">
          {query.data?.map((item) => (
            <Card key={item.id} className="flex flex-wrap items-start justify-between gap-4 p-5">
              <div className="space-y-1 text-sm">
                <p className="font-bold text-slate-900">
                  {formatPlanMoney(item.amount)} · {item.planName}
                </p>
                <p className="text-slate-700">
                  {item.type === 'BUSINESS' ? 'Business plan' : 'Customer purchase'} · {item.businessName} ·{' '}
                  {item.payer}
                </p>
                <p className="text-amber-800">{item.reason}</p>
                <p className="text-xs text-slate-500">
                  {item.paymentId || item.orderId} · {formatPlanDate(item.updatedAt)}
                </p>
                {item.note && (
                  <p className="text-xs text-slate-600">
                    Resolved: {item.note}
                    {item.refundReference ? ` (${item.refundReference})` : ''}
                  </p>
                )}
              </div>
              {item.status === 'NEEDS_RECONCILIATION' && (
                <Button size="sm" disabled={resolve.isPending} onClick={() => markResolved(item)}>
                  Mark resolved
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ReconciliationsPage() {
  const queryClient = useQueryClient();
  return (
    <AdminLayoutShell onRefresh={() => void queryClient.invalidateQueries({ queryKey: QUERY_KEY })}>
      {({ isAuthorized }) => <ReviewContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}
