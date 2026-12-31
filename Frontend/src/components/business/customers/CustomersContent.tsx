'use client';

import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { useBusinessCustomers } from '@/hooks/useCheckout';
import { formatCurrency, formatShortDate } from '@/utils/business/format';

const SETTLEMENT_LABELS = {
  NOT_STARTED: 'Not started',
  PENDING: 'Pending',
  TRANSFERRED: 'Transferred',
  FAILED: 'Failed',
} as const;

const COLUMNS = ['Customer', 'Email', 'Phone', 'Purchased', 'Amount', 'Date', 'Payment', 'Settlement'];

export function CustomersContent() {
  const [page, setPage] = useState(1);
  const customers = useBusinessCustomers(page);
  const data = customers.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Customers</h2>
        <p className="mt-1 text-sm text-slate-600">Purchases made on your customer website.</p>
      </div>

      {customers.isError ? (
        <div className="space-y-3">
          <Alert variant="error">{extractAuthError(customers.error).message}</Alert>
          <Button variant="outline" size="sm" onClick={() => void customers.refetch()}>
            Try again
          </Button>
        </div>
      ) : !data ? (
        <div className="flex justify-center py-16" role="status" aria-label="Loading customers">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" aria-hidden="true" />
        </div>
      ) : data.items.length === 0 ? (
        <Card className="p-10 text-center text-sm text-slate-600">No purchases yet.</Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                {COLUMNS.map((column) => (
                  <th key={column} scope="col" className="px-4 py-3 font-semibold">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">{p.customerName}</td>
                  <td className="px-4 py-3">{p.customerEmail}</td>
                  <td className="px-4 py-3">{p.customerPhone || '—'}</td>
                  <td className="px-4 py-3">{p.offeringName}</td>
                  <td className="px-4 py-3 tabular-nums">{formatCurrency(p.amount, p.currency)}</td>
                  <td className="px-4 py-3">{formatShortDate(p.paidAt ?? p.createdAt)}</td>
                  <td className="px-4 py-3">{p.paymentStatus}</td>
                  <td className="px-4 py-3">{p.direct ? 'Paid directly' : SETTLEMENT_LABELS[p.settlementStatus]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {data && pages > 1 && (
        <div className="flex items-center justify-end gap-3 text-sm">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span>
            Page {page} of {pages}
          </span>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
