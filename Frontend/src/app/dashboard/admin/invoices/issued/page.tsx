'use client';

import React from 'react';
import { InvoiceBucketPageView } from '@/components/invoices/InvoiceBucketPageView';

export default function IssuedInvoicesPage() {
  return (
    <InvoiceBucketPageView
      bucket="issued"
      title="Issued Invoices"
      description="Finalized platform billing invoices with immutable billing snapshots."
    />
  );
}
