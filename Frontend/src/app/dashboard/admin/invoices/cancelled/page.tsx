'use client';

import React from 'react';
import { InvoiceBucketPageView } from '@/components/invoices/InvoiceBucketPageView';

export default function CancelledInvoicesPage() {
  return (
    <InvoiceBucketPageView
      bucket="cancelled"
      title="Cancelled Invoices"
      description="Cancelled invoices retained permanently for historical and audit compliance."
    />
  );
}
