'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { InvoiceDetailsView } from '@/components/invoices/InvoiceDetailsView';
import { INVOICE_QUERY_KEYS } from '@/hooks/useInvoices';

export default function AdminInvoiceDetailsPage() {
  const params = useParams<{ id: string }>();
  const qc = useQueryClient();
  const id = typeof params?.id === 'string' ? params.id : '';

  return (
    <AdminLayoutShell
      onRefresh={() => void qc.invalidateQueries({ queryKey: INVOICE_QUERY_KEYS.details(id) })}
    >
      {({ isAuthorized }) => <InvoiceDetailsView invoiceId={id} isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}
