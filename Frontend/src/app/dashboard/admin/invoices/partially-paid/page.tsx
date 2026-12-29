'use client';

import React from 'react';
import { InvoiceBucketPageView } from '@/components/invoices/InvoiceBucketPageView';

export default function PartiallyPaidInvoicesPage() {
  return (
    <InvoiceBucketPageView
      bucket="partially-paid"
      title="Partially Paid Invoices"
      description="Invoices with partial verified payments applied and remaining balance due."
    />
  );
}
