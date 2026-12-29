'use client';

import React from 'react';
import { InvoiceBucketPageView } from '@/components/invoices/InvoiceBucketPageView';

export default function PaidInvoicesPage() {
  return (
    <InvoiceBucketPageView
      bucket="paid"
      title="Paid Invoices"
      description="Fully settled platform invoices backed by verified payments."
    />
  );
}
