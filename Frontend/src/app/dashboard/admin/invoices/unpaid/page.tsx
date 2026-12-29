'use client';

import React from 'react';
import { InvoiceBucketPageView } from '@/components/invoices/InvoiceBucketPageView';

export default function UnpaidInvoicesPage() {
  return (
    <InvoiceBucketPageView
      bucket="unpaid"
      title="Unpaid Invoices"
      description="Issued invoices with remaining outstanding balances."
    />
  );
}
